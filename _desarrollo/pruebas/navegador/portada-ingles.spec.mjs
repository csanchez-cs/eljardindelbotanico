import { test, expect } from "@playwright/test";

test.use({ locale: "en-GB" });
test("English home, gallery, booking and manual Spanish selection", async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#lista-normas")).toContainText("Maximum 11 guests");
  await expect(page.locator("#lista-galeria figcaption").first()).toHaveText("Front porch");
  await expect(page.locator("#f-viajeros option").last()).toHaveText("11 guests");
  await expect(page.getByRole("button", { name: "Share", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get directions" })).toBeAttached();
  await page.fill("#f-llegada", "2035-09-10");
  await expect(page.locator("#rc-info")).toContainText("2 nights");
  await page.selectOption("#idioma", "es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("#lista-normas")).toContainText("Máximo 11 viajeros");
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute("href", "https://eljardindelbotanico.es/");
});
