// Registro de viajeros · aviso de privacidad configurable.
//
// IMPORTANTE: los campos con valor null están PENDIENTES de que el titular
// los confirme. Mientras quede alguno, la página no recoge fichas reales en
// producción (solo en pruebas y en la demostración, con datos ficticios).
// Los textos marcados como «propuesta» deben revisarse igualmente: no son
// asesoramiento jurídico. Cambia `version` cada vez que cambie el texto;
// se guarda en cada ficha como privacyVersion (1–64 caracteres).

export const AVISO = Object.freeze({
  version: "borrador-2026-12-13",

  // Nombre o razón social y NIF del titular del alojamiento.
  responsable: null,
  // Dirección postal o correo para ejercer derechos y para consultas.
  contacto: null,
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

export const ETIQUETAS = Object.freeze([
  ["responsable", "Responsable"],
  ["contacto", "Contacto"],
  ["finalidad", "Finalidad"],
  ["baseJuridica", "Base jurídica"],
  ["destinatarios", "Destinatarios"],
  ["conservacion", "Conservación"],
  ["derechos", "Derechos"],
]);

export const TEXTO_PENDIENTE = "[Pendiente de confirmar por el titular]";

export function avisoCompleto(aviso = AVISO) {
  return ETIQUETAS.every(([k]) => typeof aviso[k] === "string" && aviso[k].trim() !== "") &&
    typeof aviso.version === "string" && aviso.version.length >= 1 && aviso.version.length <= 64;
}
