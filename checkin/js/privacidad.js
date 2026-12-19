// Registro de viajeros · aviso de privacidad configurable.
//
// La identidad procede exclusivamente de una invitación v2 verificada.
// Conservación y registro documental en hospedaje no profesional pendientes
// de revisión. Un aviso incompleto impide recoger fichas en producción.
// Los textos marcados como «propuesta» deben revisarse igualmente: no son
// asesoramiento jurídico. Cambia `version` cada vez que cambie el texto;
// se guarda en cada ficha como privacyVersion (1–64 caracteres).

export const AVISO = Object.freeze({
  version: "borrador-privacidad-02",

  // Propuesta.
  finalidad:
    "Cumplir la obligación de registro documental de las personas alojadas y la comunicación de sus datos al Ministerio del Interior (Real Decreto 933/2021).",
  // Propuesta: cumplimiento de una obligación legal (art. 6.1.c del RGPD).
  // No se pide consentimiento para el registro legal.
  baseJuridica:
    "Cumplimiento de una obligación legal aplicable al titular del alojamiento (artículo 6.1.c del RGPD, en relación con el Real Decreto 933/2021).",
  // Propuesta: destinatarios previstos por la norma.
  destinatarios:
    "Ministerio del Interior, a través de la plataforma SES.HOSPEDAJES, y, en su caso, las Fuerzas y Cuerpos de Seguridad y los órganos judiciales en los términos que prevé la ley. El almacenamiento se realiza en el servidor de archivos del propio alojamiento.",
  // Plazo de conservación que fije el titular conforme a la norma aplicable.
  conservacion: null,
  derechos:
    "Puedes solicitar el acceso, la rectificación, la supresión, la limitación y la oposición, en los términos que permita la normativa del registro de viajeros, usando el contacto indicado. También puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).",
});

export const IDENTIDAD = Object.freeze([
  ["responsable", "Responsable"],
  ["contacto", "Contacto"],
  ["alojamiento", "Alojamiento"],
  ["registro_turistico", "Registro turístico"],
]);

export const ETIQUETAS = Object.freeze([
  ["finalidad", "Finalidad"],
  ["baseJuridica", "Base jurídica"],
  ["destinatarios", "Destinatarios"],
  ["conservacion", "Conservación"],
  ["derechos", "Derechos"],
]);

export const TEXTO_PENDIENTE = "[Pendiente de confirmar por el titular]";

export function crearAviso(invitacion) {
  const p = invitacion.v === 2 ? invitacion.privacidad : null;
  return Object.freeze({
    ...AVISO,
    responsable: p?.responsable ?? null,
    contacto: p?.contacto ?? null,
    alojamiento: p?.alojamiento ?? null,
    registro_turistico: p?.registro_turistico ?? null,
  });
}

function informado(texto) {
  return typeof texto === "string" && texto.trim() !== "" && texto.trim() !== TEXTO_PENDIENTE;
}

export function versionValida(version) {
  return informado(version) && [...version].length <= 64;
}

export function avisoCompleto(aviso = AVISO) {
  return versionValida(aviso?.version) &&
    [...IDENTIDAD, ...ETIQUETAS].every(([k]) => informado(aviso[k]));
}
