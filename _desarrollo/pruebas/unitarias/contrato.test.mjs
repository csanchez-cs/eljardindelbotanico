import test from "node:test";
import assert from "node:assert/strict";
import { construirViajero, estadoVacio, normalizarContacto, validar } from "../../../checkin/js/reglas.js";
import { construirJSON, serializarFicha } from "../../../checkin/js/ficha.js";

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
