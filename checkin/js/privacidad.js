// Registro de viajeros · aviso de privacidad configurable.
//
// La identidad solo llega en una invitación v2 verificada. La conservación
// sigue PENDIENTE y bloquea la recogida de fichas en producción.
// Los textos marcados como «propuesta» deben revisarse igualmente: no son
// asesoramiento jurídico. Cambia `version` cada vez que cambie el texto;
// se guarda en cada ficha como privacyVersion (1–64 caracteres).

export const AVISO = Object.freeze({
  version: "borrador-hospedaje-3",

  // Pendiente de revisar el registro documental en hospedaje no profesional.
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
  conservacion:
    "Los datos personales se conservarán durante el tiempo necesario para gestionar la estancia, realizar las comunicaciones obligatorias a las autoridades competentes y resolver las posibles incidencias. Posteriormente, se procederá a su supresión y, cuando legalmente corresponda, a su bloqueo durante los plazos de prescripción de las posibles responsabilidades.",
  derechos:
    "Puedes solicitar el acceso, la rectificación, la supresión, la limitación y la oposición, en los términos que permita la normativa del registro de viajeros, usando el contacto indicado. También puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).",
});

export const IDENTIDAD = Object.freeze([
  ["responsable", "Responsable"],
  ["contacto", "Contacto"],
  ["alojamiento", "Alojamiento"],
  ["registro_turistico", "Registro turístico"],
]);

export const TRATAMIENTO = Object.freeze([
  ["finalidad", "Finalidad"],
  ["baseJuridica", "Base jurídica"],
  ["destinatarios", "Destinatarios"],
  ["conservacion", "Conservación"],
  ["derechos", "Derechos"],
]);

export const TEXTO_PENDIENTE = "[Pendiente de confirmar por el titular]";

/** Copia solo las cadenas visibles. V1 y la demo carecen de identidad. */
export function crearAviso(privacidad) {
  const aviso = { ...AVISO };
  for (const [k] of IDENTIDAD) aviso[k] = privacidad?.[k] ?? null;
  return Object.freeze(aviso);
}

export function avisoCompleto(aviso) {
  return [...IDENTIDAD, ...TRATAMIENTO].every(([k]) =>
    typeof aviso?.[k] === "string" && aviso[k].trim() !== "" && aviso[k] !== TEXTO_PENDIENTE) &&
    typeof aviso.version === "string" && aviso.version.trim() !== "" && [...aviso.version].length <= 64;
}
