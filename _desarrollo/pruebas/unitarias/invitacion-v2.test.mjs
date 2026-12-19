import { test } from "node:test";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { analizarFragmento, verificarInvitacion } from "../../../checkin/js/invitacion.js";
import { AVISO, TEXTO_PENDIENTE, avisoCompleto, crearAviso } from "../../../checkin/js/privacidad.js";
import { b64url, canonico, datosV2, firmarBytes, nuevaClave, relojV2, vector } from "../invitaciones.mjs";

const fragmento = vector.fragmento.slice(1);
const verificar = (f, jwk = vector.jwk, opciones = {}) => verificarInvitacion(f, {
  entorno: "pruebas", obtenerClave: async () => jwk, ahoraMs: relojV2.getTime(), ...opciones,
});
const clave = await nuevaClave();
async function acepta(datos) {
  const f = await firmarBytes(clave, canonico(datos));
  return (await verificar(f, clave.jwk)).ok;
}
const con = (cambios) => datosV2({ privacidad: { ...vector.datos.privacidad, ...cambios } });

test("v2 de Python: bytes originales, Web Crypto real y datos exactos", async () => {
  const a = analizarFragmento(fragmento);
  assert.ok(a.ok && a.firma.length === 64);
  assert.ok(Buffer.from(a.mensaje).toString() === fragmento.slice(0, fragmento.lastIndexOf(".")));
  assert.ok(isDeepStrictEqual(a.datos, vector.datos));
  const r = await verificar(fragmento);
  assert.ok(r.ok && isDeepStrictEqual(r.invitacion, vector.datos));
  assert.ok(Object.isFrozen(r.invitacion) && Object.isFrozen(r.invitacion.privacidad));
  const d = structuredClone(vector.datos);
  d.privacidad.contacto = "cambio@example.invalid";
  const alterado = "v2." + b64url(canonico(d)) + "." + fragmento.split(".")[2];
  assert.equal((await verificar(alterado)).motivo, "firma");
  assert.equal((await verificar(fragmento, clave.jwk)).motivo, "firma");
  assert.equal((await verificar(fragmento, vector.jwk, { entorno: "produccion" })).motivo, "entorno");
  const fin = Date.parse(vector.datos.expiresAt);
  assert.ok((await verificar(fragmento, vector.jwk, { ahoraMs: fin - 1 })).ok);
  assert.equal((await verificar(fragmento, vector.jwk, { ahoraMs: fin })).motivo, "caducada");
});

test("v2: prefijo y versión ligados, sin reinterpretación como v1", async () => {
  for (const f of [vector.fragmento, fragmento.replace("v2.", "v1."), fragmento.replace("v2.", "v3."),
    fragmento + "=", fragmento.slice(0, -2), fragmento + ".x"]) assert.equal((await verificar(f)).ok, false);
  const v1 = datosV2({ v: 1 });
  delete v1.privacidad;
  for (const [v, d] of [["v1", datosV2()], ["v2", v1], ["v1", datosV2({ v: 1 })]]) {
    assert.equal((await verificar(await firmarBytes(clave, canonico(d), v), clave.jwk)).ok, false);
  }
  const anterior = JSON.stringify(v1, null, 2);
  assert.ok((await verificar(await firmarBytes(clave, anterior, "v1"), clave.jwk)).ok);
  const duplicado = anterior.replace("{", '{"v":1,');
  assert.equal((await verificar(await firmarBytes(clave, duplicado, "v1"), clave.jwk)).ok, false);
});

test("v2: incluso con firma válida, solo JSON canónico UTF-8 sin BOM ni duplicados", async () => {
  const t = canonico(datosV2());
  const casos = [
    "\ufeff" + t, " " + t, JSON.stringify(datosV2()), t.replace("í", "\\u00ed"),
    t.replace('"v":2', '"v":2.0'), t.replace('"v":2', '"v":1,"v":2'),
    t.replace('"contacto":', '"contacto":"a@b.c","contacto":'),
    t.replace('"contacto":', '"\\u0063ontacto":"a@b.c","contacto":'),
    t.replace('"privacidad":{', '"privacidad":{"zz":0,'),
    t.replace('"privacidad":{', '"privacidad":{"regimen":"no_profesional",'),
    Buffer.from(t, "latin1"),
  ];
  for (const [i, bytes] of casos.entries()) {
    assert.equal((await verificar(await firmarBytes(clave, bytes), clave.jwk)).ok, false, "caso " + i);
  }
});

test("v2: claves exactas, tipos, reglas heredadas y régimen cerrado con firma efímera", async () => {
  for (const k of Object.keys(datosV2())) {
    assert.equal(await acepta(datosV2({ [k]: undefined })), false, k);
    assert.equal(await acepta(datosV2({ [k]: [1] })), false, k);
  }
  for (const k of Object.keys(vector.datos.privacidad)) {
    for (const v of [undefined, 1, null, true, [], {}, "", " "]) assert.equal(await acepta(con({ [k]: v })), false, k);
  }
  for (const extra of [
    { v: "2" }, { invitationVersion: 0 }, { invitationVersion: 1.1 }, { invitationVersion: 2 ** 53 },
    { kid: "abc" }, { env: "demo" }, { reservationId: "a" }, { entrada: "2027-02-29" },
    { salida: "2027-01-08" }, { expiresAt: "2027-01-09T12:00" }, { uploadToken: "a".repeat(129) },
    { uploadToken: "a/bcdefgh" }, { uploadToken: "abc" }, { extra: {} }, { privacidad: null },
  ]) assert.equal(await acepta(datosV2(extra)), false, Object.keys(extra)[0]);
  for (const k of ["dni", "nif", "domicilio", "huesped", "servidor", "url", "jwk", "__proto__"]) {
    assert.equal(await acepta(con({ [k]: "extra" })), false, k);
  }
  assert.equal(await acepta(con({ regimen: "profesional" })), false);
  for (const contacto of ["ab", "a@b", "a@@b.c", "a@.b", "a@b.", "a@b. c", "a\u00a0@b.c", "@b.c", "a@"]) {
    assert.equal(await acepta(con({ contacto })), false);
  }
});

test("v2: NFC, recorte, controles, HTML, sustitutos y puntos de código", async () => {
  for (const s of [" x", "x ", "e\u0301", "<b>", ">", "\ud800", "\udfff", "a\0b", "a\nb", "a\tb", "a\rb",
    "a\x7fb", "a\x85b", "a\x9fb", "a\u2028b", "a\u2029b", "a\u061cb", "a\u200eb", "a\u202eb", "a\u2069b"]) {
    assert.equal(await acepta(con({ responsable: s })), false);
  }
  assert.ok(await acepta(con({ responsable: "🌿", alojamiento: "Á", registro_turistico: "X", contacto: "a@b.c" })));
  for (const [k, max] of Object.entries({ responsable: 160, contacto: 254, alojamiento: 120, registro_turistico: 48 })) {
    const sufijo = k === "contacto" ? "@b.c" : "";
    const s = "🌿" + "a".repeat(max - 1 - sufijo.length) + sufijo;
    assert.ok(await acepta(con({ [k]: s })), k);
    assert.equal(await acepta(con({ [k]: "a" + s })), false, k);
  }
});

test("v2: el tope de 2048 incluye prefijo, separadores y firma, excluye #", async () => {
  const p = { responsable: "🌿".repeat(160), contacto: "a".repeat(250) + "@b.c", registro_turistico: "X".repeat(48) };
  // 1468 bytes de JSON dan 1958 caracteres de S y 2048 en total.
  const falta = 1468 - Buffer.byteLength(canonico(con({ ...p, alojamiento: "" })));
  const d = con({ ...p, alojamiento: "é".repeat(Math.floor(falta / 2)) + "a".repeat(falta % 2) });
  const f = await firmarBytes(clave, canonico(d));
  assert.equal(f.length, 2048);
  assert.ok((await verificar(f, clave.jwk)).ok);
  d.privacidad.alojamiento += "a";
  const largo = await firmarBytes(clave, canonico(d));
  assert.equal(largo.length, 2049);
  assert.equal((await verificar(largo, clave.jwk)).motivo, "formato");
});

test("aviso inmutable por invitación, sin identidad heredada y con conservación pendiente", () => {
  const a = crearAviso(vector.datos);
  const b = crearAviso(con({ responsable: "Otro" }));
  assert.ok(Object.isFrozen(a) && Object.isFrozen(AVISO));
  assert.ok(a.responsable === vector.datos.privacidad.responsable && b.responsable !== a.responsable);
  assert.ok(!AVISO.responsable && !crearAviso({ v: 1 }).responsable);
  assert.equal(avisoCompleto(a), false);
  const completo = { ...a, conservacion: "Texto simulado", version: "x".repeat(64) };
  assert.ok(avisoCompleto(completo));
  for (const k of Object.keys(completo)) {
    for (const v of [null, 1, " ", TEXTO_PENDIENTE]) assert.equal(avisoCompleto({ ...completo, [k]: v }), false);
  }
  assert.equal(avisoCompleto({ ...completo, version: "x".repeat(65) }), false);
});

test("emisor Python sintético → Web Crypto: normalización previa, firma y límite total", async () => {
  const script = fileURLToPath(new URL("../emisor_v2.py", import.meta.url));
  const ejecutar = (input) => spawnSync("python3", [script], { input, encoding: "utf8" });
  const p = vector.datos.privacidad;
  const r = ejecutar(JSON.stringify({ ...p, responsable: " " + p.responsable.normalize("NFD") + " " }));
  assert.equal(r.status, 0, "Se necesita Python 3 con cryptography");
  const generado = JSON.parse(r.stdout);
  const resultado = await verificar(generado.fragmento, generado.jwk);
  assert.ok(resultado.ok && isDeepStrictEqual(resultado.invitacion, datosV2()));
  assert.equal(ejecutar('{"regimen":"otro",' + JSON.stringify(p).slice(1)).status, 1);
  for (const cambios of [{ contacto: "a@b" }, { responsable: "x\n" }, { nif: "x" }, { responsable: "a".repeat(161) },
    { responsable: "🌿".repeat(160), alojamiento: "🌿".repeat(120), contacto: "a".repeat(250) + "@b.c" }]) {
    const malo = ejecutar(JSON.stringify({ ...p, ...cambios }));
    assert.ok(malo.status === 1 && !malo.stdout && !malo.stderr, "Se esperaba un rechazo sin trazas");
  }
});
