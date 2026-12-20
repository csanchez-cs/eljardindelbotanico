// Registro de viajeros · normalización, reglas de edad y validación.
// Módulo puro (sin DOM ni red) para poder probarlo en Node.
//
// Estas reglas reflejan la integración actual con el gestor del
// propietario (requisitos del programa). Las diferencias con la norma
// están documentadas en REGISTRO-VIAJEROS.md.

import { municipioINE, provincia } from "./municipios.js";
import { esFechaCivil } from "./invitacion.js";

export const LIMITES = Object.freeze({
  nombre: 50,
  apellido: 50,
  direccion: 100,
  municipio: 100,
  codigoPostal: 20,
  contacto: 250,
  acompanante: 200,
  aclaracion: 60,
});

export const PARENTESCOS = Object.freeze([
  ["PM", "Padre o madre"],
  ["HJ", "Hijo o hija"],
  ["AB", "Abuelo o abuela"],
  ["NI", "Nieto o nieta"],
  ["HR", "Hermano o hermana"],
  ["TI", "Tío o tía"],
  ["SB", "Sobrino o sobrina"],
  ["TU", "Tutor o tutora"],
  ["OT", "Otra relación"],
]);
const CODIGOS_PARENTESCO = new Set(PARENTESCOS.map(([c]) => c));

export const TIPOS_DOCUMENTO = Object.freeze([
  ["NIF", "DNI español"],
  ["NIE", "TIE o documento con NIE"],
  ["PAS", "Pasaporte"],
  ["OTRO", "Documento de identidad de otro país u otro documento admisible"],
]);

export const SEXOS = Object.freeze([
  ["H", "Hombre"],
  ["M", "Mujer"],
  ["O", "Otro"],
  ["", "No consta"],
]);

const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";

// ---------------------------------------------------------------- texto

/** NFC, sin caracteres de control ni invisibles, espacios colapsados. */
export function normalizarTexto(valor) {
  return String(valor ?? "")
    .normalize("NFC")
    .replace(/[​-‍⁠﻿]/g, "")
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

// Letras latinas (con tildes, diéresis, ñ, ç, ł, ø…), marcas combinantes,
// espacio, apóstrofos, guion y punto. La tipografía del PDF cubre el
// alfabeto latino extendido.
const RE_NOMBRE = /^[\p{Script=Latin}\p{M}' ’.\-]+$/u;
const RE_TEXTO_LIBRE = /^[\p{Script=Latin}\p{M}\p{Nd} '’‘.,;:ºª°/#()&+\-–—"«»“”]+$/u;

/** Longitud en caracteres Unicode (puntos de código), como JSON Schema. */
export function longitud(texto) {
  return [...texto].length;
}

export function normalizarDocumento(valor) {
  return String(valor ?? "").normalize("NFKC").toUpperCase().replace(/[\s.\-_/]/g, "");
}

export function normalizarCodigoPostal(valor) {
  return normalizarTexto(valor).toUpperCase();
}

/** Devuelve { tipo: "email"|"telefono", valor } normalizado o null si no es válido. */
export function normalizarContacto(valor, tipo) {
  const t = normalizarTexto(valor);
  if (!t) return null;
  if (tipo === "email") {
    if (longitud(t) > LIMITES.contacto) return null;
    if (!/^[^\s@"(),:;<>[\]\\]+@[^\s@"(),:;<>[\]\\]+\.[^\s@"(),:;<>[\]\\.]{2,}$/u.test(t)) return null;
    if (/\.\.|^\.|\.@|@\./.test(t)) return null;
    return { tipo: "email", valor: t };
  }
  const tel = t.replace(/[\s().\-/]/g, "");
  if (!/^\+?\d{6,19}$/.test(tel)) return null;
  return { tipo: "telefono", valor: tel };
}

// ---------------------------------------------------------------- fechas

/** Fecha civil de hoy en Europe/Madrid (AAAA-MM-DD). */
export function hoyEnMadrid(ahora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(ahora);
  const v = (t) => partes.find((p) => p.type === t).value;
  return `${v("year")}-${v("month")}-${v("day")}`;
}

/**
 * Años cumplidos en una fecha civil de referencia, comparando año, mes y
 * día (sin milisegundos ni UTC). Quien nació un 29 de febrero cumple años
 * el 1 de marzo en los años no bisiestos.
 */
export function edadEn(nacimiento, referencia) {
  if (!esFechaCivil(nacimiento) || !esFechaCivil(referencia)) return null;
  const [a1, m1, d1] = nacimiento.split("-").map(Number);
  const [a2, m2, d2] = referencia.split("-").map(Number);
  let edad = a2 - a1;
  if (m2 < m1 || (m2 === m1 && d2 < d1)) edad -= 1;
  return edad;
}

/** "menor14" (0–13), "menor" (14–17), "adulto" (18+) o null. */
export function tramoEdad(edad) {
  if (edad === null || edad < 0) return null;
  if (edad < 14) return "menor14";
  if (edad < 18) return "menor";
  return "adulto";
}

export function componerFecha(dia, mes, anio) {
  const d = String(dia ?? "").trim(), m = String(mes ?? "").trim(), a = String(anio ?? "").trim();
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(a)) return "";
  return `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

// ---------------------------------------------------------------- documentos

/** null si es válido; si no, un código de error. */
export function errorDocumento(tipo, numero) {
  if (!numero) return "vacio";
  if (tipo === "NIF") {
    if (!/^\d{8}[A-Z]$/.test(numero)) return "formato-nif";
    return LETRAS_DNI[Number(numero.slice(0, 8)) % 23] === numero[8] ? null : "letra";
  }
  if (tipo === "NIE") {
    if (!/^[XYZ]\d{7}[A-Z]$/.test(numero)) return "formato-nie";
    const n = Number("XYZ".indexOf(numero[0]) + numero.slice(1, 8));
    return LETRAS_DNI[n % 23] === numero[8] ? null : "letra";
  }
  if (tipo === "PAS" || tipo === "OTRO") {
    return /^[A-Z0-9]{1,15}$/.test(numero) ? null : "formato-otro";
  }
  return "tipo";
}

export function errorSoporte(soporte) {
  if (!soporte) return "vacio";
  return /^[A-Z0-9]{9}$/.test(soporte) ? null : "formato";
}

export function errorCodigoPostal(pais, cp) {
  if (!cp) return "vacio";
  if (pais === "ESP") {
    if (!/^\d{5}$/.test(cp)) return "formato-es";
    const prov = Number(cp.slice(0, 2));
    return prov >= 1 && prov <= 52 ? null : "provincia";
  }
  if (longitud(cp) > LIMITES.codigoPostal) return "largo";
  return /^[A-Z0-9](?:[A-Z0-9 -]*[A-Z0-9])?$/.test(cp) ? null : "formato";
}

// ---------------------------------------------------------------- estado

/** Estado vacío del formulario (valores tal como los escribe la persona). */
export function estadoVacio() {
  return {
    nombre: "", apellido1: "", apellido2: "",
    nacDia: "", nacMes: "", nacAnio: "",
    nacionalidad: "", sexo: null,
    sinDocumento: false, tipoDocumento: "", numeroDocumento: "", soporteDocumento: "",
    pais: "", direccion: "", municipio: "", codigoPostal: "", sinCodigoPostal: false,
    tipoContacto: "telefono", contacto: "",
    responsableMenor: "", parentesco: "",
    acompNombre: "", acompApellido: "", aclaracion: "",
    grupoRelacion: "", // interno: «menor» o «adulto» cuando se eligió el parentesco
  };
}

/** Contexto derivado: edad y tramo en la fecha de entrada. */
export function contexto(estado, entrada) {
  const fechaNacimiento = componerFecha(estado.nacDia, estado.nacMes, estado.nacAnio);
  const edad = esFechaCivil(fechaNacimiento) && fechaNacimiento <= entrada ? edadEn(fechaNacimiento, entrada) : null;
  return { fechaNacimiento, edad, tramo: tramoEdad(edad) };
}

/** Campos que se muestran (y se envían) con el estado actual. */
export function camposAplicables(estado, entrada) {
  const { tramo } = contexto(estado, entrada);
  const a = new Set([
    "nombre", "apellido1", "apellido2", "nacimiento", "nacionalidad", "sexo",
    "pais", "direccion", "municipio", "contacto",
  ]);
  const sinDoc = tramo === "menor14" && estado.sinDocumento;
  if (tramo === "menor14") a.add("sinDocumento");
  if (!sinDoc) {
    a.add("tipoDocumento");
    if (estado.tipoDocumento) a.add("numeroDocumento");
    if (estado.tipoDocumento === "NIF" || estado.tipoDocumento === "NIE") a.add("soporteDocumento");
  }
  const extranjero = estado.pais && estado.pais !== "ESP";
  if (extranjero) a.add("sinCodigoPostal");
  if (!(extranjero && estado.sinCodigoPostal)) a.add("codigoPostal");
  if (tramo === "menor14" || tramo === "menor") {
    a.add("acompanante");
    a.add("parentesco");
    if (estado.parentesco === "OT") a.add("aclaracion");
  } else if (tramo === "adulto") {
    a.add("responsableMenor");
    if (estado.responsableMenor === "si") a.add("parentesco");
  }
  return a;
}

/**
 * Elimina los valores que han dejado de corresponder. Devuelve la lista
 * de campos vaciados (la página la usa para limpiar los controles).
 */
export function limpiarNoAplicables(estado, entrada) {
  const vaciados = [];
  // El parentesco se lee en sentidos opuestos en la ficha del menor y en la
  // del adulto: si cambia el tramo de edad, la respuesta deja de valer.
  const { tramo } = contexto(estado, entrada);
  const grupo = tramo === "adulto" ? "adulto" : tramo ? "menor" : "";
  if (estado.parentesco && estado.grupoRelacion && estado.grupoRelacion !== grupo) {
    estado.parentesco = "";
    estado.aclaracion = "";
    vaciados.push("parentesco");
  }
  estado.grupoRelacion = estado.parentesco ? grupo : "";
  // Repetir hasta estabilizar: vaciar un campo puede ocultar otros.
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    const a = camposAplicables(estado, entrada);
    let cambio = false;
    const vaciar = (campo, valor) => {
      if (estado[campo] !== valor) {
        estado[campo] = valor;
        vaciados.push(campo);
        cambio = true;
      }
    };
    if (!a.has("sinDocumento")) vaciar("sinDocumento", false);
    if (!a.has("tipoDocumento")) vaciar("tipoDocumento", "");
    if (!a.has("numeroDocumento")) vaciar("numeroDocumento", "");
    if (!a.has("soporteDocumento")) vaciar("soporteDocumento", "");
    if (!a.has("sinCodigoPostal")) vaciar("sinCodigoPostal", false);
    if (!a.has("codigoPostal")) vaciar("codigoPostal", "");
    if (!a.has("acompanante")) { vaciar("acompNombre", ""); vaciar("acompApellido", ""); }
    if (!a.has("parentesco")) vaciar("parentesco", "");
    if (!a.has("aclaracion")) vaciar("aclaracion", "");
    if (!a.has("responsableMenor")) vaciar("responsableMenor", "");
    if (!cambio) break;
  }
  return vaciados;
}

// ---------------------------------------------------------------- validación

const MENSAJES = Object.freeze({
  requerido: "Este dato es obligatorio.",
  largo: (n) => `Escribe como máximo ${n} caracteres.`,
  nombre: "Escríbelo como en el documento, con letras del alfabeto latino.",
  texto: "Usa letras del alfabeto latino, números y signos habituales.",
});

function validarNombre(valor, max, obligatorio) {
  const t = normalizarTexto(valor);
  if (!t) return obligatorio ? MENSAJES.requerido : null;
  if (longitud(t) > max) return MENSAJES.largo(max);
  if (!RE_NOMBRE.test(t) || !/\p{L}/u.test(t)) return MENSAJES.nombre;
  return null;
}

function validarLibre(valor, max) {
  const t = normalizarTexto(valor);
  if (!t) return MENSAJES.requerido;
  if (longitud(t) > max) return MENSAJES.largo(max);
  if (!RE_TEXTO_LIBRE.test(t)) return MENSAJES.texto;
  return null;
}

/**
 * Valida un paso (1: identidad, 2: domicilio y contacto) o todos (0).
 * Devuelve un objeto { campo: mensaje } en el orden de la página.
 * paises: Set de códigos alfa-3 admitidos.
 */
export function validar(estado, { entrada, hoy, paises, paso = 0 }) {
  const e = {};
  const a = camposAplicables(estado, entrada);
  const ctx = contexto(estado, entrada);

  if (paso === 0 || paso === 1) {
    let m;
    if ((m = validarNombre(estado.nombre, LIMITES.nombre, true))) e.nombre = m;
    if ((m = validarNombre(estado.apellido1, LIMITES.apellido, true))) e.apellido1 = m;
    const exigeSegundo = estado.tipoDocumento === "NIF" && a.has("tipoDocumento");
    if ((m = validarNombre(estado.apellido2, LIMITES.apellido, exigeSegundo))) {
      e.apellido2 = m === MENSAJES.requerido
        ? "Con DNI español hace falta el segundo apellido. Si tu DNI no tiene segundo apellido, escríbenos y te ayudamos."
        : m;
    }
    const f = ctx.fechaNacimiento;
    if (!estado.nacDia && !estado.nacMes && !estado.nacAnio) e.nacimiento = "Indica la fecha de nacimiento.";
    else if (!esFechaCivil(f)) e.nacimiento = "Revisa la fecha: día, mes y año (cuatro cifras) deben formar una fecha real.";
    else if (f > hoy) e.nacimiento = "La fecha de nacimiento no puede ser futura.";
    else if (f > entrada) e.nacimiento = "La fecha de nacimiento no puede ser posterior a la entrada.";
    else if (ctx.edad > 125) e.nacimiento = "Revisa la fecha de nacimiento. La edad máxima admitida es 125 años."; 
    if (!paises.has(estado.nacionalidad)) e.nacionalidad = "Elige la nacionalidad en la lista.";
    if (estado.sexo === null || !SEXOS.some(([c]) => c === estado.sexo)) e.sexo = "Elige una opción. Si no consta, marca «No consta».";
    if (a.has("tipoDocumento")) {
      if (!TIPOS_DOCUMENTO.some(([c]) => c === estado.tipoDocumento)) {
        e.tipoDocumento = ctx.tramo === "menor14"
          ? "Elige el tipo de documento o marca «Menor de 14 años sin documento»."
          : "Elige el tipo de documento.";
      } else {
        const num = normalizarDocumento(estado.numeroDocumento);
        const err = errorDocumento(estado.tipoDocumento, num);
        if (err === "vacio") e.numeroDocumento = "Escribe el número del documento.";
        else if (err === "formato-nif") e.numeroDocumento = "El DNI tiene 8 cifras y una letra, por ejemplo 12345678Z.";
        else if (err === "formato-nie") e.numeroDocumento = "El NIE empieza por X, Y o Z, sigue con 7 cifras y termina en una letra.";
        else if (err === "letra") e.numeroDocumento = "La letra no corresponde a las cifras. Revisa el número.";
        else if (err === "formato-otro") e.numeroDocumento = "Escribe solo letras y números, como máximo 15.";
        if (a.has("soporteDocumento")) {
          const es = errorSoporte(normalizarDocumento(estado.soporteDocumento));
          if (es === "vacio") e.soporteDocumento = "Escribe el número de soporte (9 caracteres).";
          else if (es) e.soporteDocumento = "El número de soporte tiene 9 letras o cifras. No es el CAN de 6 cifras.";
        }
      }
    }
  }

  if (paso === 0 || paso === 2) {
    let m;
    if (!paises.has(estado.pais)) e.pais = "Elige el país de residencia en la lista.";
    if ((m = validarLibre(estado.direccion, LIMITES.direccion))) e.direccion = m;
    if (estado.pais === "ESP") {
      if (provincia(estado.codigoPostal) && !municipioINE(estado.codigoPostal, estado.municipio)) {
        e.municipio = "Elige un municipio de la provincia indicada por el código postal.";
      }
    } else if ((m = validarLibre(estado.municipio, LIMITES.municipio))) e.municipio = m;
    if (a.has("codigoPostal")) {
      const err = errorCodigoPostal(estado.pais, normalizarCodigoPostal(estado.codigoPostal));
      if (err === "vacio") {
        e.codigoPostal = estado.pais && estado.pais !== "ESP"
          ? "Escribe el código postal o marca que tu dirección no tiene."
          : "Escribe el código postal.";
      } else if (err === "formato-es") e.codigoPostal = "En España el código postal tiene 5 cifras.";
      else if (err === "provincia") e.codigoPostal = "Las dos primeras cifras deben estar entre 01 y 52.";
      else if (err === "largo") e.codigoPostal = MENSAJES.largo(LIMITES.codigoPostal);
      else if (err) e.codigoPostal = "Usa solo letras, números, espacios y guiones.";
    }
    if (!normalizarContacto(estado.contacto, estado.tipoContacto)) {
      e.contacto = estado.tipoContacto === "email"
        ? "Escribe un correo electrónico válido, por ejemplo nombre@dominio.es."
        : "Escribe un teléfono de 6 a 19 cifras; puedes empezar por +.";
    }
    if (a.has("acompanante")) {
      if ((m = validarNombre(estado.acompNombre, LIMITES.nombre, true))) e.acompNombre = m;
      if ((m = validarNombre(estado.acompApellido, LIMITES.apellido, true))) e.acompApellido = m;
    }
    if (a.has("responsableMenor") && estado.responsableMenor !== "si" && estado.responsableMenor !== "no") {
      e.responsableMenor = "Indica si viajas como responsable de algún menor.";
    }
    if (a.has("parentesco") && !CODIGOS_PARENTESCO.has(estado.parentesco)) e.parentesco = "Elige la relación.";
    if (a.has("aclaracion")) {
      const t = normalizarTexto(estado.aclaracion);
      if (!t) e.aclaracion = "Explica brevemente la relación.";
      else if (longitud(t) > LIMITES.aclaracion) e.aclaracion = MENSAJES.largo(LIMITES.aclaracion);
      else if (!RE_TEXTO_LIBRE.test(t)) e.aclaracion = MENSAJES.texto;
    }
    if (a.has("acompanante") && !e.acompNombre && !e.acompApellido && !e.aclaracion) {
      if (longitud(textoAcompanante(estado)) > LIMITES.acompanante) e.aclaracion = "El texto es demasiado largo; acórtalo.";
    }
  }
  return e;
}

function textoAcompanante(estado) {
  const base = `${normalizarTexto(estado.acompNombre)} ${normalizarTexto(estado.acompApellido)}`.trim();
  const acl = estado.parentesco === "OT" ? normalizarTexto(estado.aclaracion) : "";
  return acl ? `${base} (${acl})` : base;
}

/**
 * Construye el objeto `viajero` del contrato (16 claves, cadenas) y los
 * datos asociados. Requiere un estado ya validado.
 */
export function construirViajero(estado, entrada) {
  const a = camposAplicables(estado, entrada);
  const ctx = contexto(estado, entrada);
  const sinDoc = !a.has("tipoDocumento");
  const contacto = normalizarContacto(estado.contacto, estado.tipoContacto);
  const viajero = {
    nombre: normalizarTexto(estado.nombre),
    apellido1: normalizarTexto(estado.apellido1),
    apellido2: normalizarTexto(estado.apellido2),
    fechaNacimiento: ctx.fechaNacimiento,
    nacionalidad: estado.nacionalidad,
    sexo: estado.sexo ?? "",
    tipoDocumento: sinDoc ? "" : estado.tipoDocumento,
    numeroDocumento: sinDoc ? "" : normalizarDocumento(estado.numeroDocumento),
    soporteDocumento: a.has("soporteDocumento") ? normalizarDocumento(estado.soporteDocumento) : "",
    pais: estado.pais,
    direccion: normalizarTexto(estado.direccion),
    municipio: estado.pais === "ESP" ? municipioINE(estado.codigoPostal, estado.municipio).nombre
      : normalizarTexto(estado.municipio),
    codigoPostal: a.has("codigoPostal") ? normalizarCodigoPostal(estado.codigoPostal) : "",
    contacto: contacto ? contacto.valor : "",
    parentesco: a.has("parentesco") ? estado.parentesco : "",
    acompanante: a.has("acompanante") ? textoAcompanante(estado) : "",
  };
  const issues = a.has("codigoPostal") ? [] : ["SIN_CP"];
  const signatureStatus = ctx.edad !== null && ctx.edad >= 14 ? "signed" : "adult_reported";
  return { viajero, issues, signatureStatus, edad: ctx.edad, tramo: ctx.tramo };
}
