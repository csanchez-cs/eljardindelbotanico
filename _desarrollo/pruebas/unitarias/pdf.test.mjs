import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { generarPDF, instanteLegible } from "../../../checkin/js/pdf.js";

const require = createRequire(import.meta.url);
const { jsPDF } = require("jspdf");
const fuente = (n) => readFileSync(new URL(`../../../checkin/vendor/dejavu/${n}`, import.meta.url)).toString("base64");
const FUENTES = { normal: fuente("DejaVuSans-latin.ttf"), negrita: fuente("DejaVuSans-Bold-latin.ttf") };

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC"; // PNG 1×1 RGB

function datos(viajero = {}, extra = {}) {
  return {
    invitacion: { reservationId: "2c1f0042883e92149a678eb828e4a33c", invitationVersion: 1, entrada: "2035-05-12", salida: "2035-05-14", uploadToken: "SoloPruebas10000000" },
    submissionId: "0123456789abcdef0123456789abcdef", createdAt: "2026-12-13T22:33:39.857+01:00",
    viajero: { nombre: "Łukasz", apellido1: "Ñúñez-Çağlar", apellido2: "O’Brien", fechaNacimiento: "1980-02-29", nacionalidad: "POL", sexo: "H", tipoDocumento: "PAS", numeroDocumento: "DEMO1", soporteDocumento: "", pais: "ESP", direccion: "Calle Ficticia 1", municipio: "Almonte", codigoPostal: "21730", contacto: "a@example.test", parentesco: "", acompanante: "", ...viajero },
    signatureStatus: "signed", issues: [], privacyVersion: "test", firmaPNG: PNG,
    nombrePais: (c) => ({ POL: "Polonia", ESP: "España" })[c] || c, parentescoTexto: (c) => c,
    alojamiento: { nombre: "El Jardín del Botánico", lugar: "Hinojos (Huelva)" }, demostracion: false, ...extra,
  };
}

function inspeccionar(bytes) {
  const t = Buffer.from(bytes).toString("latin1");
  return {
    paginas: (t.match(/\/Type \/Page[^s]/g) || []).length,
    imagenes: (t.match(/\/Subtype \/Image/g) || []).length,
    prohibidos: ["/OpenAction", "/JavaScript", "/JS ", "/Encrypt", "/EmbeddedFile", "/Launch", "/AA ", "/URI"].filter((k) => t.includes(k)),
    texto: t,
  };
}

function textoPdf(bytes) {
  try {
    const dir = mkdtempSync(join(tmpdir(), "pdf-"));
    writeFileSync(join(dir, "a.pdf"), bytes);
    return execFileSync("pdftotext", ["-layout", join(dir, "a.pdf"), "-"]).toString("utf8");
  } catch {
    return null; // pdftotext no instalado: se omite la comprobación de texto
  }
}

test("PDF A4 de una ficha firmada: sin acciones ni secretos, con caracteres legibles", (t) => {
  const pdf = generarPDF(jsPDF, FUENTES, datos());
  const i = inspeccionar(pdf);
  assert.ok(pdf.length < 5 * 1024 * 1024);
  assert.deepEqual(i.prohibidos, []);
  assert.equal(i.imagenes, 1);
  assert.ok(i.paginas >= 1 && i.paginas <= 8);
  assert.ok(!i.texto.includes("SoloPruebas"));
  assert.match(i.texto, /\/MediaBox \[0 0 595\.27\d* 841\.8\d*\]/); // A4 en puntos
  const texto = textoPdf(pdf);
  if (texto === null) return t.skip("pdftotext no disponible");
  for (const s of ["Łukasz", "Ñúñez-Çağlar", "O’Brien", "El Jardín del Botánico", "0123456789abcdef0123456789abcdef", "13/12/2026, 22:33:39 (UTC+01:00)", "Firma del viajero"]) {
    assert.ok(texto.includes(s), s);
  }
  assert.ok(!texto.includes("SoloPruebas"));
});

test("menor de 14: sin imagen de firma y con el adulto que aporta los datos", (t) => {
  const pdf = generarPDF(jsPDF, FUENTES, datos({ fechaNacimiento: "2025-01-01", tipoDocumento: "", numeroDocumento: "", parentesco: "HJ", acompanante: "Ana Ficticia" }, { signatureStatus: "adult_reported", firmaPNG: null }));
  assert.equal(inspeccionar(pdf).imagenes, 0);
  const texto = textoPdf(pdf);
  if (texto === null) return t.skip("pdftotext no disponible");
  assert.ok(texto.includes("Ana Ficticia"));
  assert.ok(texto.includes("El menor no firma"));
});

test("textos largos: varias páginas como máximo 8 y la firma con la identificación del parte", (t) => {
  const largo = (s, n) => (s + " ").repeat(50).slice(0, n).trim();
  const pdf = generarPDF(jsPDF, FUENTES, datos({
    nombre: largo("Maximiliana", 50), apellido1: largo("Ñúñez", 50), apellido2: largo("Łukasiewicz", 50),
    direccion: largo("Avenidadelosalmendrosfloridos", 100), municipio: largo("Villanueva de la Cañada", 100), acompanante: "",
  }, { issues: ["SIN_CP"], demostracion: true }));
  const i = inspeccionar(pdf);
  assert.ok(i.paginas >= 1 && i.paginas <= 8);
  const texto = textoPdf(pdf);
  if (texto === null) return t.skip("pdftotext no disponible");
  const paginas = texto.split("\f").filter((p) => p.trim());
  const conFirma = paginas.find((p) => p.includes("Firma del viajero"));
  assert.ok(conFirma, "la firma está en alguna página");
  assert.ok(conFirma.includes("Parte 0123456789abcdef0123456789abcdef"), "identificación junto a la firma");
  for (const p of paginas) assert.ok(p.includes("Parte 0123456789abcdef0123456789abcdef"), "cabecera en cada página");
  assert.ok(texto.includes("SIN_CP"));
  assert.ok(texto.includes("PRUEBA CON DATOS FICTICIOS"));
});

test("formato legible de la hora del dispositivo", () => {
  assert.equal(instanteLegible("2026-12-13T22:33:39.857+01:00"), "13/12/2026, 22:33:39 (UTC+01:00)");
  assert.equal(instanteLegible("2026-12-13T21:33:39Z"), "13/12/2026, 21:33:39 (UTC)");
});
