import { test, expect } from "@playwright/test";
import {
  NextcloudSimulado, VECTOR_FRAGMENTO, VECTOR_TOKEN, abrir, continuar, elegirPais, firmar, parejaValida, prepararPagina,
  rellenarDomicilio, rellenarIdentidad,
} from "./utilidades.mjs";

const base = { nombre: "Ana", apellido1: "Ficticia", apellido2: "Prueba", nacimiento: "1990-01-01" };

test.describe("Documento de identidad", () => {
  const validos = [
    ["NIF", "12345678z", "BAA000589", "12345678Z"],
    ["NIF", " 00000000-T ", "ABC123456", "00000000T"],
    ["NIE", "X1234567L", "E00000000", "X1234567L"],
    ["NIE", "y-1234567-x", "E00000001", "Y1234567X"],
    ["NIE", "Z1234567R", "E00000002", "Z1234567R"],
    ["PAS", "xa 12 34 56", undefined, "XA123456"],
    ["OTRO", "id-0001.ab", undefined, "ID0001AB"],
  ];
  for (const [tipo, numero, soporte, esperado] of validos) {
    test(`${tipo} ${numero.trim()} → ${esperado}`, async ({ page }) => {
      const nextcloud = new NextcloudSimulado();
      await prepararPagina(page, { nextcloud });
      await abrir(page, VECTOR_FRAGMENTO);
      await rellenarIdentidad(page, { ...base, documento: tipo, numero, soporte });
      await continuar(page, 2);
      await rellenarDomicilio(page, { responsable: "no" });
      await continuar(page, 3);
      await expect(page.locator("#revision")).toContainText(esperado);
      await continuar(page, 4);
      await firmar(page);
      await page.click("#enviar");
      await expect(page.locator("#recibido")).toBeVisible();
      const [p] = await parejaValida(nextcloud, VECTOR_TOKEN);
      expect(p.objeto.viajero.numeroDocumento).toBe(esperado);
      expect(p.objeto.viajero.tipoDocumento).toBe(tipo);
      expect(p.objeto.viajero.soporteDocumento).toBe(soporte ? soporte.toUpperCase() : "");
    });
  }

  const errores = [
    ["NIF", "12345678A", "BAA000589", "e-numeroDocumento", "La letra no corresponde"],
    ["NIF", "1234567Z", "BAA000589", "e-numeroDocumento", "8 cifras y una letra"],
    ["NIE", "X1234567A", "E00000000", "e-numeroDocumento", "La letra no corresponde"],
    ["NIE", "W1234567L", "E00000000", "e-numeroDocumento", "empieza por X, Y o Z"],
    ["NIF", "12345678Z", "123456", "e-soporteDocumento", "No es el CAN"],
    ["NIF", "12345678Z", "", "e-soporteDocumento", "número de soporte"],
    ["PAS", "AB-12_34*", undefined, "e-numeroDocumento", "solo letras y números"],
    ["PAS", "A1234567890123456", undefined, "e-numeroDocumento", "como máximo 15"],
  ];
  for (const [tipo, numero, soporte, campo, texto] of errores) {
    test(`error: ${tipo} ${numero} / soporte «${soporte ?? "—"}»`, async ({ page }) => {
      await prepararPagina(page);
      await abrir(page, VECTOR_FRAGMENTO);
      await rellenarIdentidad(page, { ...base, documento: tipo, numero, soporte });
      await continuar(page);
      await expect(page.locator("#paso-titulo")).toContainText("Paso 1 de 4");
      await expect(page.locator(`#${campo}`)).toContainText(texto);
      await expect(page.locator("#resumen-errores")).toBeVisible();
      // El foco va al primer campo incorrecto
      const enfocado = await page.evaluate(() => document.activeElement.id);
      expect(enfocado).toBe(campo.replace("e-", "c-"));
    });
  }

  test("con DNI el segundo apellido es obligatorio; con pasaporte no", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await rellenarIdentidad(page, { ...base, apellido2: "", documento: "NIF", numero: "12345678Z", soporte: "BAA000589" });
    await continuar(page);
    await expect(page.locator("#e-apellido2")).toContainText("Con DNI español hace falta el segundo apellido");
    await page.check("input[name=tipoDocumento][value=PAS]");
    await expect(page.locator('[data-campo="soporteDocumento"]')).toBeHidden();
    await page.fill("#c-numeroDocumento", "AB123");
    await continuar(page, 2);
  });

  test("cambiar de DNI a pasaporte vacía el soporte", async ({ page }) => {
    const nextcloud = new NextcloudSimulado();
    await prepararPagina(page, { nextcloud });
    await abrir(page, VECTOR_FRAGMENTO);
    await rellenarIdentidad(page, { ...base, documento: "NIF", numero: "12345678Z", soporte: "BAA000589" });
    await page.check("input[name=tipoDocumento][value=PAS]");
    await page.check("input[name=tipoDocumento][value=NIF]");
    await expect(page.locator("#c-soporteDocumento")).toHaveValue("");
  });
});

test.describe("Domicilio y contacto", () => {
  test("errores concretos de código postal y contacto", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await rellenarIdentidad(page, { ...base, documento: "PAS", numero: "AB1" });
    await continuar(page, 2);
    await rellenarDomicilio(page, { cp: "99000", municipio: null, contacto: "12345", responsable: "no" });
    await continuar(page);
    await expect(page.locator("#e-codigoPostal")).toHaveText("Las dos primeras cifras deben estar entre 01 y 52.");
    await expect(page.locator("#e-contacto")).toContainText("6 a 19 cifras");
    await page.fill("#c-codigoPostal", "2173");
    await page.check("input[name=tipoContacto][value=email]");
    await page.fill("#c-contacto", "nombre@dominio");
    await continuar(page);
    await expect(page.locator("#e-codigoPostal")).toHaveText("En España el código postal tiene 5 cifras.");
    await expect(page.locator("#e-contacto")).toContainText("correo electrónico válido");
    await expect(page.locator('[data-campo="sinCodigoPostal"]')).toBeHidden();
  });

  test("los avisos no aparecen mientras se escribe", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await page.locator("#c-nombre").pressSequentially("123");
    await expect(page.locator("#e-nombre")).toBeHidden();
    await continuar(page);
    await expect(page.locator("#e-nombre")).toBeVisible();
    await page.fill("#c-nombre", "Ana");
    await expect(page.locator("#e-nombre")).toBeVisible(); // sigue hasta salir del campo
    await page.locator("#c-nombre").blur();
    await expect(page.locator("#e-nombre")).toBeHidden();
  });

  test("Intro en un campo no envía la ficha: valida el paso", async ({ page }) => {
    const nextcloud = new NextcloudSimulado();
    await prepararPagina(page, { nextcloud });
    await abrir(page, VECTOR_FRAGMENTO);
    await page.fill("#c-nombre", "Ana");
    await page.press("#c-nombre", "Enter");
    await expect(page.locator("#paso-titulo")).toContainText("Paso 1 de 4");
    await expect(page.locator("#resumen-errores")).toBeVisible();
    expect(nextcloud.peticiones).toHaveLength(0);
  });

  test("extranjero con código alfanumérico, municipio con tilde y residencia sin código postal (SIN_CP)", async ({ page }) => {
    const nextcloud = new NextcloudSimulado();
    await prepararPagina(page, { nextcloud });
    await abrir(page, VECTOR_FRAGMENTO);
    await rellenarIdentidad(page, { nombre: "Seán", apellido1: "Ó Briain", nacimiento: "1975-07-07", nacionalidad: "Irlanda", documento: "PAS", numero: "PA1234567" });
    await continuar(page, 2);
    await rellenarDomicilio(page, { pais: "Reino Unido", direccion: "1 Test Lane", municipio: "Londres", cp: "sw1a 1aa", contacto: "+44 20 7946 0000", responsable: "no" });
    await continuar(page, 3);
    await expect(page.locator("#revision")).toContainText("SW1A 1AA");
    await page.locator(".revision-grupo", { hasText: "Domicilio" }).getByRole("button", { name: /Corregir/ }).click();
    await elegirPais(page, "c-pais", "Irlanda");
    await page.fill("#c-municipio", "Dún Laoghaire");
    await page.fill("#c-codigoPostal", "");
    await page.check("#c-sinCodigoPostal");
    await expect(page.locator('[data-campo="codigoPostal"]')).toBeHidden();
    await continuar(page, 3);
    await expect(page.locator("#revision")).toContainText("Sin código postal");
    await continuar(page, 4);
    await firmar(page);
    await page.click("#enviar");
    await expect(page.locator("#recibido")).toBeVisible();
    const [p] = await parejaValida(nextcloud, VECTOR_TOKEN);
    expect(p.objeto.issues).toEqual(["SIN_CP"]);
    expect(p.objeto.viajero).toMatchObject({ codigoPostal: "", pais: "IRL", nacionalidad: "IRL", municipio: "Dún Laoghaire", nombre: "Seán", apellido1: "Ó Briain", contacto: "+442079460000" });
  });

  test("buscador de países sin tildes y con España destacada", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await page.click("#c-nacionalidad");
    await expect(page.locator("#c-nacionalidad ~ ul [role=option]").first()).toHaveText("España");
    await page.fill("#c-nacionalidad", "peru");
    await expect(page.locator("#c-nacionalidad ~ ul [role=option]").first()).toHaveText("Perú");
    await page.press("#c-nacionalidad", "ArrowDown");
    await page.press("#c-nacionalidad", "Enter");
    await expect(page.locator("#c-nacionalidad")).toHaveValue("Perú");
    await expect(page.locator("#paso-titulo")).toContainText("Paso 1 de 4"); // Intro en la lista no avanza
    await page.fill("#c-nacionalidad", "holanda");
    await expect(page.locator("#c-nacionalidad ~ ul [role=option]").first()).toHaveText("Países Bajos");
  });

  test("cambiar de adulto a menor elimina las respuestas que ya no corresponden", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await rellenarIdentidad(page, { ...base, documento: "PAS", numero: "AB1" });
    await continuar(page, 2);
    await rellenarDomicilio(page, { responsable: "si", parentesco: "PM" });
    await page.click("#atras");
    await page.fill("#c-nacAnio", "2020");
    await page.locator("#c-nacAnio").blur();
    await continuar(page, 2);
    await expect(page.locator('[data-campo="responsableMenor"]')).toBeHidden();
    await expect(page.locator("#c-parentesco")).toHaveValue("");
    await expect(page.locator("input[name=responsableMenor]:checked")).toHaveCount(0);
    // Los valores de otros campos se conservan al retroceder
    await expect(page.locator("#c-direccion")).toHaveValue("Calle Ficticia 1");
  });
});
