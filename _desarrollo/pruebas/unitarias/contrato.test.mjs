import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VECTOR_V2, RELOJ_V2 } from "../invitaciones.mjs";
import { verificarInvitacion } from "../../../checkin/js/invitacion.js";
import { catalogo } from "../../../checkin/js/catalogo-ine.js";
import { construirViajero, estadoVacio, normalizarContacto, validar } from "../../../checkin/js/reglas.js";
import { construirJSON, serializarFicha } from "../../../checkin/js/ficha.js";

const esquema = JSON.parse(readFileSync(new URL("../../../checkin/esquema/ficha-v1.schema.json", import.meta.url)));
const entrada = "2027-01-08";
const base = { ...estadoVacio(), nombre: "Ana", apellido1: "Prueba", nacDia: "08",
  nacMes: "01", nacAnio: "1990", nacionalidad: "PRT", responsableMenor: "no", sexo: "M", tipoDocumento: "PAS",
  numeroDocumento: "AB123456", pais: "PRT", municipio: "Ficción", direccion: "Calle de prueba",
  tipoContacto: "email", contacto: "a@example.test", codigoPostal: "1234-567" };
const opciones = { entrada, hoy: "2026-12-20", paises: new Set(["PRT", "ESP"]) };

test("Límites de contacto y edad a la entrada", () => {
  const correo = "a".repeat(243) + "@a.test";
  assert.ok(normalizarContacto(correo, "email"));
  assert.equal(normalizarContacto("a" + correo, "email"), null);
  assert.ok(validar({ ...base, nacAnio: "1901" }, opciones).nacimiento);
  assert.ok(!validar({ ...base, nacAnio: "1902" }, opciones).nacimiento);
});

test("Domicilio extranjero sin CP y español con INE", () => {
  for (const datos of [{ sinCodigoPostal: true, codigoPostal: "" },
    { pais: "ESP", municipio: "Hinojos", codigoPostal: "21740" }]) {
    const estado = { ...base, ...datos };
    assert.deepEqual(Object.keys(validar(estado, opciones)), []);
    const ficha = construirJSON({ ...construirViajero(estado, entrada),
      invitacion: { entrada, salida: "2027-01-10", reservationId: "a".repeat(32), invitationVersion: 1 },
      submissionId: "b".repeat(32), createdAt: "2026-12-20T10:00:00Z", privacyVersion: "v1",
      sha256: "c".repeat(64) });
    assert.deepEqual(ficha.issues, datos.sinCodigoPostal ? ["SIN_CP"] : []);
    serializarFicha(ficha);
  }
  assert.ok(validar({ ...base, pais: "ESP", codigoPostal: "", sinCodigoPostal: true }, opciones).codigoPostal);
});

test("Invitación v2, ficha v1 y catálogo INE 2026", async () => {
  const { datos, fragmento, jwk } = VECTOR_V2;
  const resultado = await verificarInvitacion(fragmento.slice(1), {
    entorno: "pruebas", ahoraMs: RELOJ_V2.getTime(), obtenerClave: async () => jwk,
  });
  assert.ok(resultado.ok);
  assert.equal(resultado.invitacion.v, 2);
  const ficha = construirJSON({ ...construirViajero(base, entrada), invitacion: resultado.invitacion,
    submissionId: "b".repeat(32), createdAt: "2026-12-20T10:00:00Z", privacyVersion: "v1",
    sha256: "c".repeat(64) });
  assert.equal(ficha.invitationVersion, datos.invitationVersion);
  assert.equal(ficha.reservationId, datos.reservationId);
  assert.equal(ficha.schemaVersion, 1);
  assert.equal(ficha.schemaVersion, esquema.properties.schemaVersion.const);
  assert.deepEqual(Object.keys(ficha).sort(), esquema.required.toSorted());
  assert.deepEqual(Object.keys(ficha.viajero).sort(), esquema.properties.viajero.required.toSorted());
  assert.throws(() => serializarFicha({ ...ficha, schemaVersion: 2 }));
  assert.equal(catalogo.length, 8132);
  assert.ok(catalogo.some(([codigo, nombre]) => codigo === "21040" && nombre === "Hinojos"));
});
