import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost"
    ? route.continue() : route.abort());
});

test.describe("Contenido básico", () => {
  test.use({ javaScriptEnabled: false });
  test("se puede consultar la casa y contactar sin JavaScript", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("El Jardín del Botánico");
    await expect(page.locator(".hero-desc")).toContainText("Hinojos");
    await expect(page.locator("#form-reserva")).toBeHidden();
    await expect(page.locator(".contacto-basico")).toBeVisible();
    await expect(page.locator(".contacto-basico a").first()).toHaveAttribute("href", "tel:+34623819900");
    await expect(page.locator(".contacto-basico a").last()).toHaveAttribute("href", "https://wa.me/34623819900");
  });
});

test("si falla la configuración queda el contacto básico", async ({ page }) => {
  await page.route("**/portada/config.js", route => route.abort());
  await page.goto("/");
  await expect(page.locator(".contacto-basico")).toBeVisible();
  await expect(page.locator("#form-reserva")).toBeHidden();
});

test("la vista previa conserva la galería y las fechas para ambas plataformas", async ({ page }) => {
  await page.goto("http://localhost:8002/");
  await expect(page.locator(".contacto-basico")).toBeHidden();
  await expect(page.locator("#form-reserva")).toBeVisible();
  await page.locator("#galeria").scrollIntoViewIfNeeded();
  await expect(page.locator("#lista-galeria figure img").first()).toHaveClass(/cargada/);
  await page.fill("#f-llegada", "2035-09-10");
  await page.fill("#f-salida", "2035-09-14");
  for (const [sitio, entrada, salida] of [["airbnb","check_in","check_out"],["booking","checkin","checkout"]]) {
    const enlaces = page.locator('#rc-plataformas a[href*="' + sitio + '"], #plataformas-reserva a[href*="' + sitio + '"]');
    await expect(enlaces).toHaveCount(2);
    for (const enlace of await enlaces.all()) {
      const url = new URL(await enlace.getAttribute("href"));
      expect(url.searchParams.get(entrada)).toBe("2035-09-10");
      expect(url.searchParams.get(salida)).toBe("2035-09-14");
    }
  }
});

test.describe("Fechas de la estancia", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("usa el día de Madrid y las mismas noches al cambiar de hora", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2030-03-29T23:30:00Z"));
    await page.goto("/");
    await expect(page.locator("#f-llegada")).toHaveAttribute("min", "2030-03-30");
    await page.fill("#f-llegada", "2030-03-30");
    await expect(page.locator("#f-salida")).toHaveValue("2030-04-01");
    await expect(page.locator("#rc-info")).toHaveText("2 noches · del 30/03/2030 al 01/04/2030");
    await page.evaluate(() => { window.open = url => { window.consulta = url; }; });
    await page.click("#rc-enviar");
    const consulta = new URL(await page.evaluate(() => window.consulta));
    expect(consulta.searchParams.get("text")).toContain("del 30/03/2030 al 01/04/2030 (2 noches)");
  });
});
