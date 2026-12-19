import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { construirJSON, erroresFicha, instanteLocal, nuevoSubmissionId, serializarFicha, sha256Hex } from "../../../checkin/js/ficha.js";

const esquema = JSON.parse(readFileSync(new URL("../../../checkin/esquema/ficha-v1.schema.json", import.meta.url)));
const validarEsquema = new Ajv2020({ allErrors: true, strict: true }).compile(esquema);

const EJEMPLO = {
  schemaVersion: 1, reservationId: "2c1f0042883e92149a678eb828e4a33c", submissionId: "00000000000000000000000000000001",
  invitationVersion: 1, entrada: "2035-05-12", salida: "2035-05-14", createdAt: "2026-12-13T22:33:39.857489+01:00",
  viajero: { nombre: "Prueba", apellido1: "Ensayo", apellido2: "", fechaNacimiento: "1980-03-15", nacionalidad: "PRT", sexo: "", tipoDocumento: "PAS", numeroDocumento: "DEMO1", soporteDocumento: "", pais: "PRT", direccion: "Calle de prueba", municipio: "Ficción", codigoPostal: "0123-555", contacto: "a@example.test", parentesco: "", acompanante: "" },
  privacyVersion: "test", signatureStatus: "signed", issues: [],
  pdf: { name: "00000000000000000000000000000001.pdf", sha256: "b3e44df802e407df3d586bb3d4b3a7db17bc868565f04a061077f7d8de3e44bd" },
};
const copia = () => structuredClone(EJEMPLO);

test("el ejemplo del contrato cumple el esquema y el validador propio", () => {
  assert.equal(validarEsquema(EJEMPLO), true, JSON.stringify(validarEsquema.errors));
  assert.deepEqual(erroresFicha(EJEMPLO), []);
});

test("construirJSON produce el mismo orden y contenido que el contrato", () => {
  const o = construirJSON({
    invitacion: { reservationId: EJEMPLO.reservationId, invitationVersion: 1, entrada: "2035-05-12", salida: "2035-05-14", uploadToken: "SECRETO" },
    submissionId: EJEMPLO.submissionId, createdAt: EJEMPLO.createdAt, viajero: EJEMPLO.viajero, privacyVersion: "test",
    signatureStatus: "signed", issues: [], sha256: EJEMPLO.pdf.sha256,
  });
  assert.equal(JSON.stringify(o), JSON.stringify(EJEMPLO));
  assert.ok(!JSON.stringify(o).includes("SECRETO"));
});

test("mutaciones: el esquema y el validador propio rechazan", () => {
  const mutaciones = [
    (o) => { o.extra = 1; }, (o) => { o.viajero.extra = ""; }, (o) => { o.pdf.extra = ""; },
    (o) => { o.schemaVersion = 2; }, (o) => { o.submissionId = "ABC"; }, (o) => { o.reservationId = null; },
    (o) => { o.invitationVersion = 0; }, (o) => { o.createdAt = "2026-12-13T22:33:39"; }, (o) => { o.viajero.sexo = "X"; },
    (o) => { o.viajero.nombre = ""; }, (o) => { o.viajero.nombre = "A".repeat(51); }, (o) => { o.viajero.nacionalidad = "PT"; },
    (o) => { o.viajero.tipoDocumento = "DNI"; }, (o) => { o.viajero.numeroDocumento = "demo1"; }, (o) => { o.viajero.soporteDocumento = "123"; },
    (o) => { o.viajero.codigoPostal = "A".repeat(21); }, (o) => { o.viajero.parentesco = "XX"; }, (o) => { o.viajero.acompanante = "a".repeat(201); },
    (o) => { o.privacyVersion = ""; }, (o) => { o.privacyVersion = "x".repeat(65); }, (o) => { o.signatureStatus = "none"; },
    (o) => { o.issues = ["OTRO"]; }, (o) => { o.issues = ["SIN_CP"]; }, (o) => { o.pdf.sha256 = "B3"; }, (o) => { o.pdf.name = "x.pdf"; },
    (o) => { o.viajero.contacto = null; }, (o) => { delete o.viajero.pais; }, (o) => { o.entrada = "2035-02-30"; },
  ];
  for (const [i, m] of mutaciones.entries()) {
    const o = copia();
    m(o);
    assert.ok(erroresFicha(o).length > 0, `validador propio, mutación ${i}`);
  }
  // El esquema cubre todas salvo las reglas cruzadas (fecha real y nombre del PDF)
  const soloPropio = new Set([24, 27]);
  for (const [i, m] of mutaciones.entries()) {
    const o = copia();
    m(o);
    if (!soloPropio.has(i)) assert.equal(validarEsquema(o), false, `esquema, mutación ${i}`);
  }
});

test("reglas cruzadas: edad y firma, SIN_CP", () => {
  const menor = copia();
  menor.viajero.fechaNacimiento = "2025-01-01";
  assert.ok(erroresFicha(menor).includes("signatureStatus/edad"));
  const sinCp = copia();
  sinCp.viajero.codigoPostal = "";
  sinCp.issues = ["SIN_CP"];
  assert.deepEqual(erroresFicha(sinCp), []);
  assert.equal(validarEsquema(sinCp), true);
  sinCp.viajero.pais = "ESP";
  assert.ok(erroresFicha(sinCp).length);
  assert.equal(validarEsquema(sinCp), false);
});

test("serialización ≤ 32 KiB en UTF-8", () => {
  const bytes = serializarFicha(copia());
  assert.ok(bytes.length < 32 * 1024);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(bytes)), EJEMPLO);
  assert.throws(() => serializarFicha({ ...copia(), extra: 1 }));
});

test("submissionId aleatorio de 32 hexadecimales y createdAt con zona", async () => {
  const ids = new Set(Array.from({ length: 200 }, () => nuevoSubmissionId()));
  assert.equal(ids.size, 200);
  for (const id of ids) assert.match(id, /^[0-9a-f]{32}$/);
  assert.match(instanteLocal(new Date()), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{2}:\d{2}$/);
  assert.equal(await sha256Hex(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
