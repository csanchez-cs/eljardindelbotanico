import { test, expect } from "@playwright/test";
import { NextcloudSimulado, VECTOR_FRAGMENTO, continuar, firmar, prepararPagina } from "./utilidades.mjs";

const VISTA = "http://localhost:8002";

test("la publicación de Netlify contiene la web y la demostración, sin utilidades ni pruebas", async ({ page, request }) => {
  for (const ruta of ["/", "/checkin/", "/checkin/js/app.js", "/checkin/vendor/jspdf/jspdf.umd.min.js", "/checkin/vendor/dejavu/DejaVuSans-latin.ttf", "/checkin/esquema/ficha-v1.schema.json", "/imagenes/og-casa-rural-piscina-jardin-donana.jpg", "/sitemap.xml", "/robots.txt", "/_headers"]) {
    expect((await request.get(VISTA + ruta)).status(), ruta).toBe(200);
  }
  for (const ruta of ["/_desarrollo/package.json", "/_desarrollo/pruebas/playwright.config.mjs", "/README.md", "/REGISTRO-VIAJEROS.md", "/netlify.toml", "/CNAME", "/checkin/claves/pruebas/publica.jwk.json"]) {
    expect((await request.get(VISTA + ruta)).status(), ruta).toBe(404);
  }
  const cabeceras = await (await request.get(VISTA + "/_headers")).text();
  expect(cabeceras).toContain("X-Frame-Options: DENY");
  expect(cabeceras).toContain("frame-ancestors 'none'");

  const nextcloud = new NextcloudSimulado();
  const { registro } = await prepararPagina(page, { nextcloud });
  // Una invitación real no se acepta en la vista previa
  await page.goto(`${VISTA}/checkin/#${VECTOR_FRAGMENTO}`);
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await page.click("#abrir-demo");
  await page.click("#rellenar-demo");
  await continuar(page, 2);
  await continuar(page, 3);
  await continuar(page, 4);
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#demo-resultado")).toBeVisible();
  expect(nextcloud.peticiones).toHaveLength(0);
  expect(registro.claves).toBe(0);
  expect(registro.errores).toEqual([]);
  expect(registro.consola).toEqual([]);
});
