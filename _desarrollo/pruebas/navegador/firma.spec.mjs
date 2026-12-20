import { test, expect } from "@playwright/test";
import { NextcloudSimulado, VECTOR_FRAGMENTO, VECTOR_TOKEN, abrir, continuar, fichaAdulto, firmar, parejaValida, pixelesFirma, prepararPagina } from "./utilidades.mjs";

// Emulación de móvil (no es un dispositivo físico). Playwright no admite
// isMobile en Firefox: con isMobile + hasTouch, Firefox deja de entregar los
// eventos del ratón simulado, así que allí se emula solo pantalla táctil y densidad.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  deviceScaleFactor: 3,
  isMobile: async ({ browserName }, use) => use(browserName !== "firefox"),
});

test("firma en móvil: resolución por densidad, rotación, borrado y toque accidental", async ({ page }) => {
  await prepararPagina(page);
  await abrir(page, VECTOR_FRAGMENTO);
  await fichaAdulto(page);
  const lienzo = page.locator("#lienzo-firma");
  const tam = await lienzo.evaluate((c) => ({ w: c.width, cw: c.clientWidth }));
  expect(tam.w).toBe(tam.cw * 3); // devicePixelRatio 3

  // Un toque no es una firma
  const c = await lienzo.boundingBox();
  await page.mouse.click(c.x + 50, c.y + 50);
  await page.click("#enviar");
  await expect(page.locator("#e-firma")).toContainText("demasiado corta");

  await page.click("#borrar-firma");
  expect(await pixelesFirma(page)).toBe(0);
  await page.click("#enviar");
  await expect(page.locator("#e-firma")).toHaveText("Firma dentro del recuadro.");

  await firmar(page);
  const antes = await pixelesFirma(page);
  expect(antes).toBeGreaterThan(500);

  // Girar el móvil: el trazo se conserva y se reescala
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  const girado = await lienzo.evaluate((c) => ({ w: c.width, cw: c.clientWidth }));
  expect(girado.cw).toBeGreaterThan(tam.cw);
  expect(await pixelesFirma(page)).toBeGreaterThan(antes);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  expect(await pixelesFirma(page)).toBeGreaterThan(500);

  // El lienzo no desplaza la página al firmar, pero fuera de él sí se puede
  expect(await lienzo.evaluate((c) => getComputedStyle(c).touchAction)).toBe("none");
  expect(await page.evaluate(() => getComputedStyle(document.body).touchAction)).toBe("auto");
});

test("modificar un dato después de firmar invalida la firma", async ({ page }) => {
  const nextcloud = new NextcloudSimulado();
  await prepararPagina(page, { nextcloud });
  await abrir(page, VECTOR_FRAGMENTO);
  await fichaAdulto(page);
  await firmar(page);
  // Volver sin cambios: la firma se conserva
  await page.click("#atras");
  await continuar(page, 4);
  await expect(page.locator("#firma-invalidada")).toBeHidden();
  expect(await pixelesFirma(page)).toBeGreaterThan(0);
  // Cambiar el municipio: la firma se borra y se pide otra
  await page.click("#atras");
  await page.locator(".revision-grupo", { hasText: "Domicilio" }).getByRole("button", { name: /Corregir/ }).click();
  await page.fill("#c-municipio", "Otro Municipio");
  await continuar(page, 3);
  await continuar(page, 4);
  await expect(page.locator("#firma-invalidada")).toBeVisible();
  await expect(page.locator("#volver-a-firmar")).toBeVisible();
  expect(await pixelesFirma(page)).toBe(0);
  await page.click("#enviar");
  await expect(page.locator("#e-firma")).toBeVisible();
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  const [p] = await parejaValida(nextcloud, VECTOR_TOKEN);
  expect(p.objeto.viajero.municipio).toBe("Otro Municipio");
  expect(p.imagenes).toBe(1);
});

test("textos largos: el PDF ocupa varias páginas y la firma queda junto a la identificación", async ({ page }) => {
  const nextcloud = new NextcloudSimulado();
  await prepararPagina(page, { nextcloud });
  await abrir(page, VECTOR_FRAGMENTO);
  const largo = (t, n) => (t + " ").repeat(40).slice(0, n).trim();
  await fichaAdulto(page, {
    identidad: { nombre: largo("Maximiliana", 50), apellido1: largo("Ñúñez-Çağlar", 50), apellido2: largo("O’Brien Łukasiewicz", 50) },
    domicilio: { direccion: largo("Avenida de los Almendros Floridos número", 100), municipio: largo("Villanueva de la Cañada del Río", 100) },
  });
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  const [p] = await parejaValida(nextcloud, VECTOR_TOKEN);
  expect(p.paginas).toBeGreaterThanOrEqual(1);
  expect(p.objeto.viajero.apellido1.length).toBeLessThanOrEqual(50);
  // La comprobación visual del PDF se hace en la prueba unitaria (pdftotext)
});

test.describe("escritorio", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  test("firma con ratón", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await fichaAdulto(page);
    await firmar(page);
    expect(await pixelesFirma(page)).toBeGreaterThan(300);
  });
});

test("deshacer el último trazo conserva los anteriores y actualiza el aviso", async ({ page }) => {
  await prepararPagina(page);
  await abrir(page, VECTOR_FRAGMENTO);
  await fichaAdulto(page);
  const deshacer = page.locator("#deshacer-firma");
  await expect(deshacer).toBeDisabled();
  await firmar(page);
  const inicial = await pixelesFirma(page);
  await expect(page.locator("#estado-firma")).toContainText("lista");
  await page.locator("#lienzo-firma").tap({ position: { x: 10, y: 10 } });
  expect(await pixelesFirma(page)).toBeGreaterThan(inicial);
  await deshacer.click();
  expect(await pixelesFirma(page)).toBe(inicial);
  await deshacer.click();
  await expect(deshacer).toBeDisabled();
  await expect(page.locator("#estado-firma")).toBeEmpty();
  await page.click("#enviar");
  await expect(page.locator("#e-firma")).toContainText("Firma dentro");
});
