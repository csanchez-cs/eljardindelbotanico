import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { b64url, canonico, datosV2, firmarInvitacion, nuevaClave, relojV2, vector } from "../invitaciones.mjs";
import {
  NextcloudSimulado, RAIZ, abrir, continuar, datosInvitacion, fichaAdulto, firmar, parejaValida,
  prepararPagina, simularProduccion,
} from "./utilidades.mjs";

const identidad = vector.datos.privacidad;
const visibles = (p) => [p.responsable, p.contacto, p.alojamiento, p.registro_turistico];
const otra = {
  responsable: "Equipo B", contacto: "b@example.invalid", alojamiento: "Posada B",
  registro_turistico: "ENSAYO-B", regimen: "no_profesional",
};
const segunda = () => datosV2({ reservationId: "b".repeat(32), uploadToken: "PruebaSegunda", privacidad: otra });
const cambiar = (page, f) => page.evaluate((x) => { location.hash = x; }, f);
const preparar = (page, opciones) => prepararPagina(page, { reloj: relojV2, jwk: vector.jwk, ...opciones });

async function comprobarAviso(page, p) {
  await expect(page.getByRole("region", { name: "Información sobre protección de datos" })).toBeVisible();
  const campos = page.locator("#privacidad dd");
  await expect.poll(async () => JSON.stringify(await campos.allTextContents()) === JSON.stringify(visibles(p))).toBe(true);
  await expect(page.locator("#aviso-privacidad a, #aviso-privacidad input")).toHaveCount(0);
  expect(await page.evaluate(() => !location.hash && history.state === null)).toBe(true);
}

async function sinRestos(page, ...valores) {
  const html = await page.content();
  expect(valores.some((v) => html.includes(v))).toBe(false);
  await expect(page.locator("#c-nombre")).toHaveValue("");
  await expect(page.locator("#revision")).toBeEmpty();
  await expect(page.locator("#firma-nombre")).toBeEmpty();
  expect(await page.evaluate(async () => {
    const bases = indexedDB.databases ? await indexedDB.databases() : [];
    return !localStorage.length && !sessionStorage.length && !document.cookie && !bases.length && !(await caches.keys()).length;
  })).toBe(true);
}

// Solo varían los textos de la plantilla y, en casos de bloqueo, el interruptor
// de la copia local. Se ejecutan el verificador y las reglas de la aplicación.
async function simularPlantilla(page, cambios = {}) {
  const plantilla = {
    version: "ensayo-texto-7", finalidad: "Finalidad simulada", baseJuridica: "Base simulada",
    destinatarios: "Destino simulado", conservacion: "Conservación simulada", derechos: "Derechos simulados", ...cambios,
  };
  const fuente = readFileSync(join(RAIZ, "checkin/js/privacidad.js"), "utf8");
  const body = fuente.replace(/export const AVISO = Object.freeze\(\{[\s\S]*?\}\);/,
    "export const AVISO = Object.freeze(" + JSON.stringify(plantilla) + ");");
  await page.route("**/checkin/js/privacidad.js", (r) => r.fulfill({ contentType: "text/javascript", body }));
}

test("vector v2 en móvil: aviso previo, teclado, revisión y pareja v1 sin identidad ni secretos", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  const { registro, nextcloud } = await preparar(page);
  await simularPlantilla(page);
  await abrir(page, vector.fragmento.slice(1));
  await comprobarAviso(page, identidad);
  const aviso = page.locator("#aviso-privacidad");
  expect(await aviso.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector("#c-nombre")) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  const version = await page.locator("#privacidad-version").textContent();
  expect(version).toBe("ensayo-texto-7");
  await page.locator(".volver").focus();
  await page.keyboard.press("Tab");
  await expect(aviso.locator("summary")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#privacidad-textos")).toContainText("Conservación simulada");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.locator("#c-nombre")).toBeFocused();
  expect(nextcloud.peticiones.length).toBe(0);
  await fichaAdulto(page);
  await page.click("#atras");
  await comprobarAviso(page, identidad);
  await aviso.locator("summary").click();
  await expect(page.locator("#privacidad-textos")).toBeVisible();
  await expect(page.locator("#privacidad-version")).toHaveText(version);
  await continuar(page, 4);
  await firmar(page);
  expect(nextcloud.peticiones.length).toBe(0);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  expect(nextcloud.puts().length).toBe(2);
  const [pareja] = await parejaValida(nextcloud, vector.datos.uploadToken);
  expect(pareja.objeto.schemaVersion).toBe(1);
  expect(pareja.objeto.invitationVersion).toBe(3);
  expect(pareja.objeto.privacyVersion).toBe(version);
  const texto = execFileSync("pdftotext", ["-layout", "-", "-"], { input: pareja.pdf, encoding: "utf8" }).replace(/\s+/g, " ");
  expect(texto.includes("Aviso de privacidad: versión " + version + ".")).toBe(true);
  const secretos = [vector.datos.uploadToken, vector.fragmento.split(".")[2], ...visibles(identidad), "no_profesional"];
  expect(secretos.some((s) => texto.includes(s) || pareja.json.includes(s) || pareja.pdf.includes(s))).toBe(false);
  for (const p of nextcloud.puts()) {
    expect(p.cabeceras.referer).toBeUndefined();
    expect(visibles(identidad).some((s) => (p.url + JSON.stringify(p.cabeceras)).includes(s))).toBe(false);
  }
  expect(registro.claves).toBe(1);
  expect(registro.externos.length + registro.errores.length + registro.consola.length).toBe(0);
  expect(registro.locales.every((r) => r.metodo === "GET" && !r.cuerpo && !/[?#]/.test(r.url))).toBe(true);
  await sinRestos(page, vector.datos.uploadToken, vector.fragmento, "DEMO1");
  await page.reload();
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await sinRestos(page, ...visibles(identidad));
});

test("dos reservas, un enlace con HTML firmado, v1 y demo quedan aislados", async ({ page }) => {
  const clave = await nuevaClave();
  const { nextcloud, registro } = await preparar(page, { jwk: clave.jwk });
  const primera = datosV2({ privacidad: { ...identidad, responsable: "A &amp; B", contacto: "x".repeat(250) + "@b.c" } });
  await page.setViewportSize({ width: 320, height: 720 });
  await abrir(page, await firmarInvitacion(clave, primera));
  await comprobarAviso(page, primera.privacidad);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.fill("#c-nombre", "Primera");
  await cambiar(page, await firmarInvitacion(clave, segunda()));
  await comprobarAviso(page, otra);
  await sinRestos(page, ...visibles(primera.privacidad), "Primera");
  await page.fill("#c-nombre", "Segunda");
  const ataque = datosV2({ privacidad: { ...identidad, responsable: '<img id="intruso" src="/error">' } });
  await cambiar(page, await firmarInvitacion(clave, ataque));
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await expect(page.locator("#registro")).toBeHidden();
  await expect(page.locator("#privacidad, #privacidad-textos, #reserva-fechas").filter({ hasText: /./ })).toHaveCount(0);
  await sinRestos(page, ...visibles(otra), "Segunda", "intruso");
  expect(registro.locales.every((r) => !r.url.includes("/error"))).toBe(true);
  await cambiar(page, await firmarInvitacion(clave, datosInvitacion()));
  await expect(page.locator("#registro")).toBeVisible();
  await sinRestos(page, ...visibles(otra), ...visibles(identidad));
  await cambiar(page, "demo");
  await expect(page.locator("#banner-demo")).toBeVisible();
  await sinRestos(page, ...visibles(otra), ...visibles(identidad));
  expect(nextcloud.peticiones.length).toBe(0);
  expect(registro.claves).toBe(4);
});

test("un correo alterado con la firma original borra la sesión y nunca se muestra", async ({ page }) => {
  const { registro, nextcloud } = await preparar(page);
  await abrir(page, vector.fragmento.slice(1));
  await comprobarAviso(page, identidad);
  await page.fill("#c-nombre", "Anterior");
  const alterada = structuredClone(vector.datos);
  alterada.privacidad.contacto = otra.contacto;
  await cambiar(page, "v2." + b64url(canonico(alterada)) + "." + vector.fragmento.split(".")[2]);
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await sinRestos(page, ...visibles(identidad), otra.contacto, "Anterior");
  expect(await page.evaluate(() => location.hash === "")).toBe(true);
  expect(registro.claves).toBe(2);
  expect(registro.consola.length + registro.errores.length + nextcloud.peticiones.length).toBe(0);
});

test("la JWK tardía de otra reserva nunca muestra su identidad", async ({ page }) => {
  const clave = await nuevaClave();
  const espera = Promise.withResolvers();
  let primera = true;
  const { registro, nextcloud } = await preparar(page, { jwk: clave.jwk, retrasoClave: async () => {
    if (primera) { primera = false; await espera.promise; }
  } });
  await abrir(page, await firmarInvitacion(clave, datosV2()));
  await expect.poll(() => registro.claves).toBe(1);
  await sinRestos(page, ...visibles(identidad));
  await cambiar(page, await firmarInvitacion(clave, segunda()));
  await comprobarAviso(page, otra);
  const respuesta = page.waitForResponse("**/publica.jwk.json");
  espera.resolve();
  await respuesta;
  await page.waitForLoadState("networkidle");
  await comprobarAviso(page, otra);
  await sinRestos(page, ...visibles(identidad));
  expect(nextcloud.peticiones.length).toBe(0);
});

test("caducidad durante la verificación y con el formulario abierto", async ({ page }) => {
  const espera = Promise.withResolvers();
  const { registro, nextcloud } = await preparar(page, { retrasoClave: () => espera.promise });
  await abrir(page, vector.fragmento.slice(1));
  await expect.poll(() => registro.claves).toBe(1);
  await page.clock.setFixedTime(new Date(vector.datos.expiresAt));
  espera.resolve();
  await expect(page.locator("#invalido-texto")).toContainText("ha caducado");
  await sinRestos(page, ...visibles(identidad));
  await page.clock.install({ time: relojV2 });
  await cambiar(page, vector.fragmento.slice(1));
  await comprobarAviso(page, identidad);
  await page.fill("#c-nombre", "Anterior");
  await page.clock.fastForward(Date.parse(vector.datos.expiresAt) - relojV2.getTime() + 1000);
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await expect(page.locator("#invalido-texto")).toContainText("ha caducado");
  await sinRestos(page, ...visibles(identidad), "Anterior");
  expect(nextcloud.peticiones.length).toBe(0);
});

test("si caduca durante el primer PUT no se sube el JSON ni queda un reintento", async ({ page }) => {
  const nextcloud = new NextcloudSimulado(async () => {
    await page.clock.setFixedTime(new Date(vector.datos.expiresAt));
  });
  await preparar(page, { nextcloud });
  await simularPlantilla(page);
  await abrir(page, vector.fragmento.slice(1));
  await fichaAdulto(page);
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#invalido-texto")).toContainText("ha caducado");
  await expect(page.locator("#reintentar")).toBeHidden();
  await sinRestos(page, ...visibles(identidad), "DEMO1");
  expect(nextcloud.puts().length).toBe(1);
});

for (const fase of ["preparación del PDF", "primer PUT"]) {
  test("cambio de reserva durante " + fase + " descarta respuestas y documentos", async ({ page }) => {
    const clave = await nuevaClave();
    const espera = Promise.withResolvers();
    const inicio = Promise.withResolvers();
    const antes = fase === "preparación del PDF";
    const nextcloud = new NextcloudSimulado((p) => {
      if (!antes && p.token === vector.datos.uploadToken) {
        inicio.resolve();
        return { esperar: espera.promise };
      }
    });
    await preparar(page, { jwk: clave.jwk, nextcloud });
    await simularPlantilla(page);
    if (antes) await page.route("**/DejaVuSans-latin.ttf", async (r) => {
      inicio.resolve();
      await espera.promise;
      await r.continue();
    });
    await abrir(page, await firmarInvitacion(clave, datosV2()));
    await fichaAdulto(page);
    await firmar(page);
    await page.click("#enviar");
    await inicio.promise;
    await cambiar(page, await firmarInvitacion(clave, segunda()));
    await comprobarAviso(page, otra);
    espera.resolve();
    await page.waitForLoadState("networkidle");
    await sinRestos(page, ...visibles(identidad), "DEMO1");
    await expect(page.locator("#recibido")).toBeHidden();
    expect(nextcloud.puts().length).toBe(antes ? 0 : 1);
    await fichaAdulto(page, { identidad: { nombre: "Segunda" } });
    await firmar(page);
    await page.click("#enviar");
    await expect(page.locator("#recibido")).toBeVisible();
    const [pareja] = await parejaValida(nextcloud, segunda().uploadToken);
    expect(pareja.objeto.reservationId === segunda().reservationId && pareja.objeto.viajero.nombre === "Segunda").toBe(true);
    expect(nextcloud.puts().length).toBe(antes ? 2 : 3);
  });
}

for (const bloqueo of ["configuración publicada", "subida desactivada", "conservación pendiente", "aviso incompleto", "versión larga"]) {
  test("producción simulada bloquea v2 por " + bloqueo, async ({ page }) => {
    const clave = await nuevaClave();
    const { registro, nextcloud } = await preparar(page, { jwk: (env) => env === "produccion" ? clave.jwk : null });
    await simularProduccion(page);
    if (bloqueo !== "configuración publicada") {
      const cambios = { "conservación pendiente": { conservacion: null }, "aviso incompleto": { derechos: " " },
        "versión larga": { version: "X".repeat(65) } };
      await simularPlantilla(page, cambios[bloqueo]);
      if (bloqueo !== "subida desactivada") {
        const body = readFileSync(join(RAIZ, "checkin/js/config.js"), "utf8").replace("subidaReal: false,", "subidaReal: true,");
        await page.route("**/checkin/js/config.js", (r) => r.fulfill({ contentType: "text/javascript", body }));
      }
    }
    await abrir(page, await firmarInvitacion(clave, datosV2({ env: "produccion" })), "https://eljardindelbotanico.es");
    await expect(page.locator("#no-disponible")).toBeVisible();
    await expect(page.locator("#registro")).toBeHidden();
    await sinRestos(page, ...visibles(identidad));
    expect(registro.claves).toBe(1);
    expect(registro.externos.length + nextcloud.peticiones.length).toBe(0);
  });
}
