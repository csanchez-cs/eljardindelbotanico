// Registro de viajeros · lectura y verificación de invitaciones v1 y v2.
//
// Formato del fragmento: v1.<S>.<F> o v2.<S>.<F>
//   S = JSON UTF-8 en base64url sin relleno (datos de la invitación).
//   F = firma ECDSA P-256 / SHA-256 en base64url sin relleno: 64 bytes r‖s.
// Mensaje firmado: bytes UTF-8 del prefijo, el punto y el S original.
//
// Este módulo no hace peticiones de red: la clave pública se recibe ya
// cargada (por la página, desde el propio sitio).

export const LONGITUD_MAXIMA = 2048;

const RE_B64URL = /^[A-Za-z0-9_-]+$/;
const RE_KID = /^[0-9a-f]{24}$/;
const RE_RESERVA = /^[0-9a-f]{32}$/;
const RE_TOKEN = /^[A-Za-z0-9_-]{8,128}$/;
const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_INSTANTE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(\.\d{1,9})?)?(Z|([+-])(\d{2}):(\d{2}))$/;

const CLAVES_V1 = Object.freeze([
  "entrada", "env", "expiresAt", "invitationVersion", "kid",
  "reservationId", "salida", "uploadToken", "v",
]);
const CLAVES_V2 = Object.freeze([...CLAVES_V1, "privacidad"].sort());
const CLAVES_PRIVACIDAD = Object.freeze([
  "alojamiento", "contacto", "regimen", "registro_turistico", "responsable",
]);

function clavesExactas(obj, claves) {
  return esObjetoPlano(obj) && Object.keys(obj).length === claves.length &&
    claves.every((k) => Object.prototype.hasOwnProperty.call(obj, k));
}

function textoValido(s, min, max) {
  if (typeof s !== "string" || s !== s.trim() || s !== s.normalize("NFC")) return false;
  if (/[\p{Cc}\p{Cs}\p{Bidi_Control}\u2028\u2029<>]/u.test(s)) return false;
  const n = [...s].length;
  return n >= min && n <= max;
}

function privacidadValida(p) {
  return clavesExactas(p, CLAVES_PRIVACIDAD) &&
    textoValido(p.responsable, 1, 160) &&
    textoValido(p.contacto, 3, 254) && /^[^@\s]+@[^@.\s]+(?:\.[^@.\s]+)+$/u.test(p.contacto) &&
    textoValido(p.alojamiento, 1, 120) &&
    textoValido(p.registro_turistico, 1, 48) &&
    p.regimen === "no_profesional";
}

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Codifica bytes en base64url sin relleno. */
export function codificarB64url(bytes) {
  let s = "";
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    s += ALFABETO[(n >> 18) & 63] + ALFABETO[(n >> 12) & 63] + ALFABETO[(n >> 6) & 63] + ALFABETO[n & 63];
  }
  const resto = bytes.length - i;
  if (resto === 1) {
    const n = bytes[i] << 16;
    s += ALFABETO[(n >> 18) & 63] + ALFABETO[(n >> 12) & 63];
  } else if (resto === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    s += ALFABETO[(n >> 18) & 63] + ALFABETO[(n >> 12) & 63] + ALFABETO[(n >> 6) & 63];
  }
  return s;
}

/**
 * Decodifica base64url sin relleno de forma estricta y canónica.
 * Devuelve null ante segmentos vacíos, caracteres no admitidos, longitud
 * imposible o bits sobrantes distintos de cero (codificación no canónica).
 */
export function decodificarB64url(texto) {
  if (typeof texto !== "string" || texto.length === 0 || !RE_B64URL.test(texto)) return null;
  if (texto.length % 4 === 1) return null;
  const salida = new Uint8Array(Math.floor((texto.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let j = 0;
  for (const c of texto) {
    buffer = (buffer << 6) | ALFABETO.indexOf(c);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      salida[j++] = (buffer >> bits) & 0xff;
    }
  }
  if (bits > 0 && (buffer & ((1 << bits) - 1)) !== 0) return null;
  if (codificarB64url(salida) !== texto) return null;
  return salida;
}

export function esObjetoPlano(v) {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
}

function diasDelMes(anio, mes) {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/** true si el texto es una fecha civil real AAAA-MM-DD (año 1900–2999). */
export function esFechaCivil(texto) {
  if (typeof texto !== "string") return false;
  const m = RE_FECHA.exec(texto);
  if (!m) return false;
  const a = Number(m[1]), me = Number(m[2]), d = Number(m[3]);
  return a >= 1900 && a <= 2999 && me >= 1 && me <= 12 && d >= 1 && d <= diasDelMes(a, me);
}

/** Convierte un instante ISO 8601 con desplazamiento a milisegundos, o null. */
export function instanteAMs(texto) {
  if (typeof texto !== "string") return null;
  const m = RE_INSTANTE.exec(texto);
  if (!m) return null;
  const [a, me, d, h, mi] = [1, 2, 3, 4, 5].map((i) => Number(m[i]));
  const s = m[6] ? Number(m[6]) : 0;
  const ms = m[7] ? Math.floor(Number("0" + m[7]) * 1000) : 0;
  if (!esFechaCivil(`${m[1]}-${m[2]}-${m[3]}`) || h > 23 || mi > 59 || s > 59) return null;
  let desfase = 0;
  if (m[8] !== "Z") {
    const oh = Number(m[10]), om = Number(m[11]);
    if (oh > 23 || om > 59) return null;
    desfase = (m[9] === "+" ? 1 : -1) * (oh * 60 + om);
  }
  return Date.UTC(a, me - 1, d, h, mi, s, ms) - desfase * 60000;
}

/**
 * Análisis sintáctico del fragmento (sin verificar la firma).
 * Devuelve { ok: true, kid, datos, mensaje, firma } o { ok: false, motivo }.
 * motivo: "formato" (enlace ausente o no admitido).
 */
export function analizarFragmento(fragmento) {
  const mal = { ok: false, motivo: "formato" };
  if (typeof fragmento !== "string" || fragmento.length === 0 || fragmento.length > LONGITUD_MAXIMA) return mal;
  const partes = fragmento.split(".");
  if (partes.length !== 3) return mal;
  const [prefijo, s, f] = partes;
  if (prefijo !== "v1" && prefijo !== "v2") return mal;
  const bytesS = decodificarB64url(s);
  const firma = decodificarB64url(f);
  if (!bytesS || !firma || firma.length !== 64) return mal;
  if (bytesS.length >= 3 && bytesS[0] === 0xef && bytesS[1] === 0xbb && bytesS[2] === 0xbf) return mal;
  let datos;
  try {
    const texto = new TextDecoder("utf-8", { fatal: true }).decode(bytesS);
    datos = JSON.parse(texto);
    if (!esObjetoPlano(datos) || datos.v !== (prefijo === "v2" ? 2 : 1)) return mal;
    if (prefijo === "v2") {
      // Solo hay dos niveles de claves ASCII, disjuntos y ordenados. La
      // comparación también detecta duplicados que JSON.parse sobrescribe.
      if (JSON.stringify(datos, [...CLAVES_V2, ...CLAVES_PRIVACIDAD]) !== texto) return mal;
    } else {
      // v1 admite otros órdenes y espacios. Su objeto es plano: contar
      // separadores fuera de cadenas detecta duplicados sin recodificarlo.
      const separadores = texto.replace(/"(?:[^"\\]|\\.)*"/g, "").split(":").length - 1;
      if (separadores !== Object.keys(datos).length) return mal;
    }
  } catch {
    return mal;
  }
  if (typeof datos.kid !== "string" || !RE_KID.test(datos.kid)) return mal;
  const mensaje = new TextEncoder().encode(prefijo + "." + s);
  return { ok: true, kid: datos.kid, datos, mensaje, firma };
}

/**
 * Valida estrictamente los campos de una invitación ya verificada.
 * Devuelve la invitación normalizada (objeto congelado) o null.
 */
export function validarCampos(d) {
  if (!esObjetoPlano(d)) return null;
  if (d.v === 1) {
    if (!clavesExactas(d, CLAVES_V1)) return null;
  } else if (d.v === 2) {
    if (!clavesExactas(d, CLAVES_V2) || !privacidadValida(d.privacidad)) return null;
  } else return null;
  if (typeof d.kid !== "string" || !RE_KID.test(d.kid)) return null;
  if (typeof d.reservationId !== "string" || !RE_RESERVA.test(d.reservationId)) return null;
  if (!Number.isSafeInteger(d.invitationVersion) || d.invitationVersion < 1) return null;
  if (d.env !== "pruebas" && d.env !== "produccion") return null;
  if (!esFechaCivil(d.entrada) || !esFechaCivil(d.salida) || !(d.entrada < d.salida)) return null;
  if (instanteAMs(d.expiresAt) === null) return null;
  if (typeof d.uploadToken !== "string" || !RE_TOKEN.test(d.uploadToken)) return null;
  return Object.freeze({
    v: d.v,
    ...(d.v === 2 ? { privacidad: Object.freeze({ ...d.privacidad }) } : {}),
    kid: d.kid,
    reservationId: d.reservationId,
    invitationVersion: d.invitationVersion,
    env: d.env,
    entrada: d.entrada,
    salida: d.salida,
    expiresAt: d.expiresAt,
    uploadToken: d.uploadToken,
  });
}

/** true si la invitación ya ha caducado en el instante `ahoraMs`. */
export function caducada(invitacion, ahoraMs) {
  const fin = instanteAMs(invitacion.expiresAt);
  return fin === null || ahoraMs >= fin;
}

/**
 * Importa una clave pública JWK de confianza (P-256, solo verificación).
 * Rechaza claves privadas o con forma inesperada. Devuelve { kid, clave } o null.
 */
export async function importarClavePublica(jwk, sutil = globalThis.crypto.subtle) {
  if (!esObjetoPlano(jwk)) return null;
  if (jwk.kty !== "EC" || jwk.crv !== "P-256") return null;
  if ("d" in jwk) return null; // nunca una clave privada
  if (typeof jwk.kid !== "string" || !RE_KID.test(jwk.kid)) return null;
  const x = decodificarB64url(jwk.x);
  const y = decodificarB64url(jwk.y);
  if (!x || !y || x.length !== 32 || y.length !== 32) return null;
  if (jwk.key_ops !== undefined) {
    if (!Array.isArray(jwk.key_ops) || jwk.key_ops.length !== 1 || jwk.key_ops[0] !== "verify") return null;
  }
  try {
    const clave = await sutil.importKey(
      "jwk",
      { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, ext: true },
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    return { kid: jwk.kid, clave };
  } catch {
    return null;
  }
}

/**
 * Verificación completa.
 * opciones:
 *   entorno       "produccion" | "pruebas" | null (configuración del sitio)
 *   obtenerClave  async (entorno) => JWK | null   (solo del propio sitio)
 *   ahoraMs       instante actual
 * Devuelve { ok: true, invitacion } o { ok: false, motivo } con motivo:
 *   "formato" | "entorno" | "sin-clave" | "firma" | "campos" | "caducada"
 */
export async function verificarInvitacion(fragmento, { entorno, obtenerClave, ahoraMs, sutil = globalThis.crypto.subtle }) {
  const a = analizarFragmento(fragmento);
  if (!a.ok) return a;
  if (entorno !== "produccion" && entorno !== "pruebas") return { ok: false, motivo: "entorno" };
  let jwk = null;
  try {
    jwk = await obtenerClave(entorno);
  } catch {
    jwk = null;
  }
  const confianza = jwk ? await importarClavePublica(jwk, sutil) : null;
  if (!confianza) return { ok: false, motivo: "sin-clave" };
  if (confianza.kid !== a.kid) return { ok: false, motivo: "firma" };
  let valida = false;
  try {
    valida = await sutil.verify({ name: "ECDSA", hash: "SHA-256" }, confianza.clave, a.firma, a.mensaje);
  } catch {
    valida = false;
  }
  if (!valida) return { ok: false, motivo: "firma" };
  const invitacion = validarCampos(a.datos);
  if (!invitacion) return { ok: false, motivo: "campos" };
  if (invitacion.env !== entorno) return { ok: false, motivo: "entorno" };
  if (caducada(invitacion, ahoraMs)) return { ok: false, motivo: "caducada" };
  return { ok: true, invitacion };
}
