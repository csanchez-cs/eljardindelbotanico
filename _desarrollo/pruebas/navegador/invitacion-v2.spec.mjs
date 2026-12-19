import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RELOJ_V2, VECTOR_V2, compacto } from "../invitaciones.mjs";
import {
  RAIZ, NextcloudSimulado, abrir, datosInvitacion, fichaAdulto, firmar, firmarInvitacion,
  nuevaClave, parejaValida, pixelesFirma, prepararPagina, simularProduccion,
} from "./utilidades.mjs";

const { datos, fragmento, jwk } = VECTOR_V2;
const identidad = datos.privacidad;
const original = fragmento.slice(1);
const produccion = "https://eljardindelbotanico.es";
const siguiente = {
  responsable: "Titular alternativo", contacto: "otra@example.invalid", alojamiento: "Casa simulada",
  registro_turistico: "OTRA-02", regimen: "no_profesional",
};

function preparar(page, opciones = {}) {
  return prepararPagina(page, { reloj: RELOJ_V2, jwk, ...opciones });
}

function emitir(clave, privacidad = identidad, extra = {}) {
  return firmarInvitacion(clave, datosInvitacion({ v: 2, privacidad, ...extra }));
}

async function cambiar(page, enlace) {
  await page.evaluate((f) => { location.hash = f; }, enlace);
}

async function sinRestos(page, verificando = false) {
  for (const id of ["privacidad", "tratamiento", "privacidad-version", "reserva-fechas", "revision", "firma-nombre", "estado-envio"]) {
    await expect(page.locator("#" + id)).toBeEmpty();
  }
  await expect(page.locator("#registro")).toBeHidden();
  await expect(page.locator("#c-nombre")).toHaveValue("");
  await expect(page.locator("#c-contacto")).toHaveValue("");
  expect(await pixelesFirma(page)).toBe(0);
  expect(await page.evaluate(() => history.state === null)).toBe(true);
  if (!verificando) await expect.poll(() => !new URL(page.url()).hash).toBe(true);
}

// En memoria, solo se cambia el contenido de la plantilla, nunca el verificador.
async function simularTextos(page, cambios = {}) {
  const aviso = {
    version: "ensayo-aviso-17", finalidad: "Finalidad simulada", baseJuridica: "Base simulada",
    destinatarios: "Destino simulado", conservacion: "Conservación simulada", derechos: "Derechos simulados",
    ...cambios,
  };
  const fuente = readFileSync(join(RAIZ, "checkin/js/privacidad.js"), "utf8");
  const body = fuente.replace(/export const AVISO = Object\.freeze\(\{[\s\S]*?\}\);/,
    "export const AVISO = Object.freeze(" + JSON.stringify(aviso) + ");");
  await page.route("**/checkin/js/privacidad.js", (route) => route.fulfill({ contentType: "text/javascript", body }));
  return aviso;
}

test("vector v2 en móvil y teclado, misma versión visible, en PDF y en la ficha v1", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const { registro, nextcloud } = await preparar(page);
  const plantilla = await simularTextos(page);
  await abrir(page, original);
  const aviso = page.getByRole("region", { name: "Protección de datos" });
  await expect(aviso).toBeVisible();
  await expect(aviso.locator("#privacidad")).toBeHidden();
  await expect(aviso.locator("#tratamiento")).toBeHidden();
  const resumen = aviso.locator("summary");
  await page.locator("#continuar").focus();
  await page.keyboard.press("Tab");
  await expect(resumen).toBeFocused();
  await page.keyboard.press("Enter");
  for (const k of ["responsable", "contacto", "alojamiento", "registro_turistico"]) {
    expect((await aviso.innerText()).includes(identidad[k])).toBe(true);
  }
  await expect(aviso.locator("a, input")).toHaveCount(0);
  await expect(aviso.locator("#tratamiento")).toContainText(plantilla.conservacion);
  await expect(aviso.locator("#privacidad-version")).toHaveText(plantilla.version);

  const previo = await aviso.innerText();
  expect(await page.evaluate(() => !!location.hash && history.state === null &&
    document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await fichaAdulto(page);
  await page.click("#atras");
  await expect(page.locator('#navegacion + #aviso')).toBeVisible();
  expect(await aviso.innerText() === previo).toBe(true);
  await page.click("#continuar");
  await firmar(page);
  expect(nextcloud.puts().length).toBe(0);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  expect(nextcloud.puts().length).toBe(2);
  const [par] = await parejaValida(nextcloud, datos.uploadToken);
  expect(par.objeto.schemaVersion).toBe(1);
  expect(par.objeto.invitationVersion).toBe(3);
  expect(par.objeto.privacyVersion).toBe(plantilla.version);
  const texto = execFileSync("pdftotext", ["-layout", "-", "-"], { input: par.pdf, encoding: "utf8" }).replace(/\s+/gu, " ");
  expect(texto.includes("Aviso de privacidad: versión " + par.objeto.privacyVersion + ".")).toBe(true);
  for (const valor of [...Object.values(identidad), datos.uploadToken, original]) {
    expect(texto.includes(valor) || par.json.includes(valor) || par.pdf.includes(valor)).toBe(false);
  }
  for (const p of nextcloud.puts()) {
    expect(p.cabeceras.referer).toBeUndefined();
    expect(Object.values(identidad).some((v) => decodeURIComponent(p.url + JSON.stringify(p.cabeceras)).includes(v))).toBe(false);
  }
  expect(registro.locales.every((r) => !r.cuerpo && r.metodo === "GET" && !/[?#]/.test(r.url))).toBe(true);
  expect(registro.externos.length + registro.errores.length + registro.consola.length).toBe(0);
  expect(await page.evaluate(async () => !localStorage.length && !sessionStorage.length && !document.cookie &&
    !(await caches.keys()).length && (!indexedDB.databases || !(await indexedDB.databases()).length))).toBe(true);
});

test("dos estancias en la misma página, enlace inválido, v1 y demo sin herencia", async ({ page }) => {
  const clave = await nuevaClave();
  const { nextcloud } = await preparar(page, { jwk: clave.jwk });
  await abrir(page, await emitir(clave));
  await page.fill("#c-nombre", "Primera");
  await page.click("#aviso summary");
  await cambiar(page, await emitir(clave, siguiente));
  await expect(page.locator("#privacidad")).toContainText(siguiente.responsable);
  await expect(page.locator("#c-nombre")).toHaveValue("");
  await expect(page.locator("#detalle-privacidad")).not.toHaveAttribute("open", "");
  expect((await page.content()).includes(identidad.contacto)).toBe(false);
  await fichaAdulto(page);
  await firmar(page);
  await cambiar(page, "enlace-invalido");
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await sinRestos(page);
  await cambiar(page, await firmarInvitacion(clave, datosInvitacion()));
  await expect(page.locator("#registro")).toBeVisible();
  expect((await page.content()).includes(siguiente.responsable)).toBe(false);
  await cambiar(page, "demo");
  await expect(page.locator("#banner-demo")).toBeVisible();
  expect((await page.content()).includes(siguiente.contacto)).toBe(false);
  expect(nextcloud.puts().length).toBe(0);
});

test("rechazo de HTML firmado y de un correo alterado sin firmar, entidades solo como texto", async ({ page }) => {
  const clave = await nuevaClave();
  const { nextcloud } = await preparar(page, { jwk: clave.jwk });
  const literal = "&lt;img src=x&gt; " + "X".repeat(120);
  await page.setViewportSize({ width: 320, height: 720 });
  const d = datosInvitacion({ v: 2, privacidad: { ...identidad, responsable: literal } });
  const f = await firmarInvitacion(clave, d);
  await abrir(page, f);
  await page.click("#aviso summary");
  await expect(page.locator("#privacidad")).toContainText(literal);
  await expect(page.locator("#aviso img, #aviso a")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  d.privacidad.contacto = siguiente.contacto;
  await cambiar(page, "v2." + Buffer.from(compacto(d)).toString("base64url") + "." + f.split(".")[2]);
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await sinRestos(page);
  await cambiar(page, await emitir(clave, { ...identidad, responsable: '<img src=x onerror="alert(1)">' }));
  await expect(page.locator("#enlace-invalido")).toBeVisible();
  await sinRestos(page);
  expect(nextcloud.puts().length).toBe(0);
});

test("una JWK retrasada no muestra identidad antes de verificar ni sustituye la segunda reserva", async ({ page }) => {
  const clave = await nuevaClave();
  const retenida = Promise.withResolvers();
  let primera = true;
  const { nextcloud } = await preparar(page, {
    jwk: clave.jwk, retrasoClave: async () => { if (primera) { primera = false; await retenida.promise; } },
  });
  await abrir(page, await emitir(clave));
  await expect(page.locator("#comprobando")).toBeVisible();
  await sinRestos(page, true);
  await cambiar(page, await emitir(clave, siguiente));
  await expect(page.locator("#privacidad")).toContainText(siguiente.responsable);
  await page.fill("#c-nombre", "Segunda");
  const anterior = page.waitForResponse("**/publica.jwk.json");
  retenida.resolve();
  await (await anterior).finished();
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#privacidad")).toContainText(siguiente.responsable);
  await expect(page.locator("#c-nombre")).toHaveValue("Segunda");
  expect(nextcloud.puts().length).toBe(0);
});

test("una invitación que caduca esperando la JWK nunca abre la ficha", async ({ page }) => {
  const espera = Promise.withResolvers();
  const { nextcloud } = await preparar(page, { retrasoClave: () => espera.promise });
  await abrir(page, original);
  await expect(page.locator("#comprobando")).toBeVisible();
  await page.clock.setFixedTime(new Date(datos.expiresAt));
  espera.resolve();
  await expect(page.locator("#invalido-texto")).toContainText("caducado");
  await sinRestos(page);
  expect(nextcloud.puts().length).toBe(0);
});

test("un PDF preparado tarde nunca se asigna a otra sesión", async ({ page }) => {
  const clave = await nuevaClave();
  const { nextcloud } = await preparar(page, { jwk: clave.jwk });
  const espera = Promise.withResolvers();
  await page.route("**/DejaVuSans-latin.ttf", async (route) => {
    await espera.promise;
    await route.continue();
  });
  await abrir(page, await emitir(clave));
  await fichaAdulto(page);
  await firmar(page);
  const fuente = page.waitForRequest("**/DejaVuSans-latin.ttf");
  await page.click("#enviar");
  await fuente;
  const b = datosInvitacion({ v: 2, privacidad: siguiente });
  await cambiar(page, await firmarInvitacion(clave, b));
  await expect(page.locator("#privacidad")).toContainText(siguiente.responsable);
  espera.resolve();
  await fichaAdulto(page, { identidad: { nombre: "Segunda" } });
  await firmar(page);
  expect(nextcloud.puts().length).toBe(0);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  const [par] = await parejaValida(nextcloud, b.uploadToken);
  expect(par.objeto.reservationId === b.reservationId && par.objeto.viajero.nombre === "Segunda").toBe(true);
  expect(nextcloud.puts().length).toBe(2);
});

test("la caducidad borra el aviso y los campos sin esperar al envío", async ({ page }) => {
  await page.clock.install({ time: RELOJ_V2 });
  await page.clock.pauseAt(new Date("2027-01-07T12:00:10Z"));
  const { nextcloud } = await preparar(page, { reloj: null });
  await abrir(page, original);
  await page.fill("#c-nombre", "Temporal");
  await page.clock.fastForward(Date.parse(datos.expiresAt) - Date.parse("2027-01-07T12:00:10Z"));
  await expect(page.locator("#invalido-texto")).toContainText("caducado");
  await sinRestos(page);
  expect(nextcloud.puts().length).toBe(0);
});

for (const causa of ["caducidad", "cambio de reserva"]) {
  test("respuesta tardía del PUT de PDF al producirse " + causa, async ({ page }) => {
    const espera = Promise.withResolvers();
    const nextcloud = new NextcloudSimulado(() => ({ esperar: espera.promise }));
    const clave = await nuevaClave();
    await preparar(page, { jwk: clave.jwk, nextcloud });
    await abrir(page, await emitir(clave, identidad, { expiresAt: datos.expiresAt }));
    await fichaAdulto(page);
    await firmar(page);
    await page.click("#enviar");
    await expect.poll(() => nextcloud.puts().length).toBe(1);
    if (causa === "caducidad") {
      await page.clock.setFixedTime(new Date(datos.expiresAt));
    } else {
      await cambiar(page, await emitir(clave, siguiente));
      await expect(page.locator("#privacidad")).toContainText(siguiente.responsable);
    }
    espera.resolve();
    await page.waitForLoadState("networkidle");
    if (causa === "caducidad") {
      await expect(page.locator("#invalido-texto")).toContainText("caducado");
      await sinRestos(page);
    } else {
      await expect(page.locator("#privacidad")).toContainText(siguiente.responsable);
      await expect(page.locator("#c-nombre")).toHaveValue("");
    }
    await expect(page.locator("#recibido")).toBeHidden();
    expect(nextcloud.puts().length).toBe(1);
  });
}

for (const bloqueo of ["subida desactivada", "conservación pendiente", "aviso incompleto", "v1 sin identidad"]) {
  test("producción simulada bloqueada por " + bloqueo, async ({ page }) => {
    const clave = await nuevaClave();
    const { nextcloud } = await preparar(page, { jwk: (env) => env === "produccion" ? clave.jwk : null });
    await simularProduccion(page);
    const body = readFileSync(join(RAIZ, "checkin/js/config.js"), "utf8")
      .replace(/subidaReal: (true|false),/, "subidaReal: " + (bloqueo !== "subida desactivada") + ",");
    await page.route("**/checkin/js/config.js", (route) => route.fulfill({ contentType: "text/javascript", body }));
    await simularTextos(page, bloqueo === "conservación pendiente" ? { conservacion: null } :
      bloqueo === "aviso incompleto" ? { derechos: " " } : {});
    const f = bloqueo === "v1 sin identidad"
      ? await firmarInvitacion(clave, datosInvitacion({ env: "produccion" }))
      : await emitir(clave, identidad, { env: "produccion" });
    await abrir(page, f, produccion);
    await expect(page.locator("#no-disponible")).toContainText("Solicita una invitación nueva");
    await sinRestos(page);
    expect(nextcloud.puts().length).toBe(0);
  });
}

test("copiar y recargar la invitación v2 abre una ficha vacía y el aviso cerrado", async ({ page, context }) => {
  const clave = await nuevaClave();
  const enlace = await emitir(clave, identidad, { env: "produccion" });
  async function prepararTab(tab) {
    await preparar(tab, { jwk: clave.jwk });
    await simularProduccion(tab);
    await simularTextos(tab);
  }
  await prepararTab(page);
  await abrir(page, enlace, produccion);
  await page.fill("#c-nombre", "Temporal");
  await page.click("#aviso summary");
  const url = page.url();
  expect(new URL(url).hash.slice(1) === enlace).toBe(true);
  const otra = await context.newPage();
  await prepararTab(otra);
  await otra.goto(url);
  await page.reload();
  for (const tab of [page, otra]) {
    await expect(tab.locator("#registro")).toBeVisible();
    await expect(tab.locator("#c-nombre")).toHaveValue("");
    await expect(tab.locator("#privacidad")).toBeHidden();
    await expect(tab.locator("#tratamiento")).toBeHidden();
    expect(tab.url() === url).toBe(true);
  }
});
