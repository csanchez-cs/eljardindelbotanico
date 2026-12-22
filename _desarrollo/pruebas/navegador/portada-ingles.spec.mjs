import { test, expect } from "@playwright/test";

test.use({ locale: "en-GB" });
test("English home, gallery, booking and manual Spanish selection", async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#lista-normas")).toContainText("Maximum 12 guests");
  await expect(page.locator("#lista-galeria figcaption").first()).toHaveText("Front porch");
  await expect(page.locator("#f-viajeros option").last()).toHaveText("12 guests");
  await expect(page.locator("#f-viajeros")).toHaveValue("12");
  await expect(page.getByRole("button", { name: "Share", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get directions" })).toBeAttached();
  await page.fill("#f-llegada", "2035-09-10");
  await expect(page.locator("#rc-info")).toContainText("2 nights");
  await page.selectOption("#idioma", "es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("#lista-normas")).toContainText("Máximo 12 viajeros");
  for (const width of [320, 481, 561, 981, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const acciones = await page.locator(".cab-acciones").boundingBox();
    expect(acciones.x + acciones.width).toBeLessThanOrEqual(width);
  }
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute("href", "https://eljardindelbotanico.es/");
});
