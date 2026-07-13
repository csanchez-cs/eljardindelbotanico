/**
 * Genera datos/disponibilidad.json a partir del calendario iCal de Airbnb.
 *
 * - Lee la URL privada del iCal de la variable de entorno AIRBNB_ICAL_URL
 *   (en GitHub debe guardarse como secreto con ese mismo nombre).
 * - Descarga el calendario y extrae SOLO las fechas de inicio y fin de cada
 *   evento. Nombres, códigos de reserva, descripciones, UID y cualquier otro
 *   metadato del iCal se descartan y jamás llegan al archivo de salida.
 * - Normaliza los rangos, descarta los ya pasados y combina los solapados
 *   o consecutivos.
 * - Escribe datos/disponibilidad.json con el formato:
 *       [ { "start": "2026-07-18", "end": "2026-07-21" }, ... ]
 *   La fecha "end" es EXCLUSIVA, igual que DTEND en iCalendar: es el día de
 *   salida, que vuelve a estar disponible.
 *
 * Si la descarga falla pero existe un archivo anterior (por ejemplo,
 * restaurado de la caché del workflow), se conserva ese archivo y el proceso
 * termina sin error. La URL y el contenido del iCal nunca se imprimen en los
 * registros.
 *
 * Uso local (sin escribir la URL en ningún archivo):
 *   AIRBNB_ICAL_URL="https://…ics?…" node scripts/generar-disponibilidad.mjs
 */

import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RUTA_SALIDA = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "datos",
  "disponibilidad.json"
);

/* ─────────────── utilidades de fechas (en UTC, sin zonas horarias) ─────── */

/**
 * Analiza un valor de fecha iCal ("20260718", "20260718T140000Z",
 * "20260718T140000") y devuelve { iso, conHora, medianoche } o null si no es
 * una fecha real del calendario (p. ej. 30 de febrero).
 */
export function analizarValorFecha(valor) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/.exec(String(valor || "").trim());
  if (!m) return null;
  const [, a, mes, d, hh, mm, ss] = m;
  const fecha = new Date(Date.UTC(+a, +mes - 1, +d));
  // Date.UTC "desborda" las fechas imposibles (30-feb → 1/2-mar): se detecta
  // comprobando que la fecha resultante coincide con la pedida. Esto valida
  // también los años bisiestos.
  if (fecha.getUTCFullYear() !== +a || fecha.getUTCMonth() !== +mes - 1 || fecha.getUTCDate() !== +d) return null;
  if (hh !== undefined && (+hh > 23 || +mm > 59 || +ss > 60)) return null;
  return {
    iso: `${a}-${mes}-${d}`,
    conHora: hh !== undefined,
    medianoche: hh === undefined || (+hh === 0 && +mm === 0 && +ss === 0),
  };
}

/** Suma días a una fecha "AAAA-MM-DD" (maneja cambios de mes, año y bisiestos). */
export function sumarDias(iso, dias = 1) {
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias));
  const p = (n) => String(n).padStart(2, "0");
  return `${f.getUTCFullYear()}-${p(f.getUTCMonth() + 1)}-${p(f.getUTCDate())}`;
}

/** Fecha de hoy ("AAAA-MM-DD") en la zona horaria del alojamiento. */
export function hoyEnMadrid(ahora = new Date()) {
  // El formato en-CA es exactamente AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora);
}

/* ─────────────────────────── análisis del iCal ─────────────────────────── */

/**
 * Despliega las líneas "plegadas" del iCal (RFC 5545: una línea que empieza
 * por espacio o tabulador continúa la anterior) y divide por saltos de línea.
 */
export function desplegarLineas(texto) {
  const resultado = [];
  for (const linea of String(texto).split(/\r\n|\n|\r/)) {
    if ((linea.startsWith(" ") || linea.startsWith("\t")) && resultado.length) {
      resultado[resultado.length - 1] += linea.slice(1);
    } else {
      resultado.push(linea);
    }
  }
  return resultado;
}

/**
 * Extrae los rangos ocupados [{ start, end }] de un texto iCal, con end
 * EXCLUSIVO. Solo se leen DTSTART y DTEND; el resto de campos se ignora.
 * Si se indica `hoy` ("AAAA-MM-DD"), descarta los rangos ya terminados.
 */
export function extraerRangos(ics, hoy) {
  const rangos = [];
  let dentroDeEvento = false;
  let inicio = null;
  let fin = null;

  for (const linea of desplegarLineas(ics)) {
    const separador = linea.indexOf(":");
    if (separador === -1) continue;
    // "DTSTART;VALUE=DATE:20260718" → nombre "DTSTART", valor "20260718".
    const nombre = linea.slice(0, separador).split(";")[0].trim().toUpperCase();
    const valor = linea.slice(separador + 1).trim();

    if (nombre === "BEGIN" && valor.toUpperCase() === "VEVENT") {
      dentroDeEvento = true;
      inicio = fin = null;
    } else if (nombre === "END" && valor.toUpperCase() === "VEVENT") {
      if (dentroDeEvento && inicio) {
        const start = inicio.iso;
        // DTEND es exclusivo; si falta, el evento dura un solo día.
        let end = fin ? fin.iso : sumarDias(start, 1);
        // Un DTEND con hora distinta de medianoche ocupa parte de ese día:
        // el día siguiente es el primero libre.
        if (fin && fin.conHora && !fin.medianoche) end = sumarDias(fin.iso, 1);
        // Datos incoherentes (fin anterior o igual al inicio): mínimo un día.
        if (end <= start) end = sumarDias(start, 1);
        if (!hoy || end > hoy) rangos.push({ start, end });
      }
      dentroDeEvento = false;
      inicio = fin = null;
    } else if (dentroDeEvento && nombre === "DTSTART") {
      inicio = analizarValorFecha(valor);
    } else if (dentroDeEvento && nombre === "DTEND") {
      fin = analizarValorFecha(valor);
    }
  }
  return rangos;
}

/** Ordena los rangos y funde los solapados, duplicados o consecutivos. */
export function combinarRangos(rangos) {
  const ordenados = [...rangos].sort((a, b) =>
    a.start < b.start ? -1 : a.start > b.start ? 1 : a.end < b.end ? -1 : 1
  );
  const resultado = [];
  for (const rango of ordenados) {
    const ultimo = resultado[resultado.length - 1];
    if (ultimo && rango.start <= ultimo.end) {
      if (rango.end > ultimo.end) ultimo.end = rango.end;
    } else {
      resultado.push({ start: rango.start, end: rango.end });
    }
  }
  return resultado;
}

/** iCal → rangos limpios listos para publicar. */
export function generarDisponibilidad(ics, hoy = hoyEnMadrid()) {
  if (!/BEGIN:VCALENDAR/i.test(String(ics))) {
    throw new Error("la respuesta no parece un calendario iCal");
  }
  return combinarRangos(extraerRangos(ics, hoy));
}

/* ─────────────────────────────── descarga ──────────────────────────────── */

/**
 * Descarga el iCal con reintentos. Los mensajes de error se construyen aquí
 * para no filtrar nunca la URL ni el contenido de la respuesta.
 */
export async function descargarICal(url, { fetchFn = fetch, intentos = 3, esperaMs = 5000 } = {}) {
  let ultimoError;
  for (let intento = 1; intento <= intentos; intento++) {
    try {
      const respuesta = await fetchFn(url, { redirect: "follow", signal: AbortSignal.timeout(30_000) });
      if (!respuesta.ok) throw new Error(`respuesta HTTP ${respuesta.status}`);
      return await respuesta.text();
    } catch (error) {
      ultimoError =
        error instanceof Error && error.message.startsWith("respuesta HTTP")
          ? error
          : new Error(`error de red (${error?.code || error?.cause?.code || error?.name || "desconocido"})`);
      if (intento < intentos) await new Promise((r) => setTimeout(r, esperaMs * intento));
    }
  }
  throw ultimoError;
}

/* ──────────────────────────── proceso principal ────────────────────────── */

function anotar(tipo, mensaje) {
  // "::error::" y "::warning::" se muestran como anotaciones en GitHub Actions.
  console.error(`::${tipo}::${mensaje}`);
}

async function main() {
  const url = (process.env.AIRBNB_ICAL_URL || "").trim();
  if (!url) {
    anotar(
      "error",
      "El secreto AIRBNB_ICAL_URL no está configurado. Créalo en GitHub: Settings → Secrets and variables → Actions → New repository secret."
    );
    process.exit(1);
  }

  let rangos;
  try {
    const ics = await descargarICal(url);
    rangos = generarDisponibilidad(ics);
  } catch (error) {
    if (existsSync(RUTA_SALIDA)) {
      anotar(
        "warning",
        `No se pudo actualizar la disponibilidad desde Airbnb (${error.message}). Se conserva el último archivo válido.`
      );
      if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(
          process.env.GITHUB_STEP_SUMMARY,
          "⚠️ Airbnb no respondió; se mantiene la última disponibilidad válida.\n"
        );
      }
      return;
    }
    anotar(
      "error",
      `No se pudo generar la disponibilidad (${error.message}) y no existe un archivo anterior que conservar.`
    );
    process.exit(1);
  }

  mkdirSync(dirname(RUTA_SALIDA), { recursive: true });
  writeFileSync(RUTA_SALIDA, JSON.stringify(rangos, null, 2) + "\n");
  console.log(`Disponibilidad generada: ${rangos.length} periodo(s) ocupado(s) → datos/disponibilidad.json`);
}

// Solo se ejecuta al lanzarlo directamente, no al importarlo desde los tests.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
