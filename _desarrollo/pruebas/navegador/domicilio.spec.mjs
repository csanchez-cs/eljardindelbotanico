import { test, expect } from "@playwright/test";
import { abrir, continuar, fichaAdulto, firmar, pixelesFirma, prepararPagina, rellenarIdentidad,
  VECTOR_FRAGMENTO } from "./utilidades.mjs";

async function recibir(page, domicilio = {}) {
  await prepararPagina(page);
  await abrir(page, VECTOR_FRAGMENTO);
  await fichaAdulto(page, { domicilio });
  await expect(page.locator("#guardar-domicilio")).not.toBeChecked();
  await page.check("#guardar-domicilio");
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#mismo-domicilio")).toBeVisible();
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
}

test("solo se copia el domicilio elegido y se puede editar", async ({ page }) => {
  await recibir(page, { pais: "España", cp: "21740", municipio: "Hinojos" });
  await page.click("#mismo-domicilio");
  for (const id of ["nombre", "apellido1", "numeroDocumento", "nacAnio", "nacionalidad", "contacto"]) {
    await expect(page.locator("#c-" + id)).toHaveValue("");
  }
  await rellenarIdentidad(page, { nombre: "Otra", apellido1: "Prueba", nacimiento: "1980-03-15" });
  await continuar(page, 2);
  await expect(page.locator("#c-pais")).toHaveValue("España");
  await expect(page.locator("#c-direccion")).toHaveValue("Calle Ficticia 1");
  await expect(page.locator("#c-codigoPostal")).toHaveValue("21740");
  await expect(page.locator("#c-municipio")).toHaveValue("Hinojos");
  await expect(page.locator("#a-municipio")).toContainText("Huelva");
  await page.fill("#c-direccion", "Calle de ensayo");
  await page.fill("#c-contacto", "600000001");
  await page.check("input[name=responsableMenor][value=no]");
  await continuar(page, 3);
  await expect(page.locator("#revision")).toContainText("Calle de ensayo");
  await continuar(page, 4);
  expect(await pixelesFirma(page)).toBe(0);
  await expect(page.locator("#guardar-domicilio")).not.toBeChecked();
});

test("sin CP, la recepción indica revisión y se puede terminar", async ({ page }) => {
  await recibir(page, { sinCp: true });
  await expect(page.locator("#revision-postal")).toBeVisible();
  await page.click("#terminar");
  await expect(page.locator("#fin-titulo")).toBeFocused();
  await expect(page.locator("#c-direccion")).toHaveValue("");
  await page.reload();
  await expect(page.locator("#c-nombre")).toBeVisible();
  await expect(page.locator("#c-direccion")).toHaveValue("");
  await expect(page.locator("#mismo-domicilio")).toBeHidden();
});

test("empezar desde cero descarta también la dirección", async ({ page }) => {
  await recibir(page);
  await page.click("#otra-persona");
  for (const id of ["pais", "direccion", "municipio", "codigoPostal"]) {
    await expect(page.locator("#c-" + id)).toHaveValue("");
  }
});
