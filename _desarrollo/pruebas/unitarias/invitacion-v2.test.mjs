import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { analizarFragmento, verificarInvitacion } from "../../../checkin/js/invitacion.js";
import { AVISO, TEXTO_PENDIENTE, crearAviso, avisoCompleto } from "../../../checkin/js/privacidad.js";
import { VECTOR_V2, RELOJ_V2, compacto, firmarBytes, nuevaClave } from "../invitaciones.mjs";

const { datos, fragmento, jwk } = VECTOR_V2;
const original = fragmento.slice(1);
const verificar = (f, opciones = {}) => verificarInvitacion(f, {
  entorno: "pruebas", ahoraMs: RELOJ_V2.getTime(), obtenerClave: async () => jwk, ...opciones,
});
const clave = await nuevaClave(datos.kid);
async function ensayo(d, prefijo) {
  const bytes = typeof d === "string" || Buffer.isBuffer(d) ? d : compacto(d);
  return verificar(await firmarBytes(clave, bytes, prefijo), { obtenerClave: async () => clave.jwk });
}
const con = (cambios) => ({ ...datos, privacidad: { ...datos.privacidad, ...cambios } });

test("Python → Web Crypto ES256 con reloj fijo, sin red ni clave privada", async () => {
  assert.ok(!("d" in jwk));
  assert.equal(analizarFragmento(fragmento).ok, false);
  const r = await verificar(original);
  assert.ok(r.ok);
  // Solo se compara el booleano para no volcar la invitación si falla la prueba.
  assert.ok(isDeepStrictEqual(r.invitacion, datos));
  assert.ok(Object.isFrozen(r.invitacion) && Object.isFrozen(r.invitacion.privacidad));
  const [, s, f] = original.split(".");
  const cambiado = Buffer.from(compacto(con({ contacto: "otro@example.invalid" }))).toString("base64url");
  assert.ok(cambiado !== s);
  assert.equal((await verificar("v2." + cambiado + "." + f)).motivo, "firma");
  assert.equal((await verificar(original, { entorno: "produccion" })).motivo, "entorno");
  assert.equal((await verificar(original, { ahoraMs: Date.parse(datos.expiresAt) })).motivo, "caducada");
  assert.equal((await verificar(original, { obtenerClave: async () => clave.jwk })).motivo, "firma");
  assert.equal((await verificar(original, { obtenerClave: async () => ({ ...jwk, kid: "0".repeat(24) }) })).motivo, "firma");
});

test("sin degradación de versión, incluso con firma válida y prefijo contradictorio", async () => {
  for (const prefijo of ["v1", "v3", "V2"]) {
    assert.equal((await verificar(original.replace(/^v2/, prefijo))).ok, false);
    assert.equal((await ensayo(datos, prefijo)).ok, false);
  }
  const v1 = { ...datos, v: 1 };
  assert.equal((await ensayo(v1, "v1")).ok, false);
  delete v1.privacidad;
  assert.equal((await ensayo(v1, "v2")).ok, false);
  const r = await ensayo(JSON.stringify(v1, null, 2), "v1");
  assert.ok(r.ok && !("privacidad" in r.invitacion));
});

test("rechaza JSON v2 no canónico, repetido o mal codificado aunque esté firmado", async () => {
  const s = compacto(datos);
  for (const t of [
    JSON.stringify(datos), " " + s, "\ufeff" + s, s.replace("í", "\\u00ed"),
    s.replace('"v":2', '"v":2,"v":2'), s.replace('"v":2', '"v":2.0'),
    s.replace('"contacto":', '"contacto":"a@b.c","contacto":'),
    s.replace('"contacto":', '"\\u0063ontacto":"a@b.c","contacto":'),
    s.replace('"kid":', '"__proto__":{},"kid":'),
    Buffer.concat([Buffer.from(s), Buffer.from([0xff])]),
  ]) assert.equal((await ensayo(t)).ok, false);
});

test("ambos objetos son cerrados, sin coerciones ni campos de identificación adicionales", async () => {
  for (const k of Object.keys(datos)) {
    const d = { ...datos };
    delete d[k];
    assert.equal((await ensayo(d)).ok, false, k);
  }
  for (const k of Object.keys(datos.privacidad)) {
    const d = con({});
    delete d.privacidad[k];
    assert.equal((await ensayo(d)).ok, false, k);
    for (const v of ["", " ", null, 4, true, [], {}]) assert.equal((await ensayo(con({ [k]: v }))).ok, false, k);
  }
  for (const v of [
    { v: "2" }, { kid: 1 }, { env: "demo" }, { env: "produccion" }, { reservationId: ["a".repeat(32)] },
    { invitationVersion: 0 }, { invitationVersion: 1.5 }, { invitationVersion: "1" },
    { invitationVersion: 2 ** 53 }, { extra: {} }, { entrada: "2027-02-29" }, { salida: datos.entrada },
    { expiresAt: "2027-01-09T01:00:00" }, { uploadToken: "a".repeat(129) }, { uploadToken: "corto" },
    { uploadToken: "no/rutas" }, { privacidad: null }, { privacidad: [] }, { privacidad: true },
  ]) assert.equal((await ensayo({ ...datos, ...v })).ok, false);
  for (const v of [{ nif: "x" }, { domicilio: "x" }, { servidor: "x" }, { regimen: "profesional" }]) {
    assert.equal((await ensayo(con(v))).ok, false);
  }
});

test("NFC, recorte, controles, HTML, sustitutos y formato de correo", async () => {
  for (const c of ["\0", "\x1f", "\x7f", "\x80", "\x9f", "\n", "\r", "\u2028", "\u2029", "\u061c",
    "\u200e", "\u200f", "\u202e", "\u2066", "\u2069", "\ud800", "\udfff", "<", ">", "n\u0303"]) {
    assert.equal((await ensayo(con({ responsable: "a" + c + "z" }))).ok, false);
  }
  for (const responsable of [" prueba", "prueba\u00a0", "\tprueba", "\nprueba"]) {
    assert.equal((await ensayo(con({ responsable }))).ok, false);
  }
  for (const contacto of ["ab.c", "@b.c", "a@", "a@b", "a@.b", "a@b.", "a@@b.c", "a@b.c@d.e", "a b@c.d", "a@b.\u00a0c"]) {
    assert.equal((await ensayo(con({ contacto }))).ok, false);
  }
  assert.ok((await ensayo(con({ responsable: 'Árbol "A" \\ B', contacto: "a+b@sub.ejemplo.invalid" }))).ok);
});

test("máximos en puntos de código y límite independiente del fragmento firmado sin #", async () => {
  for (const [k, n] of [["responsable", 160], ["alojamiento", 120], ["registro_turistico", 48], ["contacto", 254]]) {
    const valor = (longitud) => k === "contacto" ? "a".repeat(longitud - 4) + "@b.c" : "🌿".repeat(longitud);
    assert.ok((await ensayo(con({ [k]: valor(k === "contacto" ? 5 : 1) }))).ok, k);
    assert.ok((await ensayo(con({ [k]: valor(n) }))).ok, k);
    assert.equal((await ensayo(con({ [k]: valor(n + 1) }))).ok, false, k);
  }
  const d = con({ responsable: "🌿".repeat(160), alojamiento: "🌿".repeat(100) });
  // 1468 bytes → 1958 caracteres de S, más 90 de prefijo, puntos y F.
  d.privacidad.contacto = "a@b.c";
  const faltan = 1468 - Buffer.byteLength(compacto(d));
  d.privacidad.contacto = "a".repeat(faltan) + d.privacidad.contacto;
  const f = await firmarBytes(clave, compacto(d));
  assert.equal(f.length, 2048);
  assert.ok((await verificar(f, { obtenerClave: async () => clave.jwk })).ok);
  d.privacidad.contacto = "x" + d.privacidad.contacto;
  assert.equal((await ensayo(d)).motivo, "formato");
});

test("aviso de sesión inmutable, conservación configurada y simulación de aviso incompleto y versión de texto de 1 a 64 caracteres", () => {
  const a = crearAviso(datos.privacidad);
  assert.ok(Object.isFrozen(a) && Object.isFrozen(AVISO));
  assert.ok(AVISO.conservacion.trim());
  assert.ok(avisoCompleto(a));
  assert.ok(!avisoCompleto({ ...a, conservacion: null }));
  assert.ok(!avisoCompleto(crearAviso()));
  assert.ok(!("responsable" in AVISO));
  const simulado = { ...a, conservacion: "Texto solo para la prueba", version: "x" };
  assert.ok(avisoCompleto(simulado));
  assert.ok(avisoCompleto({ ...simulado, version: "🌿".repeat(64) }));
  for (const version of [null, 1, "", " ", "x".repeat(65)]) assert.ok(!avisoCompleto({ ...simulado, version }));
  for (const k of Object.keys(simulado)) assert.ok(!avisoCompleto({ ...simulado, [k]: " " }), k);
  assert.ok(!avisoCompleto({ ...simulado, conservacion: TEXTO_PENDIENTE }));
});
