import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analizarFragmento, caducada, codificarB64url, decodificarB64url, importarClavePublica, instanteAMs, validarCampos, verificarInvitacion,
} from "../../../checkin/js/invitacion.js";
import { configuracionPara, rutaClave } from "../../../checkin/js/config.js";

const JWK = { crv: "P-256", ext: true, key_ops: ["verify"], kid: "593c3cf1d1d40153ee885591", kty: "EC", x: "yGuNhWsSCluPVm-wNnRocTZCaOMToIAuOECWwMHmXVY", y: "M_J86MUITBHCZ6Zz9dHxYbQVuoARLP_-CNiGfJO7cwg" };
const F = "v1.eyJlbnRyYWRhIjoiMjAzNS0wNS0xMiIsImVudiI6InBydWViYXMiLCJleHBpcmVzQXQiOiIyMDM1LTA1LTEzVDAwOjAwOjAwKzAyOjAwIiwiaW52aXRhdGlvblZlcnNpb24iOjEsImtpZCI6IjU5M2MzY2YxZDFkNDAxNTNlZTg4NTU5MSIsInJlc2VydmF0aW9uSWQiOiIyYzFmMDA0Mjg4M2U5MjE0OWE2NzhlYjgyOGU0YTMzYyIsInNhbGlkYSI6IjIwMzUtMDUtMTQiLCJ1cGxvYWRUb2tlbiI6IlNvbG9QcnVlYmFzMTAwMDAwMDAiLCJ2IjoxfQ.iXQUULOo8zRqgzLWn3Z7MZ1SRwNI4lpanHp_TpAcyoY6u3KIP4wGtLBTwwKbDAQYwWkq8bci6fedBdaqiJS0EQ";
const ANTES = Date.parse("2026-12-13T12:00:00+01:00");
const opciones = (extra = {}) => ({ entorno: "pruebas", obtenerClave: async () => JWK, ahoraMs: ANTES, ...extra });

test("vector del gestor: válido", async () => {
  const r = await verificarInvitacion(F, opciones());
  assert.equal(r.ok, true);
  assert.deepEqual({ ...r.invitacion }, {
    v: 1, kid: "593c3cf1d1d40153ee885591", reservationId: "2c1f0042883e92149a678eb828e4a33c", invitationVersion: 1,
    env: "pruebas", entrada: "2035-05-12", salida: "2035-05-14", expiresAt: "2035-05-13T00:00:00+02:00", uploadToken: "SoloPruebas10000000",
  });
});

test("vector: cualquier alteración de un carácter se rechaza", async () => {
  const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  // Prueba todas las posiciones de S y F (salvo el prefijo) con un carácter distinto
  for (let i = 3; i < F.length; i++) {
    if (F[i] === ".") continue;
    const otro = alfabeto[(alfabeto.indexOf(F[i]) + 1) % 64];
    const r = await verificarInvitacion(F.slice(0, i) + otro + F.slice(i + 1), opciones());
    assert.equal(r.ok, false, `posición ${i}`);
  }
});

test("vector: caducidad, entorno y clave", async () => {
  assert.equal((await verificarInvitacion(F, opciones({ ahoraMs: Date.parse("2035-05-12T22:00:00Z") }))).motivo, "caducada");
  assert.equal((await verificarInvitacion(F, opciones({ ahoraMs: Date.parse("2035-05-12T21:59:59.999Z") }))).ok, true);
  assert.equal((await verificarInvitacion(F, opciones({ entorno: "produccion" }))).motivo, "entorno");
  assert.equal((await verificarInvitacion(F, opciones({ entorno: null }))).motivo, "entorno");
  assert.equal((await verificarInvitacion(F, opciones({ obtenerClave: async () => null }))).motivo, "sin-clave");
  assert.equal((await verificarInvitacion(F, opciones({ obtenerClave: async () => { throw new Error("red"); } }))).motivo, "sin-clave");
  assert.equal((await verificarInvitacion(F, opciones({ obtenerClave: async () => ({ ...JWK, kid: "000000000000000000000000" }) }))).motivo, "firma");
  assert.equal((await verificarInvitacion(F, opciones({ obtenerClave: async () => ({ ...JWK, d: "x" }) }))).motivo, "sin-clave");
  assert.equal((await verificarInvitacion(F, opciones({ obtenerClave: async () => ({ ...JWK, key_ops: ["sign", "verify"] }) }))).motivo, "sin-clave");
});

test("base64url estricto y canónico", () => {
  assert.deepEqual([...decodificarB64url("AQID")], [1, 2, 3]);
  assert.deepEqual([...decodificarB64url("AQI")], [1, 2]);
  assert.equal(decodificarB64url("AQJ"), null); // bits sobrantes
  assert.equal(decodificarB64url("AQI="), null);
  assert.equal(decodificarB64url("A+I"), null);
  assert.equal(decodificarB64url(""), null);
  assert.equal(decodificarB64url("A"), null);
  for (let n = 0; n < 70; n++) {
    const b = crypto.getRandomValues(new Uint8Array(n));
    const t = codificarB64url(b);
    assert.equal(t, Buffer.from(b).toString("base64url"));
    if (n) assert.deepEqual([...decodificarB64url(t)], [...b]);
  }
});

test("formato del fragmento", () => {
  assert.equal(analizarFragmento(F).ok, true);
  for (const malo of ["", "v1", "v1..", "v1.a.b", `${F}.x`, `#${F}`, F.replace("v1.", "V1."), "v1." + "A".repeat(3000) + ".A",
    "v1.77u_e30." + "A".repeat(86) /* BOM */]) {
    assert.equal(analizarFragmento(malo).ok, false, malo.slice(0, 20));
  }
});

test("validación estricta de campos", () => {
  const base = { entrada: "2035-05-12", env: "pruebas", expiresAt: "2035-05-13T00:00:00+02:00", invitationVersion: 1, kid: "593c3cf1d1d40153ee885591", reservationId: "2c1f0042883e92149a678eb828e4a33c", salida: "2035-05-14", uploadToken: "SoloPruebas10000000", v: 1 };
  assert.ok(validarCampos(base));
  const malos = [
    { v: 2 }, { v: "1" }, { kid: "593C3CF1D1D40153EE885591" }, { reservationId: "2c1f" }, { invitationVersion: 0 }, { invitationVersion: "1" },
    { env: "demo" }, { entrada: "2035-13-01" }, { salida: "2035-05-11" }, { salida: "2035-05-12" }, { entrada: "2035-5-12" },
    { expiresAt: "2035-05-13T25:00:00Z" }, { expiresAt: "2035-05-13 00:00:00+02:00" }, { uploadToken: "a".repeat(129) }, { uploadToken: "abc/def12" },
    { otro: 1 },
  ];
  for (const m of malos) assert.equal(validarCampos({ ...base, ...m }), null, JSON.stringify(m));
  const sinV = { ...base };
  delete sinV.v;
  assert.equal(validarCampos(sinV), null);
});

test("instantes ISO con desplazamiento", () => {
  assert.equal(instanteAMs("2035-05-13T00:00:00+02:00"), Date.parse("2035-05-12T22:00:00Z"));
  assert.equal(instanteAMs("2035-05-13T00:00Z"), Date.parse("2035-05-13T00:00:00Z"));
  assert.equal(instanteAMs("2035-02-29T00:00:00Z"), null);
  assert.ok(caducada({ expiresAt: "2026-01-01T00:00:00Z" }, ANTES));
});

test("importar clave rechaza formas inesperadas", async () => {
  assert.ok(await importarClavePublica(JWK));
  assert.equal(await importarClavePublica({ ...JWK, crv: "P-384" }), null);
  assert.equal(await importarClavePublica({ ...JWK, x: JWK.x.slice(1) }), null);
  assert.equal(await importarClavePublica(null), null);
});

test("configuración por origen", () => {
  assert.equal(configuracionPara("https://eljardindelbotanico.es").entorno, "produccion");
  assert.equal(configuracionPara("https://eljardindelbotanico.es").demostracion, false);
  assert.equal(configuracionPara("https://www.eljardindelbotanico.es").entorno, null);
  assert.equal(configuracionPara("https://deploy-preview-30--jardin.netlify.app").entorno, null);
  assert.equal(configuracionPara("https://deploy-preview-30--jardin.netlify.app").subidaReal, false);
  assert.equal(configuracionPara("http://localhost:8000").entorno, "pruebas");
  assert.equal(configuracionPara("__proto__").entorno, null);
  assert.equal(rutaClave("pruebas"), "/checkin/claves/pruebas/publica.jwk.json");
  assert.equal(rutaClave("../x"), null);
});
