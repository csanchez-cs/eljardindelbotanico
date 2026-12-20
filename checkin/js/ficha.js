// Registro de viajeros · JSON de la ficha (contrato cerrado, versión 1).
// El esquema formal está en checkin/esquema/ficha-v1.schema.json; esta
// función lo replica sin dependencias y añade las reglas cruzadas.

import { esFechaCivil, esObjetoPlano, instanteAMs } from "./invitacion.js";
import { edadEn, longitud } from "./reglas.js";

export const MAX_JSON = 32 * 1024;
export const MAX_PDF = 5 * 1024 * 1024;

const CLAVES = ["schemaVersion", "reservationId", "submissionId", "invitationVersion", "entrada", "salida",
  "createdAt", "viajero", "privacyVersion", "signatureStatus", "issues", "pdf"];
export const CLAVES_VIAJERO = Object.freeze(["nombre", "apellido1", "apellido2", "fechaNacimiento", "nacionalidad",
  "sexo", "tipoDocumento", "numeroDocumento", "soporteDocumento", "pais", "direccion", "municipio",
  "codigoPostal", "contacto", "parentesco", "acompanante"]);

const HEX32 = /^[0-9a-f]{32}$/;

export function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 16 bytes aleatorios de crypto.getRandomValues → 32 hexadecimales. */
export function nuevoSubmissionId(cripto = globalThis.crypto) {
  return hex(cripto.getRandomValues(new Uint8Array(16)));
}

export async function sha256Hex(bytes, sutil = globalThis.crypto.subtle) {
  return hex(new Uint8Array(await sutil.digest("SHA-256", bytes)));
}

/** Fecha y hora local del dispositivo en ISO 8601 con desplazamiento. */
export function instanteLocal(fecha = new Date()) {
  const p = (n, l = 2) => String(n).padStart(l, "0");
  const off = -fecha.getTimezoneOffset();
  const signo = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return `${p(fecha.getFullYear(), 4)}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}T${p(fecha.getHours())}:${p(fecha.getMinutes())}:${p(fecha.getSeconds())}.${p(fecha.getMilliseconds(), 3)}${signo}${p(Math.floor(abs / 60))}:${p(abs % 60)}`;
}

/** Objeto JSON en el orden del contrato. */
export function construirJSON({ invitacion, submissionId, createdAt, viajero, privacyVersion, signatureStatus, issues, sha256 }) {
  const v = {};
  for (const k of CLAVES_VIAJERO) v[k] = viajero[k];
  return {
    schemaVersion: 1,
    reservationId: invitacion.reservationId,
    submissionId,
    invitationVersion: invitacion.invitationVersion,
    entrada: invitacion.entrada,
    salida: invitacion.salida,
    createdAt,
    viajero: v,
    privacyVersion,
    signatureStatus,
    issues: [...issues],
    pdf: { name: `${submissionId}.pdf`, sha256 },
  };
}

function exactamente(obj, claves) {
  if (!esObjetoPlano(obj)) return false;
  const k = Object.keys(obj);
  return k.length === claves.length && claves.every((c) => Object.prototype.hasOwnProperty.call(obj, c));
}

const cadena = (v, min, max) => typeof v === "string" && longitud(v) >= min && longitud(v) <= max;

/** Lista de errores del contrato (vacía si el objeto es válido). */
export function erroresFicha(o) {
  const e = [];
  if (!exactamente(o, CLAVES)) return ["claves de primer nivel"];
  if (o.schemaVersion !== 1) e.push("schemaVersion");
  if (typeof o.reservationId !== "string" || !HEX32.test(o.reservationId)) e.push("reservationId");
  if (typeof o.submissionId !== "string" || !HEX32.test(o.submissionId)) e.push("submissionId");
  if (!Number.isSafeInteger(o.invitationVersion) || o.invitationVersion < 1) e.push("invitationVersion");
  if (!esFechaCivil(o.entrada)) e.push("entrada");
  if (!esFechaCivil(o.salida) || !(o.entrada < o.salida)) e.push("salida");
  if (typeof o.createdAt !== "string" || !/:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/.test(o.createdAt) || instanteAMs(o.createdAt) === null) e.push("createdAt");
  if (!cadena(o.privacyVersion, 1, 64)) e.push("privacyVersion");
  if (o.signatureStatus !== "signed" && o.signatureStatus !== "adult_reported") e.push("signatureStatus");
  if (!Array.isArray(o.issues) || o.issues.length > 1 || o.issues.some((i) => i !== "SIN_CP")) e.push("issues");
  if (!exactamente(o.pdf, ["name", "sha256"]) || o.pdf.name !== `${o.submissionId}.pdf` ||
      typeof o.pdf.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(o.pdf.sha256)) e.push("pdf");

  const v = o.viajero;
  if (!exactamente(v, CLAVES_VIAJERO) || CLAVES_VIAJERO.some((k) => typeof v[k] !== "string")) {
    e.push("viajero");
    return e;
  }
  if (!cadena(v.nombre, 1, 50)) e.push("viajero.nombre");
  if (!cadena(v.apellido1, 1, 50)) e.push("viajero.apellido1");
  if (!cadena(v.apellido2, 0, 50)) e.push("viajero.apellido2");
  if (!esFechaCivil(v.fechaNacimiento) || v.fechaNacimiento > o.entrada) e.push("viajero.fechaNacimiento");
  if (!/^[A-Z]{3}$/.test(v.nacionalidad)) e.push("viajero.nacionalidad");
  if (!/^[A-Z]{3}$/.test(v.pais)) e.push("viajero.pais");
  if (!["H", "M", "O", ""].includes(v.sexo)) e.push("viajero.sexo");
  if (!["NIF", "NIE", "PAS", "OTRO", ""].includes(v.tipoDocumento)) e.push("viajero.tipoDocumento");
  if (!/^[A-Z0-9]{0,15}$/.test(v.numeroDocumento) || (v.tipoDocumento === "") !== (v.numeroDocumento === "")) e.push("viajero.numeroDocumento");
  const conSoporte = v.tipoDocumento === "NIF" || v.tipoDocumento === "NIE";
  if (conSoporte ? !/^[A-Z0-9]{9}$/.test(v.soporteDocumento) : v.soporteDocumento !== "") e.push("viajero.soporteDocumento");
  if (v.tipoDocumento === "NIF" && v.apellido2 === "") e.push("viajero.apellido2");
  if (!cadena(v.direccion, 1, 100)) e.push("viajero.direccion");
  if (!cadena(v.municipio, 1, 100)) e.push("viajero.municipio");
  if (!cadena(v.codigoPostal, 0, 20) || !/^([A-Z0-9]([A-Z0-9 -]*[A-Z0-9])?)?$/.test(v.codigoPostal)) e.push("viajero.codigoPostal");
  const sinCp = Array.isArray(o.issues) && o.issues.includes("SIN_CP");
  if (sinCp !== (v.codigoPostal === "") || (sinCp && v.pais === "ESP")) e.push("viajero.codigoPostal/issues");
  if (!cadena(v.contacto, 1, 250)) e.push("viajero.contacto");
  if (!["PM", "HJ", "AB", "NI", "HR", "TI", "SB", "TU", "OT", ""].includes(v.parentesco)) e.push("viajero.parentesco");
  if (!cadena(v.acompanante, 0, 200)) e.push("viajero.acompanante");

  const edad = esFechaCivil(v.fechaNacimiento) && esFechaCivil(o.entrada) ? edadEn(v.fechaNacimiento, o.entrada) : null;
  if (edad !== null) {
    if (edad < 0 || edad > 125) e.push("viajero.fechaNacimiento");
    if (o.signatureStatus !== (edad >= 14 ? "signed" : "adult_reported")) e.push("signatureStatus/edad");
    if (edad >= 14 && v.tipoDocumento === "") e.push("viajero.tipoDocumento/edad");
    if (edad < 18 && (v.parentesco === "" || v.acompanante === "")) e.push("viajero.parentesco/menor");
    if (edad >= 18 && v.acompanante !== "") e.push("viajero.acompanante/adulto");
  }
  return e;
}

/** Serializa y comprueba tamaño. Lanza si el contrato no se cumple. */
export function serializarFicha(obj) {
  const errores = erroresFicha(obj);
  if (errores.length) throw new Error("Ficha no válida: " + errores.join(", "));
  const bytes = new TextEncoder().encode(JSON.stringify(obj, null, 2) + "\n");
  if (bytes.length > MAX_JSON) throw new Error("Ficha demasiado grande");
  return bytes;
}
