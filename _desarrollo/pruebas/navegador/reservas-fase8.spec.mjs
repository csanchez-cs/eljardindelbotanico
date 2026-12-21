import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost"
    ? route.continue() : route.abort());
});

test("corregir un campo actualiza el resumen sin mover el foco", async ({ page }) => {
  await page.goto("/checkin/#demo");
  await page.click("#continuar");
  const errores = page.locator("#resumen-lista li");
  const total = await errores.count();
  await page.fill("#c-nombre", "Prueba");
  await page.locator("#c-apellido1").focus();
  await expect(page.locator("#c-apellido1")).toBeFocused();
  await expect(errores).toHaveCount(total - 1);
  await expect(page.locator("#resumen-titulo")).toContainText(String(total - 1));
  await expect(page.locator("#resumen-lista")).not.toContainText("Nombre:");
});

test("las fechas pasadas se retiran de las plataformas y no abren WhatsApp", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => { window.open = () => { window.abierto = true; }; });
  await page.fill("#f-llegada", "2035-09-10");
  await page.fill("#f-llegada", "2020-02-01");
  await page.click("#rc-enviar");
  await expect(page.locator("#rc-info")).toContainText("anterior a hoy");
  for (const enlace of await page.locator("#rc-plataformas a").all()) {
    await expect(enlace).not.toHaveAttribute("href", /check_?in=/);
  }
  expect(await page.evaluate(() => window.abierto)).toBeFalsy();
});

test("cambiar de idioma conserva la estancia solo para la recarga", async ({ page }) => {
  await page.goto("/");
  await page.fill("#f-llegada", "2035-09-10");
  await page.fill("#f-salida", "2035-09-14");
  await page.selectOption("#f-viajeros", "6");
  await page.selectOption("#idioma", "en");
  await page.waitForURL("**/?lang=en");
  await expect(page.locator("#rc-info")).toContainText("4 nights");
  await expect(page.locator("#f-viajeros")).toHaveValue("6");
  await expect(page.locator("#f-llegada")).toHaveValue("2035-09-10");
  await expect(page.locator("#f-salida")).toHaveValue("2035-09-14");
  expect(await page.evaluate(() => sessionStorage.getItem("reservaIdioma"))).toBeNull();
});
