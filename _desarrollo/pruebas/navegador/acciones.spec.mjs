import { test, expect } from "@playwright/test";

const url = "https://eljardindelbotanico.es/";
const abrir = page => page.goto("/?origen=ensayo#inicio");
const compartir = page => page.getByRole("button", { name: "Compartir", exact: true }).click();

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost"
    ? route.continue() : route.abort());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: async texto => { window.copia = texto; },
    } });
  });
});

test("comparte solo la URL canónica y permite abrir la ruta al destino del mapa", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = async datos => { window.datos = datos; }; });
  await abrir(page);
  await compartir(page);
  expect(await page.evaluate(() => window.datos)).toEqual({ title: await page.title(), url });
  const ruta = page.getByRole("link", { name: "Cómo llegar" });
  const destino = new URL(await page.locator("#mapa iframe").getAttribute("src")).searchParams.get("q");
  const enlace = new URL(await ruta.getAttribute("href"));
  expect(enlace.origin + enlace.pathname).toBe("https://www.google.com/maps/dir/");
  expect(enlace.searchParams.get("destination")).toBe(destino);
  expect(enlace.searchParams.has("origin")).toBe(false);
});

test("sin compartir nativo copia la URL limpia", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = undefined; });
  await abrir(page);
  await compartir(page);
  expect(await page.evaluate(() => window.copia)).toBe(url);
  await expect(page.getByRole("status")).toContainText("Enlace copiado");
});

test("cancelar no modifica el portapapeles", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.share = async () => { throw new DOMException("Cancelado", "AbortError"); };
  });
  await abrir(page);
  await compartir(page);
  expect(await page.evaluate(() => window.copia)).toBeUndefined();
  await expect(page.getByRole("status")).toBeEmpty();
});

test("si se deniega el portapapeles ofrece el enlace para copiar a mano", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = undefined; });
  await abrir(page);
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error(); }; });
  await compartir(page);
  await expect(page.getByRole("status")).toContainText(url);
});
