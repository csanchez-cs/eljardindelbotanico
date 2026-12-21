import { execFileSync } from "node:child_process";
import { test, expect } from "@playwright/test";
import { NextcloudSimulado, abrir, continuar, rellenarIdentidad, rellenarDomicilio, firmar, parejaValida,
  pixelesFirma, prepararPagina, VECTOR_FRAGMENTO, VECTOR_TOKEN } from "./utilidades.mjs";

// Contrastar las filas visibles de estas fichas ficticias con el JSON de la misma subida.
function comprobarPDF({ pdf, objeto, imagenes }) {
  const texto = execFileSync("pdftotext", ["-layout", "-", "-"], { input: pdf, encoding: "utf8" });
  const filas = texto.split("\n").map(linea => linea.trim().replace(/\s+/g, " "));
  const fecha = iso => iso.split("-").reverse().join("/");
  const v = objeto.viajero;
  for (const [campo, valor] of [
    ["Identificador de la ficha", objeto.submissionId],
    ["Reserva", objeto.reservationId + " (invitación n.º " + objeto.invitationVersion + ")"],
    ["Entrada", fecha(objeto.entrada)], ["Salida", fecha(objeto.salida)],
    ["Nombre", v.nombre], ["Primer apellido", v.apellido1],
    ["Fecha de nacimiento", fecha(v.fechaNacimiento)], ["Dirección", v.direccion],
    ["Municipio", v.municipio], ["Código postal", v.codigoPostal], ["Contacto", v.contacto],
    ["Número de documento", v.numeroDocumento], ["Adulto responsable", v.acompanante],
  ]) {
    if (valor) expect(filas).toContain(campo + " " + valor);
    else expect(filas.some(fila => fila.startsWith(campo + " "))).toBe(false);
  }
  for (const [campo, codigo] of [["Nacionalidad", v.nacionalidad], ["País de residencia", v.pais]]) {
    expect(filas.some(fila => fila.startsWith(campo + " ") && fila.endsWith("(" + codigo + ")"))).toBe(true);
  }
  const firmado = objeto.signatureStatus === "signed";
  expect(imagenes).toBe(firmado ? 1 : 0);
  expect(filas).toContain(firmado ? "Firma del viajero" : "Datos aportados por el adulto responsable");
}

test.use({ locale: "en-GB" });

test("identidad, aviso, firma y recepción en inglés sin cambiar los datos", async ({ page }) => {
  const { nextcloud, registro } = await prepararPagina(page);
  await abrir(page, VECTOR_FRAGMENTO);
  const url = page.url();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#paso-titulo")).toContainText("Step 1");
  await page.click("#continuar");
  await expect(page.locator("#e-nombre")).toHaveText("This field is required.");
  await page.selectOption("#idioma", "es");
  await expect(page.locator("#e-nombre")).toHaveText("Este dato es obligatorio.");
  await page.selectOption("#idioma", "en");
  await page.locator("#detalle-privacidad summary").click();
  await expect(page.locator("#tratamiento")).toContainText("Ministry of the Interior");
  await expect(page.locator("#privacidad")).toContainText("Data controller");
  await rellenarIdentidad(page, { nombre: "Firma", apellido1: "Prueba", nacimiento: "1980-03-15", nacionalidad: "Spain" });
  await continuar(page);
  await expect(page.locator("#paso-titulo")).toContainText("Step 2");
  await rellenarDomicilio(page, { pais: "Spain", municipio: "Hinojos", cp: "21740", direccion: "Contacto", responsable: "no" });
  await continuar(page);
  await expect(page.locator("#paso-titulo")).toContainText("Step 3");
  await expect(page.locator("#revision")).toContainText("Country of residence");
  await expect(page.locator("#revision")).toContainText("Spain");
  await continuar(page);
  await expect(page.locator("#paso-titulo")).toContainText("Step 4");
  await firmar(page);
  const antes = await pixelesFirma(page);
  expect(antes).toBeGreaterThan(0);
  await page.selectOption("#idioma", "es");
  await expect(page.locator("#enviar")).toHaveText("Enviar ficha");
  await page.selectOption("#idioma", "en");
  expect(await pixelesFirma(page)).toBe(antes);
  expect(page.url() === url).toBe(true);
  await expect(page.locator("#enviar")).toHaveText("Submit form");
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  await expect(page.locator("#recibido-titulo")).toHaveText("We’ve received one guest’s form");
  const [par] = await parejaValida(nextcloud, VECTOR_TOKEN);
  comprobarPDF(par);
  expect(par.objeto.viajero).toMatchObject({ nombre: "Firma", direccion: "Contacto", pais: "ESP", nacionalidad: "ESP", municipio: "Hinojos" });
  expect(registro.errores).toEqual([]);
});

test("invitación inválida en inglés y cambio manual", async ({ page }) => {
  await prepararPagina(page);
  await abrir(page, "invalid");
  await expect(page.locator("#invalido-texto")).toContainText("Open the full link");
  await page.selectOption("#idioma", "es");
  await expect(page.locator("#invalido-texto")).toContainText("Abre el enlace completo");
});

test("menor extranjero y reintento sin duplicar la ficha al cambiar de idioma", async ({ page }) => {
  const nextcloud = new NextcloudSimulado((p, nc) => nc.puts().length === 2 ? { cortar: true } : null);
  await prepararPagina(page, { nextcloud });
  await abrir(page, VECTOR_FRAGMENTO);
  await rellenarIdentidad(page, { nombre: "Ana", apellido1: "Example", nacimiento: "2023-02-01",
    nacionalidad: "United Kingdom", sinDocumento: true });
  await continuar(page);
  await rellenarDomicilio(page, { pais: "United Kingdom", municipio: "London", cp: "SW1A 1AA",
    acompNombre: "Eva", acompApellido: "Example", parentesco: "HJ" });
  await continuar(page);
  await expect(page.locator("#revision")).toContainText("Son or daughter");
  await continuar(page);
  await expect(page.locator("#texto-confirma-adulto")).toContainText("Eva Example");
  await page.check("#c-confirmaAdulto");
  await page.click("#enviar");
  await expect(page.locator("#resultado-envio")).toHaveText("Receipt unconfirmed");
  await page.selectOption("#idioma", "es");
  await expect(page.locator("#resultado-envio")).toHaveText("Recepción sin confirmar");
  await page.click("#reintentar");
  await expect(page.locator("#recibido")).toBeVisible();
  const [par] = await parejaValida(nextcloud, VECTOR_TOKEN);
  comprobarPDF(par);
  expect(par.objeto.signatureStatus).toBe("adult_reported");
  expect(par.objeto.viajero).toMatchObject({ nacionalidad: "GBR", pais: "GBR", parentesco: "HJ" });
  const peticiones = nextcloud.puts();
  expect(peticiones).toHaveLength(3);
  expect(peticiones[1].cuerpo.equals(peticiones[2].cuerpo)).toBe(true);
});
