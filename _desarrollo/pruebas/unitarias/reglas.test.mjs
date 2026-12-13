import { test } from "node:test";
import assert from "node:assert/strict";
import {
  construirViajero, edadEn, errorCodigoPostal, errorDocumento, estadoVacio, hoyEnMadrid, limpiarNoAplicables,
  normalizarContacto, normalizarDocumento, normalizarTexto, tramoEdad, validar,
} from "../../../checkin/js/reglas.js";
import { CODIGOS_PAIS, buscarPaises } from "../../../checkin/js/selector-pais.js";

test("edad en fecha civil, incluido el 29 de febrero", () => {
  assert.equal(edadEn("2021-05-12", "2035-05-12"), 14);
  assert.equal(edadEn("2021-05-13", "2035-05-12"), 13);
  assert.equal(edadEn("2021-05-11", "2035-05-12"), 14);
  assert.equal(edadEn("2012-02-29", "2026-02-28"), 13);
  assert.equal(edadEn("2012-02-29", "2026-03-01"), 14);
  assert.equal(edadEn("2012-02-29", "2028-02-29"), 16);
  assert.equal(edadEn("2008-02-29", "2026-02-28"), 17);
  assert.equal(edadEn("2008-02-29", "2026-03-01"), 18);
  assert.equal(edadEn("2012-02-30", "2026-03-01"), null);
  assert.deepEqual([0, 13, 14, 17, 18, 90].map(tramoEdad), ["menor14", "menor14", "menor", "menor", "adulto", "adulto"]);
});

test("hoy en Europe/Madrid alrededor de medianoche", () => {
  assert.equal(hoyEnMadrid(new Date("2026-12-31T22:59:59Z")), "2026-12-31");
  assert.equal(hoyEnMadrid(new Date("2026-12-31T23:00:00Z")), "2027-01-01");
  assert.equal(hoyEnMadrid(new Date("2026-06-30T22:00:00Z")), "2026-07-01"); // horario de verano
});

test("DNI y NIE: módulo 23", () => {
  assert.equal(errorDocumento("NIF", "12345678Z"), null);
  assert.equal(errorDocumento("NIF", "00000000T"), null);
  assert.equal(errorDocumento("NIF", "12345678A"), "letra");
  assert.equal(errorDocumento("NIF", "X1234567L"), "formato-nif");
  assert.equal(errorDocumento("NIE", "X1234567L"), null);
  assert.equal(errorDocumento("NIE", "Y1234567X"), null);
  assert.equal(errorDocumento("NIE", "Z1234567R"), null);
  assert.equal(errorDocumento("NIE", "Z1234567S"), "letra");
  assert.equal(errorDocumento("PAS", "A".repeat(15)), null);
  assert.equal(errorDocumento("PAS", "A".repeat(16)), "formato-otro");
  assert.equal(normalizarDocumento(" 12.345.678-z "), "12345678Z");
  assert.equal(normalizarDocumento("ｘ１２３"), "X123"); // anchura completa
});

test("códigos postales", () => {
  assert.equal(errorCodigoPostal("ESP", "21730"), null);
  assert.equal(errorCodigoPostal("ESP", "52001"), null);
  assert.equal(errorCodigoPostal("ESP", "53001"), "provincia");
  assert.equal(errorCodigoPostal("ESP", "00001"), "provincia");
  assert.equal(errorCodigoPostal("ESP", "2173"), "formato-es");
  assert.equal(errorCodigoPostal("PRT", "0123-555"), null);
  assert.equal(errorCodigoPostal("GBR", "SW1A 1AA"), null);
  assert.equal(errorCodigoPostal("GBR", "SW1A_1AA"), "formato");
  assert.equal(errorCodigoPostal("GBR", "A".repeat(21)), "largo");
});

test("contacto", () => {
  assert.deepEqual(normalizarContacto("+34 600-00 00 00", "telefono"), { tipo: "telefono", valor: "+34600000000" });
  assert.equal(normalizarContacto("12345", "telefono"), null);
  assert.equal(normalizarContacto("1".repeat(20), "telefono"), null);
  assert.equal(normalizarContacto("++34600000000", "telefono"), null);
  assert.deepEqual(normalizarContacto(" a@example.test ", "email"), { tipo: "email", valor: "a@example.test" });
  for (const m of ["a@b", "a@@b.es", "a b@c.es", "a@b..es", ".a@b.es"]) assert.equal(normalizarContacto(m, "email"), null, m);
});

test("normalización de texto sin perder tildes, apóstrofos ni guiones", () => {
  assert.equal(normalizarTexto("  Maríá  José  "), "Maríá José".normalize("NFC"));
  assert.equal(normalizarTexto("O’Brien-López​"), "O’Brien-López");
  assert.equal(normalizarTexto("José"), "José");
  assert.equal(normalizarTexto("a\tb\nc"), "a b c");
});

function estadoAdulto() {
  return Object.assign(estadoVacio(), {
    nombre: "Prueba", apellido1: "Ensayo", nacDia: "15", nacMes: "3", nacAnio: "1980", nacionalidad: "PRT", sexo: "",
    tipoDocumento: "PAS", numeroDocumento: "demo1", pais: "PRT", direccion: "Calle de prueba", municipio: "Ficción",
    codigoPostal: "0123-555", tipoContacto: "email", contacto: "a@example.test", responsableMenor: "no",
  });
}
const ctx = { entrada: "2035-05-12", hoy: "2026-12-13", paises: CODIGOS_PAIS };

test("ficha de adulto: 16 claves y valores del ejemplo", () => {
  const e = estadoAdulto();
  assert.deepEqual(validar(e, ctx), {});
  const r = construirViajero(e, ctx.entrada);
  assert.deepEqual(r.viajero, {
    nombre: "Prueba", apellido1: "Ensayo", apellido2: "", fechaNacimiento: "1980-03-15", nacionalidad: "PRT", sexo: "",
    tipoDocumento: "PAS", numeroDocumento: "DEMO1", soporteDocumento: "", pais: "PRT", direccion: "Calle de prueba",
    municipio: "Ficción", codigoPostal: "0123-555", contacto: "a@example.test", parentesco: "", acompanante: "",
  });
  assert.equal(r.signatureStatus, "signed");
  assert.deepEqual(r.issues, []);
});

test("limpieza de valores que dejan de corresponder", () => {
  const e = Object.assign(estadoAdulto(), { tipoDocumento: "NIF", soporteDocumento: "BAA000589", responsableMenor: "si", parentesco: "PM" });
  limpiarNoAplicables(e, ctx.entrada);
  e.tipoDocumento = "PAS";
  limpiarNoAplicables(e, ctx.entrada);
  assert.equal(e.soporteDocumento, "");
  e.responsableMenor = "no";
  limpiarNoAplicables(e, ctx.entrada);
  assert.equal(e.parentesco, "");
  // Pasa a menor de 14 sin documento
  Object.assign(e, { nacAnio: "2025", sinDocumento: true, acompNombre: "Ana", acompApellido: "Ficticia", parentesco: "HJ" });
  limpiarNoAplicables(e, ctx.entrada);
  assert.equal(e.tipoDocumento, "");
  assert.equal(e.numeroDocumento, "");
  assert.equal(e.responsableMenor, "");
  const r = construirViajero(e, ctx.entrada);
  assert.equal(r.signatureStatus, "adult_reported");
  assert.equal(r.viajero.acompanante, "Ana Ficticia");
  // Vuelve a adulto: se vacían el adulto responsable y el parentesco (cambia de sentido)
  e.nacAnio = "1980";
  limpiarNoAplicables(e, ctx.entrada);
  assert.equal(e.sinDocumento, false);
  assert.equal(e.acompNombre, "");
  assert.equal(e.parentesco, "");
});

test("residencia en el extranjero sin código postal → SIN_CP; en España no se admite", () => {
  const e = Object.assign(estadoAdulto(), { codigoPostal: "", sinCodigoPostal: true });
  assert.deepEqual(validar(e, ctx), {});
  const r = construirViajero(e, ctx.entrada);
  assert.deepEqual(r.issues, ["SIN_CP"]);
  assert.equal(r.viajero.codigoPostal, "");
  e.pais = "ESP";
  limpiarNoAplicables(e, ctx.entrada);
  assert.equal(e.sinCodigoPostal, false);
  assert.ok(validar(e, ctx).codigoPostal);
});

test("límites de longitud y alfabeto", () => {
  const e = Object.assign(estadoAdulto(), { nombre: "A".repeat(51), direccion: "x".repeat(101), apellido1: "Иванов" });
  const err = validar(e, ctx);
  assert.match(err.nombre, /50/);
  assert.match(err.direccion, /100/);
  assert.ok(err.apellido1);
  const ok = Object.assign(estadoAdulto(), { nombre: "Łukasz Ñúñez-Çağlar", apellido1: "O’Brien", apellido2: "d'Ors" });
  assert.deepEqual(validar(ok, ctx), {});
});

test("menor: aclaración solo con «Otra relación» y acompañante ≤ 200", () => {
  const e = Object.assign(estadoAdulto(), { nacAnio: "2019", responsableMenor: "", acompNombre: "Ana", acompApellido: "Ficticia", parentesco: "OT", aclaracion: "" });
  limpiarNoAplicables(e, ctx.entrada);
  assert.ok(validar(e, ctx).aclaracion);
  e.aclaracion = "amiga de la familia";
  assert.deepEqual(validar(e, ctx), {});
  assert.equal(construirViajero(e, ctx.entrada).viajero.acompanante, "Ana Ficticia (amiga de la familia)");
  e.parentesco = "TI";
  limpiarNoAplicables(e, ctx.entrada);
  assert.equal(e.aclaracion, "");
});

test("buscador de países", () => {
  assert.equal(buscarPaises("")[0].c, "ESP");
  assert.equal(buscarPaises("peru")[0].c, "PER");
  assert.equal(buscarPaises("eeuu")[0].c, "USA");
  assert.ok(CODIGOS_PAIS.has("PRT") && CODIGOS_PAIS.size === 249 && !CODIGOS_PAIS.has("XKK"));
});
