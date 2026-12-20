// Registro de viajeros · PDF individual A4 (jsPDF, en el navegador).
//
// No incluye secretos (token de subida, clave, firma de la invitación) ni
// campos internos. La firma va siempre en la misma página que un bloque
// con la identificación del parte, y cada página lleva la identificación
// en la cabecera.

import { LIMITES } from "./reglas.js";

export const MAX_PAGINAS = 8;
const A4 = { ancho: 210, alto: 297 };
const MARGEN = 18;
const CABECERA = 26; // espacio reservado arriba en cada página
const PIE = 18;
const COLOR_TINTA = [34, 38, 30];
const COLOR_GRIS = [90, 95, 80];
const COLOR_BOSQUE = [30, 42, 29];
const COLOR_LINEA = [222, 212, 193];

export const SEXO_TEXTO = Object.freeze({ H: "Hombre", M: "Mujer", O: "Otro", "": "No consta" });
export const DOCUMENTO_TEXTO = Object.freeze({
  NIF: "DNI español (NIF)", NIE: "NIE (TIE)", PAS: "Pasaporte", OTRO: "Otro documento", "": "Sin documento (menor de 14 años)",
});

export function fechaLegible(civil) {
  const [a, m, d] = civil.split("-");
  return `${d}/${m}/${a}`;
}

/** «13/12/2026, 22:33:39 (UTC+01:00)» a partir de createdAt, sin reinterpretarlo. */
export function instanteLegible(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
  if (!m) return iso;
  const zona = m[7] === "Z" ? "UTC" : `UTC${m[7]}`;
  return `${m[3]}/${m[2]}/${m[1]}, ${m[4]}:${m[5]}:${m[6]} (${zona})`;
}

/**
 * Genera el PDF y devuelve sus bytes.
 * d: { invitacion, submissionId, createdAt, viajero, signatureStatus, issues,
 *      privacyVersion, firmaPNG (data URL o null), nombrePais(codigo),
 *      parentescoTexto(codigo), alojamiento, demostracion }
 */
export function generarPDF(JsPDF, fuentes, d) {
  const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS("DejaVuSans-latin.ttf", fuentes.normal);
  doc.addFont("DejaVuSans-latin.ttf", "DejaVu", "normal");
  doc.addFileToVFS("DejaVuSans-Bold-latin.ttf", fuentes.negrita);
  doc.addFont("DejaVuSans-Bold-latin.ttf", "DejaVu", "bold");
  doc.setProperties({
    title: `Parte de viajero ${d.submissionId}`,
    subject: "Registro de viajeros",
    creator: d.alojamiento.nombre,
  });

  const v = d.viajero;
  const anchoUtil = A4.ancho - 2 * MARGEN;
  const limiteInferior = A4.alto - PIE - 4;
  let y = CABECERA + 6;

  const fuente = (estilo, tam, color = COLOR_TINTA) => {
    doc.setFont("DejaVu", estilo);
    doc.setFontSize(tam);
    doc.setTextColor(...color);
  };
  const saltoSiHaceFalta = (alto) => {
    if (y + alto > limiteInferior) {
      doc.addPage();
      y = CABECERA + 6;
    }
  };
  const titulo = (texto) => {
    saltoSiHaceFalta(14);
    y += 3;
    fuente("bold", 11.5, COLOR_BOSQUE);
    doc.text(texto, MARGEN, y);
    y += 2;
    doc.setDrawColor(...COLOR_LINEA);
    doc.setLineWidth(0.3);
    doc.line(MARGEN, y, MARGEN + anchoUtil, y);
    y += 5;
  };
  const anchoEtiqueta = 52;
  const fila = (etiqueta, valor) => {
    fuente("normal", 10);
    const lineas = doc.splitTextToSize(valor === "" ? "—" : valor, anchoUtil - anchoEtiqueta);
    const alto = Math.max(1, lineas.length) * 4.5 + 1.3;
    saltoSiHaceFalta(alto);
    fuente("normal", 9, COLOR_GRIS);
    doc.text(doc.splitTextToSize(etiqueta, anchoEtiqueta - 3), MARGEN, y);
    fuente("normal", 10);
    doc.text(lineas, MARGEN + anchoEtiqueta, y);
    y += alto;
  };
  const parrafo = (texto, tam = 9.5, color = COLOR_TINTA) => {
    fuente("normal", tam, color);
    const lineas = doc.splitTextToSize(texto, anchoUtil);
    const alto = lineas.length * (tam * 0.47) + 1.5;
    saltoSiHaceFalta(alto);
    doc.text(lineas, MARGEN, y);
    y += alto;
  };

  // ---------- Contenido
  fuente("bold", 16, COLOR_BOSQUE);
  doc.text("Parte de entrada de viajeros · Ficha individual", MARGEN, y);
  y += 7;
  if (d.demostracion) {
    fuente("bold", 10.5, [176, 85, 47]);
    doc.text("PRUEBA CON DATOS FICTICIOS. NO ES UN PARTE REAL.", MARGEN, y);
    y += 6;
  }

  titulo("Identificación del parte");
  fila("Establecimiento", `${d.alojamiento.nombre}, ${d.alojamiento.lugar}`);
  fila("Identificador de la ficha", d.submissionId);
  fila("Reserva", `${d.invitacion.reservationId} (invitación n.º ${d.invitacion.invitationVersion})`);
  fila("Entrada", fechaLegible(d.invitacion.entrada));
  fila("Salida", fechaLegible(d.invitacion.salida));
  fila("Creada", `${instanteLegible(d.createdAt)}, según el reloj del dispositivo`);

  titulo("Datos del viajero");
  fila("Nombre", v.nombre);
  fila("Primer apellido", v.apellido1);
  fila("Segundo apellido", v.apellido2);
  fila("Fecha de nacimiento", fechaLegible(v.fechaNacimiento));
  fila("Nacionalidad", `${d.nombrePais(v.nacionalidad)} (${v.nacionalidad})`);
  fila("Sexo", SEXO_TEXTO[v.sexo]);
  fila("Documento", DOCUMENTO_TEXTO[v.tipoDocumento]);
  if (v.tipoDocumento) fila("Número de documento", v.numeroDocumento);
  if (v.soporteDocumento) fila("Número de soporte", v.soporteDocumento);
  fila("País de residencia", `${d.nombrePais(v.pais)} (${v.pais})`);
  fila("Dirección", v.direccion);
  fila("Municipio", v.municipio);
  fila("Código postal", v.codigoPostal || "Sin código postal (pendiente de revisión)");
  fila("Contacto", v.contacto);
  if (v.parentesco) fila("Parentesco", `${d.parentescoTexto(v.parentesco)} (${v.parentesco})`);
  if (v.acompanante) fila("Adulto responsable", v.acompanante);

  if (d.issues.length) {
    titulo("Incidencias");
    parrafo("SIN_CP: domicilio en el extranjero sin código postal. Pendiente de revisión por el alojamiento antes de comunicar el parte.");
  }

  // ---------- Firma (bloque indivisible con la identificación)
  const firmado = d.signatureStatus === "signed";
  const altoBloque = firmado ? 78 : 44;
  if (y + altoBloque > limiteInferior) {
    doc.addPage();
    y = CABECERA + 6;
  }
  titulo(firmado ? "Firma del viajero" : "Datos aportados por el adulto responsable");
  fuente("normal", 9, COLOR_GRIS);
  doc.text(doc.splitTextToSize(
    `Parte ${d.submissionId} · ${v.nombre} ${v.apellido1} ${v.apellido2}`.trim() +
    ` · Entrada ${fechaLegible(d.invitacion.entrada)}`, anchoUtil), MARGEN, y);
  y += 6;
  if (firmado) {
    parrafo("Con esta firma, la persona viajera confirma que los datos de este parte son correctos.");
    const caja = { x: MARGEN, y, w: 95, h: 38 };
    doc.setDrawColor(...COLOR_LINEA);
    doc.setLineWidth(0.4);
    doc.rect(caja.x, caja.y, caja.w, caja.h);
    // Mantener la proporción 5:2 del lienzo también dentro del margen.
    if (d.firmaPNG) doc.addImage(d.firmaPNG, "PNG", caja.x + 2, caja.y + 0.8, 91, 36.4, undefined, "FAST");
    y += caja.h + 5;
    fila("Firmado por", `${v.nombre} ${v.apellido1} ${v.apellido2}`.trim());
    fila("Fecha y hora", `${instanteLegible(d.createdAt)}, según el reloj del dispositivo`);
  } else {
    parrafo(`Menor de 14 años. Los datos los aporta el adulto responsable: ${v.acompanante.slice(0, LIMITES.acompanante)}. El menor no firma.`);
    fila("Fecha y hora", `${instanteLegible(d.createdAt)}, según el reloj del dispositivo`);
  }

  y += 2;
  parrafo(
    "La fecha y hora son las del dispositivo; la recepción la registra el servidor del alojamiento. " +
    "La huella SHA-256 que acompaña a este documento solo permite comprobar que el archivo no ha cambiado: " +
    "no acredita la identidad ni es un sello de tiempo ni una firma electrónica cualificada. " +
    `Aviso de privacidad: versión ${d.privacyVersion}.`,
    8.5, COLOR_GRIS,
  );

  // ---------- Cabecera y pie en todas las páginas
  const total = doc.getNumberOfPages();
  if (total < 1 || total > MAX_PAGINAS) throw new Error("PDF con demasiadas páginas");
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    fuente("bold", 11, COLOR_BOSQUE);
    doc.text(d.alojamiento.nombre, MARGEN, 13);
    fuente("normal", 8.5, COLOR_GRIS);
    doc.text(`Parte ${d.submissionId}`, A4.ancho - MARGEN, 13, { align: "right" });
    doc.text(`Reserva ${d.invitacion.reservationId} · Entrada ${fechaLegible(d.invitacion.entrada)}`, A4.ancho - MARGEN, 17.5, { align: "right" });
    if (d.demostracion) {
      fuente("bold", 8.5, [176, 85, 47]);
      doc.text("PRUEBA · DATOS FICTICIOS", MARGEN, 17.5);
    }
    doc.setDrawColor(...COLOR_LINEA);
    doc.line(MARGEN, 20.5, A4.ancho - MARGEN, 20.5);
    fuente("normal", 8, COLOR_GRIS);
    doc.text(`Página ${p} de ${total}`, A4.ancho - MARGEN, A4.alto - 10, { align: "right" });
    doc.text(`${d.alojamiento.nombre} · Registro de viajeros`, MARGEN, A4.alto - 10);
  }
  return quitarOpenAction(new Uint8Array(doc.output("arraybuffer")));
}

// jsPDF siempre escribe en el catálogo «/OpenAction [3 0 R /FitH null]»
// (vista inicial). Para entregar un PDF sin acciones, se sustituye por
// espacios del mismo tamaño: las posiciones de la tabla xref no cambian.
const OPEN_ACTION = "/OpenAction [3 0 R /FitH null]";
export function quitarOpenAction(bytes) {
  const patron = Array.from(OPEN_ACTION, (c) => c.charCodeAt(0));
  let encontrado = -1;
  for (let i = 0; i <= bytes.length - patron.length; i++) {
    let j = 0;
    while (j < patron.length && bytes[i + j] === patron[j]) j++;
    if (j === patron.length) {
      if (encontrado !== -1) throw new Error("PDF inesperado");
      encontrado = i;
    }
  }
  if (encontrado === -1) return bytes;
  bytes.fill(0x20, encontrado, encontrado + patron.length);
  return bytes;
}
