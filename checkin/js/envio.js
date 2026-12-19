// Registro de viajeros · subida a la carpeta File Drop de la invitación.
//
// PUT {base}/public.php/dav/files/{uploadToken}/{submissionId}.pdf  y luego .json
// Sin credenciales, sin seguir redirecciones, sin Referer, con
// If-None-Match: * para no sobrescribir nunca un archivo existente.
// Solo se usa PUT: el cliente nunca lista, lee, borra ni edita.
//
// Estado de cada archivo (en memoria, nunca en el almacenamiento del navegador):
//   pendiente   todavía no se ha intentado
//   confirmado  201 Created inequívoco
//   incierto    la petición pudo llegar (red cortada, tiempo agotado,
//               cancelación, 5xx, 2xx no esperado o HTML)
//   existente   412 tras un intento incierto: probablemente es nuestro
//               archivo, pero no se puede confirmar
//   error       rechazo claro (permiso, espacio, tamaño, conflicto inicial)

const TIEMPO_MAXIMO_MS = 60000;

export function crearEnvio({ submissionId, pdf, json }) {
  return {
    submissionId,
    archivos: [
      { nombre: `${submissionId}.pdf`, tipo: "application/pdf", bytes: pdf, estado: "pendiente", intentos: 0, huboIncierto: false },
      { nombre: `${submissionId}.json`, tipo: "application/json", bytes: json, estado: "pendiente", intentos: 0, huboIncierto: false },
    ],
    enCurso: false,
  };
}

export function urlSubida(base, token, nombre) {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(token)) throw new Error("token");
  if (!/^[0-9a-f]{32}\.(pdf|json)$/.test(nombre)) throw new Error("nombre");
  const u = new URL(`${base}/public.php/dav/files/${token}/${nombre}`);
  if (u.origin !== base || u.protocol !== "https:") throw new Error("base");
  return u.href;
}

function pareceHTML(respuesta) {
  const ct = (respuesta.headers.get("content-type") || "").toLowerCase();
  return ct.includes("text/html") || ct.includes("application/xhtml");
}

/** true si es un 201 cuyo tipo HTML/XHTML obliga a comprobar que el cuerpo está vacío. */
export function requiereCuerpoVacio(respuesta) {
  return respuesta.status === 201 && !respuesta.redirected && pareceHTML(respuesta);
}

/**
 * Comprueba si el cuerpo de una respuesta está realmente vacío, sin fiarse
 * de Content-Length (puede faltar). Lee como mucho hasta el primer byte: si
 * hay contenido, cancela la lectura sin descargar el resto. Ante cualquier
 * error de lectura o cancelación devuelve false (conservador: nunca confirma).
 * La lectura respeta `senal` (tiempo máximo y cancelación del envío).
 */
export async function cuerpoVacio(respuesta, senal) {
  if (senal?.aborted) return false;
  if (respuesta.body === null) return true;
  let lector;
  const alAbortar = () => {
    lector?.cancel().catch(() => {});
  };
  try {
    lector = respuesta.body.getReader();
    senal?.addEventListener("abort", alAbortar, { once: true });
    for (;;) {
      const { done, value } = await lector.read();
      if (senal?.aborted) return false;
      if (done) return true;
      if (value && value.byteLength > 0) {
        await lector.cancel().catch(() => {});
        return false;
      }
    }
  } catch {
    return false;
  } finally {
    senal?.removeEventListener("abort", alAbortar);
    try {
      lector?.releaseLock();
    } catch {
      /* el lector ya estaba liberado */
    }
  }
}

/**
 * Clasifica una respuesta HTTP de un PUT.
 * vacioVerificado: true solo si cuerpoVacio() ha comprobado que no hay
 * contenido. Así un 201 con «Content-Type: text/html» y cuerpo vacío (lo que
 * devuelven algunos Nextcloud con Apache) se acepta, pero una página HTML
 * real (inicio de sesión, error) sigue siendo incierta.
 */
export function clasificar(respuesta, intentoPrevioIncierto, vacioVerificado = false) {
  const s = respuesta.status;
  if (s === 201) {
    if (respuesta.redirected) return { estado: "incierto", motivo: "respuesta" };
    if (pareceHTML(respuesta) && !vacioVerificado) return { estado: "incierto", motivo: "respuesta" };
    return { estado: "confirmado" };
  }
  if (s === 412) return intentoPrevioIncierto ? { estado: "existente", motivo: "conflicto" } : { estado: "error", motivo: "conflicto" };
  if (s === 401 || s === 403 || s === 404) return { estado: "error", motivo: "permiso" };
  if (s === 413) return { estado: "error", motivo: "tamano" };
  if (s === 507) return { estado: "error", motivo: "espacio" };
  if (s === 423 || s === 429) return { estado: "error", motivo: "ocupado" };
  if (s >= 500) return { estado: "incierto", motivo: "servidor" };
  return { estado: s >= 200 && s < 300 ? "incierto" : "error", motivo: "respuesta" };
}

/**
 * Sube (o reintenta) los archivos que falten, en orden PDF → JSON.
 * opciones: base, token, fetch, senal (AbortSignal de cancelación),
 *           alProgresar(indice, total), tiempoMaximoMs
 * Resultado: { resultado: "recibido" | "revision" | "error" | "incierto", motivo }
 *   recibido  ambos archivos con 201 inequívoco
 *   revision  ambos presentes pero alguno sin confirmar (412 tras incierto)
 *   incierto  algún archivo en estado incierto: se puede reintentar
 *   error     rechazo claro (motivo: permiso, espacio, tamano, conflicto, ocupado, cancelado)
 */
export async function subir(envio, { base, token, fetch: hacerFetch = globalThis.fetch, senal, alProgresar, tiempoMaximoMs = TIEMPO_MAXIMO_MS }) {
  if (envio.enCurso) return { resultado: "ocupado" };
  envio.enCurso = true;
  try {
    for (let i = 0; i < envio.archivos.length; i++) {
      const a = envio.archivos[i];
      if (a.estado === "confirmado" || a.estado === "existente") continue;
      if (senal?.aborted) return { resultado: "error", motivo: "cancelado" };
      alProgresar?.(i, envio.archivos.length);
      const previoIncierto = a.huboIncierto;
      a.intentos += 1;
      const controlador = new AbortController();
      const alCancelar = () => controlador.abort();
      senal?.addEventListener("abort", alCancelar, { once: true });
      const temporizador = setTimeout(() => controlador.abort(), tiempoMaximoMs);
      let r;
      try {
        const respuesta = await hacerFetch(urlSubida(base, token, a.nombre), {
          method: "PUT",
          body: new Blob([a.bytes], { type: a.tipo }),
          headers: {
            "Content-Type": a.tipo,
            "X-Requested-With": "XMLHttpRequest",
            "If-None-Match": "*",
          },
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
          mode: "cors",
          cache: "no-store",
          signal: controlador.signal,
        });
        // Solo un 201 con tipo HTML/XHTML necesita comprobar el cuerpo.
        const vacio = requiereCuerpoVacio(respuesta) ? await cuerpoVacio(respuesta, controlador.signal) : false;
        if (controlador.signal.aborted) throw new DOMException("Envío interrumpido", "AbortError");
        r = clasificar(respuesta, previoIncierto, vacio);
      } catch {
        // Red cortada, CORS, redirección, tiempo agotado o cancelación:
        // la petición pudo llegar al servidor.
        r = { estado: "incierto", motivo: senal?.aborted ? "cancelado" : "red" };
      } finally {
        clearTimeout(temporizador);
        senal?.removeEventListener("abort", alCancelar);
      }
      a.estado = r.estado;
      if (r.estado === "incierto") a.huboIncierto = true;
      if (r.estado === "error") return { resultado: "error", motivo: r.motivo };
      if (r.estado === "incierto") return { resultado: "incierto", motivo: r.motivo };
      // confirmado o existente: seguir con el siguiente archivo
    }
    const todos = envio.archivos.every((a) => a.estado === "confirmado");
    return todos ? { resultado: "recibido" } : { resultado: "revision", motivo: "conflicto" };
  } finally {
    envio.enCurso = false;
  }
}
