import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { vector } from "../invitaciones.mjs";
import { RAIZ, NextcloudSimulado, VECTOR_FRAGMENTO, continuar, firmar, prepararPagina } from "./utilidades.mjs";

const VISTA = "http://localhost:8002";

test("la publicación de Netlify contiene la web y la demostración, sin utilidades ni pruebas", async ({ page, request }) => {
  for (const ruta of ["/", "/checkin/", "/checkin/js/app.js", "/checkin/vendor/jspdf/jspdf.umd.min.js", "/checkin/vendor/dejavu/DejaVuSans-latin.ttf", "/checkin/esquema/ficha-v1.schema.json", "/imagenes/og-casa-rural-piscina-jardin-donana.jpg", "/sitemap.xml", "/robots.txt", "/_headers"]) {
    expect((await request.get(VISTA + ruta)).status(), ruta).toBe(200);
  }
  for (const ruta of ["/_desarrollo/pruebas/recursos/invitacion-v2.json", "/_desarrollo/pruebas/emisor_v2.py", "/_desarrollo/package.json", "/_desarrollo/pruebas/playwright.config.mjs", "/README.md", "/REGISTRO-VIAJEROS.md", "/netlify.toml", "/CNAME", "/checkin/claves/pruebas/publica.jwk.json"]) {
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

test("el resultado publicado excluye el vector, la clave de ensayo y su identidad", () => {
  const salida = join(RAIZ, "_publicacion");
  const marcas = [vector.jwk.kid, vector.jwk.x, vector.fragmento.slice(1), vector.datos.uploadToken,
    ...Object.values(vector.datos.privacidad).filter((v) => v !== "no_profesional")];
  for (const f of readdirSync(salida, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const bytes = readFileSync(join(f.parentPath, f.name));
    expect(marcas.some((s) => bytes.includes(s)), f.name).toBe(false);
  }
});
