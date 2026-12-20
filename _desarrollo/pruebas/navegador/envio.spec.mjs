import { test, expect } from "@playwright/test";
import {
  NextcloudSimulado, VECTOR_FRAGMENTO, VECTOR_TOKEN, abrir, datosInvitacion, fichaAdulto, firmar, firmarInvitacion,
  nuevaClave, parejaValida, prepararPagina,
} from "./utilidades.mjs";

async function hastaFirma(page, nextcloud, fragmento = VECTOR_FRAGMENTO, opciones = {}) {
  const ctx = await prepararPagina(page, { nextcloud, ...opciones });
  await abrir(page, fragmento);
  await fichaAdulto(page);
  await firmar(page);
  return ctx;
}

test("envío correcto con el vector del gestor: PDF y luego JSON, contrato y hash", async ({ page }) => {
  const nextcloud = new NextcloudSimulado();
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  const [pareja] = await parejaValida(nextcloud, VECTOR_TOKEN);
  // Firma de prueba a unos 251 ppp en el ancho impreso de 91 mm.
  expect(pareja.pdf.toString("latin1")).toMatch(/\/Width 900\s+\/Height 360/);
  expect(pareja.objeto).toMatchObject({
    schemaVersion: 1, reservationId: "2c1f0042883e92149a678eb828e4a33c", invitationVersion: 1,
    entrada: "2035-05-12", salida: "2035-05-14", signatureStatus: "signed", issues: [],
    viajero: { nombre: "Prueba", apellido1: "Ensayo", apellido2: "", fechaNacimiento: "1980-03-15", nacionalidad: "PRT", sexo: "", tipoDocumento: "PAS", numeroDocumento: "DEMO1", soporteDocumento: "", pais: "PRT", direccion: "Calle Ficticia 1", municipio: "Ficción", codigoPostal: "0123-555", contacto: "a@example.test", parentesco: "", acompanante: "" },
  });
  expect(Object.keys(pareja.objeto.viajero)).toHaveLength(16);
  expect(pareja.objeto.createdAt).toMatch(/^2026-12-13T12:00:00\.000\+01:00$/);
  // El token y la firma de la invitación no están en los archivos
  for (const b of [pareja.pdf, pareja.json]) {
    expect(b.toString("latin1")).not.toContain(VECTOR_TOKEN);
    expect(b.toString("latin1")).not.toContain("iXQUULOo8zRq");
  }
  expect(nextcloud.puts().map((p) => p.nombre)).toEqual([`${pareja.id}.pdf`, `${pareja.id}.json`]);
  // El cuerpo enviado es exactamente el archivo
  expect(nextcloud.puts()[0].cuerpo.equals(pareja.pdf)).toBe(true);
});

test("doble clic en «Enviar ficha»: una sola subida de cada archivo", async ({ page }) => {
  let soltar;
  const espera = new Promise((r) => { soltar = r; });
  const nextcloud = new NextcloudSimulado((p) => (p.nombre.endsWith(".pdf") ? { esperar: espera } : null));
  await hastaFirma(page, nextcloud);
  await page.locator("#enviar").dblclick();
  await page.locator("#enviar").click({ force: true, timeout: 1000 }).catch(() => {});
  await page.waitForTimeout(300);
  soltar();
  await expect(page.locator("#recibido")).toBeVisible();
  expect(nextcloud.puts()).toHaveLength(2);
});

test("interrupción entre archivos: reintenta solo el JSON con el mismo ID", async ({ page }) => {
  let cortes = 0;
  const nextcloud = new NextcloudSimulado((p) => (p.nombre.endsWith(".json") && cortes++ === 0 ? { cortar: true } : null));
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#estado-envio")).toContainText("No hemos podido confirmar el envío");
  await expect(page.locator("#recibido")).toBeHidden();
  await expect(page.locator("#reintentar")).toBeVisible();
  await page.click("#reintentar");
  await expect(page.locator("#recibido")).toBeVisible();
  const puts = nextcloud.puts();
  expect(puts.map((p) => p.nombre.split(".")[1])).toEqual(["pdf", "json", "json"]);
  expect(new Set(puts.map((p) => p.nombre.split(".")[0])).size).toBe(1);
  expect(puts[1].cuerpo.equals(puts[2].cuerpo)).toBe(true);
  await parejaValida(nextcloud, VECTOR_TOKEN);
});

test("respuesta perdida tras guardar el JSON: 412 al reintentar no es éxito, queda pendiente de revisión", async ({ page }) => {
  const nextcloud = new NextcloudSimulado((p, nc) => (p.nombre.endsWith(".json") && nc.puts().length === 2 ? { guardarYCortar: true } : null));
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#reintentar")).toBeVisible();
  await page.click("#reintentar");
  await expect(page.locator("#revision-pendiente")).toBeVisible();
  await expect(page.locator("#recibido")).toBeHidden();
  await expect(page.locator("#revision-ref")).toHaveText(/^[0-9a-f]{8}$/);
  expect(nextcloud.puts().map((p) => p.nombre.split(".")[1])).toEqual(["pdf", "json", "json"]);
  // El archivo original no se ha sobrescrito
  await parejaValida(nextcloud, VECTOR_TOKEN);
});

test("un 412 en el primer intento (nombre ocupado) nunca es éxito ni sobrescribe", async ({ page }) => {
  const nextcloud = new NextcloudSimulado((p) => (p.nombre.endsWith(".pdf") ? { estado: 412 } : null));
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#estado-envio")).toContainText("No hemos podido guardar la ficha");
  await expect(page.locator("#reintentar")).toBeHidden();
  await expect(page.locator("#recibido")).toBeHidden();
  expect(nextcloud.puts()).toHaveLength(1);
});

test("permiso revocado (403) y luego restaurado: sin falso éxito, mismo ID al reintentar", async ({ page }) => {
  let revocado = true;
  const nextcloud = new NextcloudSimulado(() => (revocado ? { estado: 403 } : null));
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#estado-envio")).toHaveText("Este enlace ya no admite fichas. Solicita uno nuevo al alojamiento.");
  await expect(page.locator("#recibido")).toBeHidden();
  revocado = false;
  await page.click("#reintentar");
  await expect(page.locator("#recibido")).toBeVisible();
  const ids = new Set(nextcloud.puts().map((p) => p.nombre.split(".")[0]));
  expect(ids.size).toBe(1);
});

for (const estado of [200, 201, 204]) {
  test(`${estado} con HTML de inicio de sesión: estado incierto, nunca recepción`, async ({ page }) => {
    const nextcloud = new NextcloudSimulado(() => ({ estado, html: true }));
    await hastaFirma(page, nextcloud);
    await page.click("#enviar");
    await expect(page.locator("#estado-envio")).toContainText("No hemos podido confirmar el envío");
    await expect(page.locator("#recibido")).toBeHidden();
    expect(nextcloud.puts()).toHaveLength(1); // no se sube el JSON tras un PDF dudoso
  });
}

test("sin espacio (507)", async ({ page }) => {
  const nextcloud = new NextcloudSimulado(() => ({ estado: 507 }));
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#estado-envio")).toContainText("no puede recibir fichas ahora mismo");
  await expect(page.locator("#recibido")).toBeHidden();
});

test("cancelar el envío en curso y reintentar sin duplicar", async ({ page }) => {
  let soltar;
  let primera = true;
  const nextcloud = new NextcloudSimulado(async (p) => {
    if (p.nombre.endsWith(".pdf") && primera) {
      primera = false;
      await new Promise((r) => { soltar = r; });
      return { cortar: true };
    }
    return null;
  });
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#cancelar-envio")).toBeVisible();
  await page.click("#cancelar-envio");
  await expect(page.locator("#estado-envio")).toContainText("Has cancelado el envío");
  soltar?.();
  await page.click("#reintentar");
  await expect(page.locator("#recibido")).toBeVisible();
  expect(new Set(nextcloud.puts().map((p) => p.nombre.split(".")[0])).size).toBe(1);
});

test("la invitación caduca antes de enviar: no hay petición", async ({ page }) => {
  const clave = await nuevaClave();
  const datos = datosInvitacion({ expiresAt: "2026-12-13T12:30:00+01:00" });
  const nextcloud = new NextcloudSimulado();
  await hastaFirma(page, nextcloud, await firmarInvitacion(clave, datos), { jwk: clave.jwk });
  await page.clock.setFixedTime(new Date("2026-12-13T12:31:00+01:00"));
  await page.click("#enviar");
  await expect(page.locator("#invalido-texto")).toContainText("ha caducado");
  expect(nextcloud.puts()).toHaveLength(0);
});

test("dos reservas en paralelo y dos personas con el mismo enlace no se mezclan", async ({ browser }) => {
  const clave = await nuevaClave();
  const a = datosInvitacion();
  const b = datosInvitacion({ entrada: "2035-08-01", salida: "2035-08-04", expiresAt: "2035-08-05T00:00:00+02:00" });
  const nextcloud = new NextcloudSimulado();
  const contexto = await browser.newContext({ timezoneId: "Europe/Madrid" });
  const [p1, p2, p3] = await Promise.all([contexto.newPage(), contexto.newPage(), contexto.newPage()]);
  const fa = await firmarInvitacion(clave, a);
  const fb = await firmarInvitacion(clave, b);
  for (const [p, f] of [[p1, fa], [p2, fa], [p3, fb]]) {
    await prepararPagina(p, { jwk: clave.jwk, nextcloud });
    await abrir(p, f);
  }
  await fichaAdulto(p1, { identidad: { nombre: "Uno" } });
  await fichaAdulto(p2, { identidad: { nombre: "Dos" } });
  await fichaAdulto(p3, { identidad: { nombre: "Tres" } });
  for (const p of [p1, p2, p3]) await firmar(p);
  await Promise.all([p1.click("#enviar"), p2.click("#enviar"), p3.click("#enviar")]);
  for (const p of [p1, p2, p3]) await expect(p.locator("#recibido")).toBeVisible();
  const ra = await parejaValida(nextcloud, a.uploadToken);
  const rb = await parejaValida(nextcloud, b.uploadToken);
  expect(ra.map((x) => x.objeto.viajero.nombre).sort()).toEqual(["Dos", "Uno"]);
  expect(rb.map((x) => x.objeto.viajero.nombre)).toEqual(["Tres"]);
  for (const x of ra) expect(x.objeto.reservationId).toBe(a.reservationId);
  for (const x of rb) expect(x.objeto).toMatchObject({ reservationId: b.reservationId, entrada: "2035-08-01", salida: "2035-08-04" });
  await contexto.close();
});

test("archivos incompletos o modificados se detectan con el hash del JSON", async ({ page }) => {
  const nextcloud = new NextcloudSimulado();
  await hastaFirma(page, nextcloud);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  const [pareja] = await parejaValida(nextcloud, VECTOR_TOKEN);
  const modificado = Buffer.from(pareja.pdf);
  modificado[modificado.length - 20] ^= 1;
  const hash = Buffer.from(await crypto.subtle.digest("SHA-256", modificado)).toString("hex");
  expect(hash).not.toBe(pareja.objeto.pdf.sha256);
});

// ---------------------------------------------------------------- regresión Nextcloud + Apache:
// un PUT correcto devuelve 201 con «Content-Type: text/html; charset=UTF-8» y cuerpo vacío.
test.describe("Nextcloud con Apache: 201 text/html sin cuerpo", () => {
  test("PDF y JSON con 201 HTML vacío: recepción confirmada, misma pareja y hash", async ({ page }) => {
    const nextcloud = new NextcloudSimulado(() => ({ htmlVacio: true }));
    const { registro } = await hastaFirma(page, nextcloud);
    await page.click("#enviar");
    await expect(page.locator("#recibido")).toBeVisible();
    await expect(page.locator("#recibido-titulo")).toHaveText("Hemos recibido la ficha de una persona");
    const puts = nextcloud.puts();
    expect(puts).toHaveLength(2);
    const [pareja] = await parejaValida(nextcloud, VECTOR_TOKEN);
    expect(puts.map((p) => p.nombre)).toEqual([`${pareja.id}.pdf`, `${pareja.id}.json`]);
    expect(registro.consola).toEqual([]);
    expect(registro.errores).toEqual([]);
  });

  test("PDF con 201 HTML vacío y JSON con 201 convencional", async ({ page }) => {
    const nextcloud = new NextcloudSimulado((p) => (p.nombre.endsWith(".pdf") ? { htmlVacio: true } : null));
    await hastaFirma(page, nextcloud);
    await page.click("#enviar");
    await expect(page.locator("#recibido")).toBeVisible();
    expect(nextcloud.puts()).toHaveLength(2);
    await parejaValida(nextcloud, VECTOR_TOKEN);
  });

  test("201 con XHTML real: incierto y el JSON no se sube", async ({ page }) => {
    const nextcloud = new NextcloudSimulado(() => ({ estado: 201, xhtml: true }));
    await hastaFirma(page, nextcloud);
    await page.click("#enviar");
    await expect(page.locator("#estado-envio")).toContainText("No hemos podido confirmar el envío");
    await expect(page.locator("#recibido")).toBeHidden();
    expect(nextcloud.puts()).toHaveLength(1);
  });

  test("PDF confirmado con HTML vacío, JSON cortado: el reintento solo sube el JSON", async ({ page }) => {
    let cortes = 0;
    const nextcloud = new NextcloudSimulado((p) => (p.nombre.endsWith(".json") && cortes++ === 0 ? { cortar: true } : { htmlVacio: true }));
    await hastaFirma(page, nextcloud);
    await page.click("#enviar");
    await expect(page.locator("#reintentar")).toBeVisible();
    await page.click("#reintentar");
    await expect(page.locator("#recibido")).toBeVisible();
    const puts = nextcloud.puts();
    expect(puts.map((p) => p.nombre.split(".")[1])).toEqual(["pdf", "json", "json"]);
    expect(new Set(puts.map((p) => p.nombre.split(".")[0])).size).toBe(1);
    expect(puts[1].cuerpo.equals(puts[2].cuerpo)).toBe(true);
    await parejaValida(nextcloud, VECTOR_TOKEN);
  });
});
