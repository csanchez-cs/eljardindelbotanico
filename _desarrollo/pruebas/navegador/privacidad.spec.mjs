import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  NextcloudSimulado, RAIZ, VECTOR_FRAGMENTO, abrir, continuar, fichaAdulto, firmar, prepararPagina, rellenarIdentidad,
  sha256, validarEsquema,
} from "./utilidades.mjs";

const CAPTURAS = join(RAIZ, "_desarrollo", "test-results", "capturas");

test.describe("Privacidad", () => {
  test("red, consola, historial y almacenamiento tras un envío", async ({ page, context }) => {
    const nextcloud = new NextcloudSimulado();
    const { registro } = await prepararPagina(page, { nextcloud });
    await abrir(page, VECTOR_FRAGMENTO);
    const historial = await page.evaluate(() => history.length);
    await fichaAdulto(page);
    await firmar(page);
    await page.click("#enviar");
    await expect(page.locator("#recibido")).toBeVisible();
    // Solo GET al sitio estático; los datos solo van a Nextcloud por PUT
    expect(registro.locales.every((r) => r.metodo === "GET" && !r.cuerpo)).toBe(true);
    expect(registro.locales.some((r) => r.url.includes("?"))).toBe(false);
    expect(registro.externos).toEqual([]);
    expect(nextcloud.peticiones.every((p) => p.metodo === "PUT")).toBe(true);
    expect(registro.consola).toEqual([]);
    expect(registro.errores).toEqual([]);
    expect(await page.evaluate(() => history.length)).toBe(historial);
    const almacenamiento = await page.evaluate(async () => ({
      local: localStorage.length,
      sesion: sessionStorage.length,
      idb: indexedDB.databases ? (await indexedDB.databases()).length : 0,
      caches: (await caches.keys()).length,
      cookies: document.cookie,
    }));
    expect(almacenamiento).toEqual({ local: 0, sesion: 0, idb: 0, caches: 0, cookies: "" });
    expect(await context.cookies()).toEqual([]);
    // Tras la recepción no queda ningún dato del viajero en la página
    const html = await page.content();
    expect(html).not.toContain("Ensayo");
    expect(html).not.toContain("DEMO1");
  });

  test("Atrás, recargar o volver desde otra página no muestran datos anteriores", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await rellenarIdentidad(page, { nombre: "Secreta", apellido1: "Anterior", nacimiento: "1980-01-01", documento: "PAS", numero: "AB123" });
    await page.reload();
    await expect(page.locator("#registro")).toBeVisible();
    await expect(page.locator("#c-nombre")).toHaveValue("");
    await rellenarIdentidad(page, { nombre: "Secreta", apellido1: "Anterior", nacimiento: "1980-01-01", documento: "PAS", numero: "AB123" });
    await page.goto("/");
    await page.goBack();
    await expect(page.locator("#registro")).toBeVisible();
    await expect(page.locator("#c-nombre")).toHaveValue("");
    await expect(page.locator("#c-numeroDocumento")).toHaveValue("");
    await expect(page.locator("#paso-titulo")).toContainText("Paso 1 de 4");
  });

  test("cabeceras de la página: noindex, no-referrer y CSP restrictiva", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute("content", "noindex,nofollow,noarchive");
    await expect(page.locator('meta[name=referrer]')).toHaveAttribute("content", "no-referrer");
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("script-src 'self';");
    expect(csp).toContain("connect-src 'self' https://secloud.duckdns.org;");
    expect(csp).not.toContain("unsafe");
    expect(await page.locator("script:not([src])").count()).toBe(0);
    expect(await page.locator("[style]").count()).toBe(0);
    expect(await page.locator("iframe").count()).toBe(0);
  });
});

test.describe("Pantallas, teclado y zoom", () => {
  for (const ancho of [320, 390, 768, 1440]) {
    test(`${ancho} px: sin desbordamiento ni controles ocultos`, async ({ page }) => {
      mkdirSync(CAPTURAS, { recursive: true });
      await page.setViewportSize({ width: ancho, height: 900 });
      await prepararPagina(page);
      await abrir(page, VECTOR_FRAGMENTO);
      const revisar = async (nombre) => {
        const m = await page.evaluate(() => ({
          ancho: document.documentElement.clientWidth,
          scroll: document.documentElement.scrollWidth,
          fuera: [...document.querySelectorAll("button, a, input, select, canvas")].filter((el) => {
            if (!el.offsetParent && el.type !== "radio" && el.type !== "checkbox") return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.left < -1 || r.right > document.documentElement.clientWidth + 1);
          }).map((el) => el.id || el.name || el.textContent.trim()),
          pequenos: [...document.querySelectorAll("#contenido .boton, #contenido .opcion")].filter((el) => {
            const r = el.getBoundingClientRect();
            return el.offsetParent && r.width > 0 && r.height < 44;
          }).map((el) => el.id || el.textContent.trim()),
        }));
        expect(m.scroll, `${nombre}: desbordamiento horizontal`).toBeLessThanOrEqual(m.ancho);
        expect(m.fuera, `${nombre}: fuera de pantalla`).toEqual([]);
        expect(m.pequenos, `${nombre}: objetivos táctiles pequeños`).toEqual([]);
        await page.screenshot({ path: join(CAPTURAS, `checkin-${ancho}-${nombre}.png`), fullPage: true });
      };
      await revisar("paso1");
      await continuar(page);
      await revisar("errores");
      await fichaAdulto(page);
      await revisar("firma");
      await page.click("#atras");
      await revisar("revision");
    });
  }

  test("se puede completar el paso 1 solo con teclado y el foco es visible", async ({ page }) => {
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await page.locator("#c-nombre").focus();
    await page.keyboard.type("Ana");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Ficticia");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.type("5");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowDown"); // mes
    await page.keyboard.press("Tab");
    await page.keyboard.type("1990");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Espa");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator("#c-nacionalidad")).toHaveValue("España");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space"); // sexo: Hombre
    const contorno = await page.evaluate(() => getComputedStyle(document.activeElement.closest(".opcion")).outlineStyle);
    expect(contorno).not.toBe("none");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowDown"); // tipo de documento → NIE (el foco entra en el grupo)
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp"); // vuelve a la primera opción tras recorrer el grupo
    await page.check("input[name=tipoDocumento][value=PAS]");
    await page.locator("#c-numeroDocumento").focus();
    await page.keyboard.type("AB123");
    await page.keyboard.press("Enter");
    await expect(page.locator("#paso-titulo")).toContainText("Paso 2 de 4");
    expect(await page.evaluate(() => document.activeElement.id)).toBe("paso-titulo");
  });

  test("zoom del 200 % (equivalente a 640 px CSS) sin desbordamiento", async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 450 });
    await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await fichaAdulto(page);
    const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(m[0]).toBeLessThanOrEqual(m[1]);
    await expect(page.locator("#enviar")).toBeVisible();
  });
});

test.describe("Demostración", () => {
  // Solo para que la prueba pueda leer el PDF del enlace blob: (la CSP de la
  // página no permite fetch de blob:). El resto de pruebas se ejecuta con la CSP.
  test.use({ bypassCSP: true });
  test("vista previa: PDF y JSON sintéticos sin Nextcloud ni mensaje de recepción", async ({ page }) => {
    const nextcloud = new NextcloudSimulado();
    const { registro } = await prepararPagina(page, { nextcloud });
    await page.goto("http://localhost:8001/checkin/#demo");
    await expect(page.locator("#banner-demo")).toContainText("Prueba con datos ficticios. No se enviará ninguna ficha.");
    await page.click("#rellenar-demo");
    await continuar(page, 2);
    await continuar(page, 3);
    await continuar(page, 4);
    await expect(page.locator("#enviar")).toHaveText("Generar PDF y JSON de prueba");
    await firmar(page);
    await page.click("#enviar");
    await expect(page.locator("#demo-resultado")).toBeVisible();
    await expect(page.locator("#recibido")).toBeHidden();
    await expect(page.getByText("Hemos recibido")).toBeHidden();
    const objeto = JSON.parse(await page.locator("#demo-json-texto").textContent());
    expect(validarEsquema(objeto), JSON.stringify(validarEsquema.errors)).toBe(true);
    const pdf = Buffer.from(await page.evaluate(async () => {
      const r = await fetch(document.getElementById("demo-pdf").href);
      return Array.from(new Uint8Array(await r.arrayBuffer()));
    }));
    expect(await sha256(pdf)).toBe(objeto.pdf.sha256);
    expect(pdf.toString("latin1")).toContain("%PDF-");
    expect(nextcloud.peticiones).toHaveLength(0);
    expect(registro.claves).toBe(0);
    mkdirSync(CAPTURAS, { recursive: true });
    await page.screenshot({ path: join(CAPTURAS, "checkin-demo-resultado.png"), fullPage: true });
    // «Empezar otra prueba» borra los archivos temporales
    await page.click("#otra-prueba");
    await expect(page.locator("#c-nombre")).toHaveValue("");
    expect(await page.locator("#demo-pdf").getAttribute("href")).toBeNull();
  });
});

test.describe("Regresión de la web", () => {
  test("portada, imágenes y metadatos intactos; el registro no se enlaza", async ({ page }) => {
    const { registro } = await prepararPagina(page);
    const r = await page.goto("/");
    expect(r.status()).toBe(200);
    await expect(page).toHaveTitle(/Casa rural/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute("href", "https://eljardindelbotanico.es/");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /imagenes\/og-casa-rural-piscina-jardin-donana\.jpg$/);
    expect(await page.locator('script[type="application/ld+json"]').count()).toBeGreaterThan(0);
    expect(await page.locator('a[href*="checkin"]').count()).toBe(0);
    const imagenes = await page.evaluate(async () => {
      const imgs = [...document.images].filter((i) => i.loading !== "lazy").slice(0, 6);
      await Promise.race([
        Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))),
        new Promise((r) => setTimeout(r, 5000)),
      ]);
      return imgs.map((i) => ({ src: i.currentSrc || i.src, ok: i.naturalWidth > 0 }));
    });
    expect(imagenes.filter((i) => i.src.startsWith("http://localhost") && !i.ok)).toEqual([]);
    expect(registro.errores).toEqual([]);
  });

  test("sitemap, robots, CNAME, portada e imágenes sin cambios respecto a main", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).not.toContain("checkin");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Sitemap: https://eljardindelbotanico.es/sitemap.xml");
    let base = "main";
    try { execFileSync("git", ["rev-parse", "--verify", "origin/main"], { cwd: RAIZ, stdio: "ignore" }); base = "origin/main"; } catch { /* sin remoto */ }
    const cambios = execFileSync("git", ["diff", "--name-only", base, "--", "index.html", "imagenes", "CNAME", "robots.txt", "sitemap.xml"], { cwd: RAIZ }).toString().trim();
    expect(cambios).toBe("");
  });
});
