import { test, expect } from "@playwright/test";
import { abrir, continuar, datosInvitacion, firmarInvitacion, nuevaClave, prepararPagina, rellenarDomicilio, rellenarIdentidad } from "./utilidades.mjs";

// Cumpleaños el mismo día de la entrada, la víspera y el día siguiente.
const CASOS = [
  { entrada: "2035-05-12", nacimiento: "2021-05-12", edad: 14, tramo: "menor" },
  { entrada: "2035-05-12", nacimiento: "2021-05-11", edad: 14, tramo: "menor" },
  { entrada: "2035-05-12", nacimiento: "2021-05-13", edad: 13, tramo: "menor14" },
  { entrada: "2035-05-12", nacimiento: "2017-05-12", edad: 18, tramo: "adulto" },
  { entrada: "2035-05-12", nacimiento: "2017-05-11", edad: 18, tramo: "adulto" },
  { entrada: "2035-05-12", nacimiento: "2017-05-13", edad: 17, tramo: "menor" },
  // Nacimiento un 29 de febrero: en años no bisiestos cumple el 1 de marzo.
  { entrada: "2026-02-28", nacimiento: "2012-02-29", edad: 13, tramo: "menor14" },
  { entrada: "2026-03-01", nacimiento: "2012-02-29", edad: 14, tramo: "menor" },
  { entrada: "2028-02-29", nacimiento: "2012-02-29", edad: 16, tramo: "menor" },
  { entrada: "2026-02-28", nacimiento: "2008-02-29", edad: 17, tramo: "menor" },
  { entrada: "2026-03-01", nacimiento: "2008-02-29", edad: 18, tramo: "adulto" },
];

for (const c of CASOS) {
  test(`nacido ${c.nacimiento}, entrada ${c.entrada}: ${c.edad} años`, async ({ page }) => {
    const clave = await nuevaClave();
    await prepararPagina(page, { jwk: clave.jwk });
    const salida = new Date(Date.parse(c.entrada + "T00:00:00Z") + 2 * 86400000).toISOString().slice(0, 10);
    const datos = datosInvitacion({ entrada: c.entrada, salida, expiresAt: "2035-12-31T00:00:00+01:00" });
    await abrir(page, await firmarInvitacion(clave, datos));
    await rellenarIdentidad(page, { nombre: "Ana", apellido1: "Ficticia", nacimiento: c.nacimiento, documento: "PAS", numero: "AB123" });
    await expect(page.locator("#info-edad")).toContainText(`tendrá ${c.edad} años`);
    await expect(page.locator('[data-campo="sinDocumento"]')).toBeVisible({ visible: c.tramo === "menor14" });
    await continuar(page, 2);
    await expect(page.locator('[data-campo="acompanante"]')).toBeVisible({ visible: c.tramo !== "adulto" });
    await expect(page.locator('[data-campo="responsableMenor"]')).toBeVisible({ visible: c.tramo === "adulto" });
    if (c.tramo === "adulto") {
      await expect(page.locator('[data-campo="parentesco"]')).toBeHidden();
      await rellenarDomicilio(page, { responsable: "si", parentesco: "PM" });
    } else {
      await expect(page.locator('[data-campo="parentesco"]')).toBeVisible();
      await rellenarDomicilio(page, { acompNombre: "Eva", acompApellido: "Ficticia", parentesco: "HJ" });
    }
    await continuar(page, 3);
    await continuar(page, 4);
    await expect(page.locator("#bloque-firma")).toBeVisible({ visible: c.tramo !== "menor14" });
    await expect(page.locator("#bloque-menor")).toBeVisible({ visible: c.tramo === "menor14" });
  });
}

test("con 14 años no se puede marcar «sin documento»; al cumplirlos se vacía la casilla", async ({ page }) => {
  const clave = await nuevaClave();
  await prepararPagina(page, { jwk: clave.jwk });
  await abrir(page, await firmarInvitacion(clave, datosInvitacion()));
  await rellenarIdentidad(page, { nombre: "Ana", apellido1: "Ficticia", nacimiento: "2021-05-13", sinDocumento: true });
  await expect(page.locator('[data-campo="tipoDocumento"]')).toBeHidden();
  // Corrige el año: ahora tiene 14 años el día de entrada
  await page.fill("#c-nacDia", "12");
  await page.locator("#c-nacDia").blur();
  await expect(page.locator('[data-campo="sinDocumento"]')).toBeHidden();
  await expect(page.locator("#c-sinDocumento")).not.toBeChecked();
  await expect(page.locator('[data-campo="tipoDocumento"]')).toBeVisible();
  await continuar(page);
  await expect(page.locator("#e-tipoDocumento")).toContainText("Elige el tipo de documento");
});

test("fechas de nacimiento futuras o posteriores a la entrada", async ({ page }) => {
  const clave = await nuevaClave();
  await prepararPagina(page, { jwk: clave.jwk });
  await abrir(page, await firmarInvitacion(clave, datosInvitacion()));
  await rellenarIdentidad(page, { nombre: "Ana", apellido1: "Ficticia", nacimiento: "2027-01-01" });
  await continuar(page);
  await expect(page.locator("#e-nacimiento")).toHaveText("La fecha de nacimiento no puede ser futura.");
  await page.fill("#c-nacDia", "31");
  await page.selectOption("#c-nacMes", "2");
  await page.fill("#c-nacAnio", "1990");
  await continuar(page);
  await expect(page.locator("#e-nacimiento")).toContainText("fecha real");
});
