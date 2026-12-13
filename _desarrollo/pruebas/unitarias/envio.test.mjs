import { test } from "node:test";
import assert from "node:assert/strict";
import { clasificar, crearEnvio, subir, urlSubida } from "../../../checkin/js/envio.js";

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
