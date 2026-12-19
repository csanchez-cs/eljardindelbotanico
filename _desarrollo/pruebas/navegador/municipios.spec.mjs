import { test, expect } from "@playwright/test";

for (const width of [360, 1280]) {
  test("Municipio según residencia a " + width + " px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/checkin/#demo");
    await page.locator("#rellenar-demo").click();
    await page.locator("#continuar").click();
    const pais = page.locator("#c-pais");
    const cp = page.locator("#c-codigoPostal");
    const municipio = page.locator("#c-municipio");
    const elegir = async nombre => {
      await pais.fill(nombre);
      await pais.press("ArrowDown");
      await pais.press("Enter");
    };
    await elegir("España");
    await expect(municipio).toBeDisabled();
    await cp.fill("21740");
    await municipio.fill("hinojos");
    await municipio.press("ArrowDown");
    await municipio.press("Enter");
    await expect(municipio).toHaveValue("Hinojos");
    await cp.fill("41001");
    await expect(municipio).toHaveValue("");
    await municipio.fill("Hinojos");
    await page.locator("#continuar").click();
    await expect(page.locator("#e-municipio")).toContainText("provincia");
    await municipio.fill("Sevi");
    await page.locator("#ine-41091").click();
    await page.locator("#continuar").click();
    const revision = page.locator('fieldset[data-paso="3"]');
    await expect(revision).toContainText("Sevilla");
    await page.locator("#atras").click();
    await elegir("Portugal");
    await expect(municipio).toHaveValue("");
    await municipio.fill("Lisboa");
    await cp.fill("1000-001");
    await page.locator("#continuar").click();
    await expect(revision).toContainText("Lisboa");
  });
}
