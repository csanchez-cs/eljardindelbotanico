import { test } from "node:test";
import assert from "node:assert/strict";
import { clasificar, crearEnvio, cuerpoVacio, requiereCuerpoVacio, subir, urlSubida } from "../../../checkin/js/envio.js";

const BASE = "https://secloud.duckdns.org";
const TOKEN = "SoloPruebas10000000";
const ID = "0123456789abcdef0123456789abcdef";
const nuevo = () => crearEnvio({ submissionId: ID, pdf: new Uint8Array([37, 80, 68, 70]), json: new TextEncoder().encode("{}") });
const resp = (status, tipo = "") => new Response(status === 204 ? null : "", { status, headers: tipo ? { "content-type": tipo } : {} });

function servidor(respuestas) {
  const llamadas = [];
  const fetch = async (url, init) => {
    llamadas.push({ url, init });
    const r = respuestas.shift();
    if (r instanceof Error) throw r;
    return typeof r === "function" ? r() : r;
  };
  return { fetch, llamadas };
}

test("URL de subida", () => {
  assert.equal(urlSubida(BASE, TOKEN, `${ID}.pdf`), `${BASE}/public.php/dav/files/${TOKEN}/${ID}.pdf`);
  assert.throws(() => urlSubida(BASE, "../x/yyyyyy", `${ID}.pdf`));
  assert.throws(() => urlSubida(BASE, TOKEN, "nombre.pdf"));
  assert.throws(() => urlSubida("http://secloud.duckdns.org", TOKEN, `${ID}.pdf`));
});

test("orden PDF → JSON, opciones de fetch y 201 en ambos", async () => {
  const s = servidor([resp(201), resp(201)]);
  const r = await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch });
  assert.deepEqual(r, { resultado: "recibido" });
  assert.deepEqual(s.llamadas.map((l) => l.url.split("/").pop()), [`${ID}.pdf`, `${ID}.json`]);
  for (const { init } of s.llamadas) {
    assert.equal(init.method, "PUT");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.headers["If-None-Match"], "*");
    assert.equal(init.headers["X-Requested-With"], "XMLHttpRequest");
  }
  assert.equal(s.llamadas[0].init.headers["Content-Type"], "application/pdf");
  assert.equal(s.llamadas[1].init.headers["Content-Type"], "application/json");
});

test("solo PUT: nunca lectura, listado ni borrado", async () => {
  const s = servidor([resp(201), new TypeError("red"), resp(201)]);
  const e = nuevo();
  await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch });
  await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch });
  assert.ok(s.llamadas.every((l) => l.init.method === "PUT"));
});

test("PDF confirmado y JSON cortado: el reintento sube solo el JSON con los mismos bytes", async () => {
  const s = servidor([resp(201), new TypeError("Failed to fetch"), resp(201)]);
  const e = nuevo();
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "incierto", motivo: "red" });
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "recibido" });
  assert.equal(s.llamadas.length, 3);
  assert.ok(s.llamadas[2].url.endsWith(".json"));
});

test("412 tras un intento incierto: «revision», nunca «recibido»", async () => {
  const s = servidor([resp(201), new TypeError("red"), resp(412)]);
  const e = nuevo();
  await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch });
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "revision", motivo: "conflicto" });
});

test("412 en el primer intento: error de conflicto", async () => {
  const s = servidor([resp(412)]);
  assert.deepEqual(await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "error", motivo: "conflicto" });
});

test("412 tras incierto aunque entre medias haya un 403", async () => {
  const s = servidor([new TypeError("red"), resp(403), resp(412), resp(201)]);
  const e = nuevo();
  await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch });
  await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch });
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "revision", motivo: "conflicto" });
});

test("clasificación de respuestas", () => {
  assert.equal(clasificar(resp(201), false).estado, "confirmado");
  assert.equal(clasificar(resp(201, "text/html; charset=utf-8"), false).estado, "incierto");
  assert.equal(clasificar(resp(200), false).estado, "incierto");
  assert.equal(clasificar(resp(204), false).estado, "incierto");
  assert.deepEqual(clasificar(resp(401), false), { estado: "error", motivo: "permiso" });
  assert.deepEqual(clasificar(resp(404), false), { estado: "error", motivo: "permiso" });
  assert.deepEqual(clasificar(resp(507), false), { estado: "error", motivo: "espacio" });
  assert.deepEqual(clasificar(resp(413), false), { estado: "error", motivo: "tamano" });
  assert.equal(clasificar(resp(503), false).estado, "incierto");
});

test("tiempo agotado y cancelación", async () => {
  const lento = (url, init) => new Promise((_, rechazar) => init.signal.addEventListener("abort", () => rechazar(new DOMException("abort", "AbortError"))));
  assert.deepEqual(await subir(nuevo(), { base: BASE, token: TOKEN, fetch: lento, tiempoMaximoMs: 20 }), { resultado: "incierto", motivo: "red" });
  const c = new AbortController();
  const p = subir(nuevo(), { base: BASE, token: TOKEN, fetch: lento, senal: c.signal });
  c.abort();
  assert.deepEqual(await p, { resultado: "incierto", motivo: "cancelado" });
});

test("bloqueo de envíos simultáneos", async () => {
  let soltar;
  const s = servidor([() => new Promise((r) => { soltar = () => r(resp(201)); }), resp(201)]);
  const e = nuevo();
  const a = subir(e, { base: BASE, token: TOKEN, fetch: s.fetch });
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "ocupado" });
  await new Promise((r) => setTimeout(r, 5));
  soltar();
  assert.deepEqual(await a, { resultado: "recibido" });
  assert.equal(s.llamadas.length, 2);
});

// ---------------------------------------------------------------- regresión:
// Nextcloud real (Apache) responde a un PUT correcto con
//   HTTP/1.1 201 Created
//   Content-Type: text/html; charset=UTF-8
//   Content-Length: 0
const HTML = "text/html; charset=UTF-8";
const XHTML = "application/xhtml+xml";
const html201Vacio = (conLongitud = true) =>
  new Response("", { status: 201, headers: { "content-type": HTML, ...(conLongitud ? { "content-length": "0" } : {}) } });
const html201Nulo = () => new Response(null, { status: 201, headers: { "content-type": HTML } });
const login = (tipo = HTML) => new Response("<!DOCTYPE html><html><body><form>Iniciar sesión</form></body></html>", { status: 201, headers: { "content-type": tipo } });
const errorLectura = () => new Response(new ReadableStream({ pull(c) { c.error(new Error("lectura")); } }), { status: 201, headers: { "content-type": HTML } });
const redirigida = () => {
  const r = html201Vacio();
  Object.defineProperty(r, "redirected", { value: true });
  return r;
};

test("clasificar: tabla de respuestas con y sin cuerpo vacío verificado", () => {
  assert.equal(clasificar(resp(201), false).estado, "confirmado");
  assert.equal(clasificar(html201Vacio(), false, true).estado, "confirmado");
  assert.equal(clasificar(html201Vacio(), false).estado, "incierto"); // sin verificar, compatibilidad
  assert.equal(clasificar(login(), false, false).estado, "incierto");
  assert.equal(clasificar(new Response("", { status: 201, headers: { "content-type": XHTML } }), false, true).estado, "confirmado");
  assert.equal(clasificar(login(XHTML), false, false).estado, "incierto");
  assert.equal(clasificar(redirigida(), false, true).estado, "incierto");
  assert.equal(clasificar(resp(200), false, true).estado, "incierto");
  assert.equal(clasificar(resp(204), false, true).estado, "incierto");
  assert.deepEqual(clasificar(resp(412), false, true), { estado: "error", motivo: "conflicto" });
  assert.deepEqual(clasificar(resp(412), true, true), { estado: "existente", motivo: "conflicto" });
  assert.deepEqual(clasificar(resp(423), false), { estado: "error", motivo: "ocupado" });
  assert.deepEqual(clasificar(resp(429), false), { estado: "error", motivo: "ocupado" });
  assert.deepEqual(clasificar(resp(502), false), { estado: "incierto", motivo: "servidor" });
});

test("cuerpoVacio: vacío, nulo, sin Content-Length, con contenido y con error de lectura", async () => {
  assert.equal(await cuerpoVacio(html201Vacio()), true);
  assert.equal(await cuerpoVacio(html201Vacio(false)), true);
  assert.equal(await cuerpoVacio(html201Nulo()), true);
  assert.equal(await cuerpoVacio(login()), false);
  assert.equal(await cuerpoVacio(errorLectura()), false);
  // Content-Length: 0 no basta si en realidad llega contenido
  assert.equal(await cuerpoVacio(new Response("<html>", { status: 201, headers: { "content-type": HTML, "content-length": "0" } })), false);
  // Señal ya cancelada: nunca confirma
  const c = new AbortController();
  c.abort();
  assert.equal(await cuerpoVacio(html201Vacio(), c.signal), false);
  assert.equal(requiereCuerpoVacio(resp(201)), false);
  assert.equal(requiereCuerpoVacio(html201Vacio()), true);
  assert.equal(requiereCuerpoVacio(resp(200, HTML)), false);
});

test("cuerpoVacio: con contenido cancela la lectura sin descargar el resto", async () => {
  let trozos = 0;
  let cancelada = false;
  const cuerpo = new ReadableStream({
    pull(c) { trozos++; c.enqueue(new TextEncoder().encode("<html>".repeat(1000))); },
    cancel() { cancelada = true; },
  }, { highWaterMark: 0 });
  assert.equal(await cuerpoVacio(new Response(cuerpo, { status: 201, headers: { "content-type": HTML } })), false);
  assert.equal(cancelada, true);
  assert.ok(trozos <= 2);
});

test("cuerpoVacio respeta el tiempo máximo aunque el cuerpo no termine nunca", async () => {
  const s = servidor([() => new Response(new ReadableStream({ pull() { return new Promise(() => {}); } }), { status: 201, headers: { "content-type": HTML } })]);
  const r = await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch, tiempoMaximoMs: 30 });
  assert.deepEqual(r, { resultado: "incierto", motivo: "red" });
});

test("regresión 1: PDF y JSON con 201 text/html vacío → recibido, dos PUT con el mismo ID", async () => {
  const s = servidor([html201Vacio(), html201Vacio()]);
  assert.deepEqual(await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "recibido" });
  assert.deepEqual(s.llamadas.map((l) => l.url.split("/").pop()), [`${ID}.pdf`, `${ID}.json`]);
  assert.ok(s.llamadas.every((l) => l.init.method === "PUT"));
});

test("regresión 2: PDF con 201 HTML vacío y JSON con 201 convencional", async () => {
  const s = servidor([html201Vacio(), resp(201)]);
  assert.deepEqual(await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "recibido" });
});

test("regresión 3: 201 HTML sin Content-Length y cuerpo nulo", async () => {
  const s = servidor([html201Vacio(false), html201Nulo()]);
  assert.deepEqual(await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "recibido" });
});

for (const [nombre, respuesta] of [["4: HTML real de inicio de sesión", () => login()], ["5: XHTML real", () => login(XHTML)], ["6: redirección", redirigida], ["7: error de lectura del cuerpo", errorLectura]]) {
  test(`regresión ${nombre}: incierto y el JSON no se sube`, async () => {
    const s = servidor([respuesta()]);
    const r = await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch });
    assert.equal(r.resultado, "incierto");
    assert.equal(s.llamadas.length, 1);
  });
}

test("regresión 8 y 9: PDF confirmado (HTML vacío), JSON falla y el reintento solo envía el JSON con los mismos bytes", async () => {
  const s = servidor([html201Vacio(), resp(503), html201Vacio()]);
  const e = nuevo();
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "incierto", motivo: "servidor" });
  assert.equal(e.archivos[0].estado, "confirmado");
  assert.deepEqual(await subir(e, { base: BASE, token: TOKEN, fetch: s.fetch }), { resultado: "recibido" });
  assert.deepEqual(s.llamadas.map((l) => l.url.split("/").pop()), [`${ID}.pdf`, `${ID}.json`, `${ID}.json`]);
  const cuerpos = await Promise.all(s.llamadas.slice(1).map((l) => l.init.body.arrayBuffer()));
  assert.deepEqual(new Uint8Array(cuerpos[0]), new Uint8Array(cuerpos[1]));
  assert.equal(e.archivos[0].intentos, 1);
});

test("regresión 10: subida correcta = exactamente dos PUT con el mismo submissionId y cabeceras de seguridad", async () => {
  const s = servidor([html201Vacio(), html201Vacio()]);
  await subir(nuevo(), { base: BASE, token: TOKEN, fetch: s.fetch });
  assert.equal(s.llamadas.length, 2);
  assert.equal(new Set(s.llamadas.map((l) => l.url.split("/").pop().split(".")[0])).size, 1);
  for (const { init } of s.llamadas) {
    assert.equal(init.method, "PUT");
    assert.equal(init.headers["If-None-Match"], "*");
    assert.equal(init.headers["X-Requested-With"], "XMLHttpRequest");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.mode, "cors");
    assert.equal(init.cache, "no-store");
    assert.ok(init.signal instanceof AbortSignal);
  }
});
