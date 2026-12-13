// Registro de viajeros · configuración por entorno.
//
// La web elige su entorno según el origen exacto de la página
// (esquema + dominio + puerto). Nunca lo toma de la invitación ni de la URL.
//
//  - entorno: "produccion" o "pruebas". Debe coincidir con el campo `env`
//    de la invitación firmada. La clave pública se carga de
//    /checkin/claves/<entorno>/publica.jwk.json del propio sitio.
//  - baseNextcloud: origen HTTPS fijo de Nextcloud, sin barra final.
//    Si lo cambias, cambia también connect-src en checkin/index.html.
//  - subidaReal: false mientras no se haya comprobado CORS y File Drop con
//    un recurso de prueba autorizado (ver REGISTRO-VIAJEROS.md). Con false,
//    las invitaciones válidas muestran «registro no disponible».
//  - demostracion: permite abrir /checkin/#demo con datos ficticios.
//    Nunca en producción.
//
// Cualquier origen que no aparezca aquí (vistas previas de Netlify, copias
// locales en otro puerto…) solo ofrece la demostración y rechaza todas las
// invitaciones sin contactar con Nextcloud.

export const ALOJAMIENTO = Object.freeze({
  nombre: "El Jardín del Botánico",
  lugar: "Hinojos (Huelva)",
  telefono: "+34 623 81 99 00",
});

const NEXTCLOUD = "https://secloud.duckdns.org";

export const SITIOS = Object.freeze({
  // Producción (GitHub Pages con dominio propio).
  "https://eljardindelbotanico.es": Object.freeze({
    entorno: "produccion",
    baseNextcloud: NEXTCLOUD,
    subidaReal: false, // Activar solo tras las comprobaciones de REGISTRO-VIAJEROS.md
    demostracion: false,
  }),
  // Servidor local de desarrollo y pruebas automatizadas
  // (cd raíz del repositorio && python3 -m http.server 8000).
  "http://localhost:8000": Object.freeze({
    entorno: "pruebas",
    baseNextcloud: NEXTCLOUD,
    subidaReal: true,
    demostracion: true,
  }),
  "http://127.0.0.1:8000": Object.freeze({
    entorno: "pruebas",
    baseNextcloud: NEXTCLOUD,
    subidaReal: true,
    demostracion: true,
  }),
  // Origen de pruebas estable (por ejemplo, un «branch deploy» fijo de
  // Netlify). Añádelo aquí cuando exista y autorízalo en CORS:
  // "https://pruebas--NOMBRE-DEL-SITIO.netlify.app": Object.freeze({
  //   entorno: "pruebas", baseNextcloud: NEXTCLOUD, subidaReal: true, demostracion: true,
  // }),
});

const SIN_CONFIGURAR = Object.freeze({
  entorno: null,
  baseNextcloud: null,
  subidaReal: false,
  demostracion: true,
});

function baseValida(base) {
  if (typeof base !== "string") return false;
  try {
    const u = new URL(base);
    return u.protocol === "https:" && u.origin === base;
  } catch {
    return false;
  }
}

/** Devuelve la configuración del origen indicado (o la de «solo demostración»). */
export function configuracionPara(origen) {
  const c = Object.prototype.hasOwnProperty.call(SITIOS, origen) ? SITIOS[origen] : null;
  if (!c) return SIN_CONFIGURAR;
  if (c.entorno !== "produccion" && c.entorno !== "pruebas") return SIN_CONFIGURAR;
  if (!baseValida(c.baseNextcloud)) return Object.freeze({ ...c, subidaReal: false });
  return Object.freeze({ ...c, demostracion: c.entorno === "produccion" ? false : c.demostracion });
}

/** Ruta absoluta de la clave pública del entorno, siempre en el propio sitio. */
export function rutaClave(entorno) {
  if (entorno !== "produccion" && entorno !== "pruebas") return null;
  return `/checkin/claves/${entorno}/publica.jwk.json`;
}
