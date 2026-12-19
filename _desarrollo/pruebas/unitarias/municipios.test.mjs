import test from "node:test";
import assert from "node:assert/strict";
import { catalogo } from "../../../checkin/js/catalogo-ine.js";
import { buscarMunicipios, municipioINE } from "../../../checkin/js/municipios.js";
import { estadoVacio, validar, construirViajero } from "../../../checkin/js/reglas.js";
import { CLAVES_VIAJERO } from "../../../checkin/js/ficha.js";

const opciones = { entrada: "2027-01-08", hoy: "2026-12-20", paises: new Set(["ESP", "PRT"]), paso: 2 };
const estado = { ...estadoVacio(), pais: "ESP", nacionalidad: "PRT", municipio: "hinojos",
  codigoPostal: "21740", direccion: "Calle de prueba", tipoContacto: "email", contacto: "a@example.test" };

test("Cada denominación del catálogo remite a su código y genera un nombre unívoco", () => {
  assert.equal(new Set(catalogo.map(([id]) => id)).size, 8132);
  for (const [id, nombre] of catalogo) {
    const cp = id.slice(0, 2) + "001";
    for (const variante of nombre.split("/")) {
      const m = municipioINE(cp, variante);
      assert.equal(m?.id, id, nombre);
      assert.equal(municipioINE(cp, m.nombre)?.id, id);
    }
  }
});

test("Provincia, acentos, artículos y códigos con cero inicial", () => {
  assert.equal(municipioINE("21740", "Hinojos").id, "21040");
  assert.equal(municipioINE("41001", "Hinojos"), null);
  assert.equal(municipioINE("21001", "la palma del condado").id, "21054");
  assert.equal(municipioINE("01001", "AIARA").id, "01010");
  assert.ok(buscarMunicipios("29001", "MALAGA").some(m => m.nombre === "Málaga"));
  assert.deepEqual(buscarMunicipios("53001", ""), []);
  assert.ok(validar({ ...estado, municipio: "Inexistente" }, opciones).municipio);
});

test("La residencia determina el selector y se conservan las claves de ficha v1", () => {
  for (const [datos, nombre] of [[estado, "Hinojos"], [{ ...estado, pais: "PRT", nacionalidad: "ESP",
    municipio: "Lisboa", codigoPostal: "1000-001" }, "Lisboa"]]) {
    assert.deepEqual(validar(datos, opciones), {});
    const { viajero } = construirViajero(datos, opciones.entrada);
    assert.deepEqual(Object.keys(viajero).sort(), [...CLAVES_VIAJERO].sort());
    assert.equal(viajero.municipio, nombre);
  }
  const sinCP = { ...estado, pais: "PRT", municipio: "Lisboa", sinCodigoPostal: true, codigoPostal: "" };
  assert.deepEqual(construirViajero(sinCP, opciones.entrada).issues, ["SIN_CP"]);
});
