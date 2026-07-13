/**
 * Tests del análisis de fechas del calendario iCal.
 * No necesitan dependencias: usan el runner incorporado de Node.
 *
 *   Ejecutar con:  node --test scripts/
 *
 * Todos los datos de este archivo son FICTICIOS, solo para pruebas.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analizarValorFecha,
  combinarRangos,
  descargarICal,
  desplegarLineas,
  extraerRangos,
  generarDisponibilidad,
  hoyEnMadrid,
  sumarDias,
} from "./generar-disponibilidad.mjs";

/** "Hoy" fijo para que los tests sean deterministas. */
const HOY = "2026-07-01";

/** Construye un iCal de prueba a partir de listas de líneas de VEVENT. */
function ics(...eventos) {
  return [
    "BEGIN:VCALENDAR",
    "PRODID:-//Pruebas//Calendario ficticio//ES",
    "VERSION:2.0",
    ...eventos.flatMap((lineas) => ["BEGIN:VEVENT", ...lineas, "END:VEVENT"]),
    "END:VCALENDAR",
  ].join("\r\n");
}

test("reserva de una noche", () => {
  const rangos = generarDisponibilidad(
    ics(["DTSTART;VALUE=DATE:20260718", "DTEND;VALUE=DATE:20260719", "SUMMARY:Reserved"]),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-19" }]);
});

test("reserva de varias noches con fecha final exclusiva", () => {
  const rangos = generarDisponibilidad(
    ics(["DTSTART;VALUE=DATE:20260718", "DTEND;VALUE=DATE:20260721"]),
    HOY
  );
  // DTEND (día de salida) se conserva tal cual: es EXCLUSIVO.
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-21" }]);
});

test("reserva que cruza de mes y de año", () => {
  const rangos = generarDisponibilidad(
    ics(
      ["DTSTART;VALUE=DATE:20260828", "DTEND;VALUE=DATE:20260903"],
      ["DTSTART;VALUE=DATE:20261228", "DTEND;VALUE=DATE:20270102"]
    ),
    HOY
  );
  assert.deepEqual(rangos, [
    { start: "2026-08-28", end: "2026-09-03" },
    { start: "2026-12-28", end: "2027-01-02" },
  ]);
});

test("dos reservas consecutivas se combinan en un solo periodo", () => {
  const rangos = generarDisponibilidad(
    ics(
      ["DTSTART;VALUE=DATE:20260718", "DTEND;VALUE=DATE:20260721"],
      ["DTSTART;VALUE=DATE:20260721", "DTEND;VALUE=DATE:20260724"]
    ),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-24" }]);
});

test("rangos duplicados y solapados se combinan", () => {
  const rangos = generarDisponibilidad(
    ics(
      ["DTSTART;VALUE=DATE:20260718", "DTEND;VALUE=DATE:20260725"],
      ["DTSTART;VALUE=DATE:20260718", "DTEND;VALUE=DATE:20260725"],
      ["DTSTART;VALUE=DATE:20260720", "DTEND;VALUE=DATE:20260722"],
      ["DTSTART;VALUE=DATE:20260724", "DTEND;VALUE=DATE:20260728"]
    ),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-28" }]);
});

test("calendario vacío (sin eventos) produce una lista vacía", () => {
  assert.deepEqual(generarDisponibilidad(ics(), HOY), []);
});

test("una respuesta que no es un iCal se rechaza", () => {
  assert.throws(() => generarDisponibilidad("<html>mantenimiento</html>", HOY));
});

test("evento sin DTEND dura un día", () => {
  const rangos = generarDisponibilidad(ics(["DTSTART;VALUE=DATE:20260718"]), HOY);
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-19" }]);
});

test("DTEND incoherente (igual o anterior a DTSTART) se corrige a un día", () => {
  const rangos = generarDisponibilidad(
    ics(["DTSTART;VALUE=DATE:20260718", "DTEND;VALUE=DATE:20260718"]),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-19" }]);
});

test("los eventos ya pasados se descartan y los en curso se conservan", () => {
  const rangos = generarDisponibilidad(
    ics(
      ["DTSTART;VALUE=DATE:20260610", "DTEND;VALUE=DATE:20260615"], // pasado
      ["DTSTART;VALUE=DATE:20260629", "DTEND;VALUE=DATE:20260704"] // en curso
    ),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2026-06-29", end: "2026-07-04" }]);
});

test("bloqueos manuales de Airbnb cuentan igual que las reservas", () => {
  const rangos = generarDisponibilidad(
    ics(["DTSTART;VALUE=DATE:20260801", "DTEND;VALUE=DATE:20260805", "SUMMARY:Airbnb (Not available)"]),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2026-08-01", end: "2026-08-05" }]);
});

test("no se filtra ningún metadato del iCal al resultado", () => {
  const rangos = generarDisponibilidad(
    ics([
      "DTSTART;VALUE=DATE:20260718",
      "DTEND;VALUE=DATE:20260721",
      "SUMMARY:Reserved",
      "UID:1404acme9999-ficticio@airbnb.com",
      "DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservation",
      " s/details/HMABCDEFGH\\nPhone Number (Last 4 Digits): 1234",
      "LOCATION:Casa de prueba",
    ]),
    HOY
  );
  const json = JSON.stringify(rangos);
  for (const prohibido of ["Reserved", "airbnb", "HMABCDEFGH", "1234", "DESCRIPTION", "UID", "Casa"]) {
    assert.ok(!json.includes(prohibido), `el resultado no debe contener «${prohibido}»`);
  }
  assert.deepEqual(Object.keys(rangos[0]).sort(), ["end", "start"]);
});

test("las líneas plegadas (RFC 5545) se despliegan antes de analizar", () => {
  const texto = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DA\r\n TE:20260718\r\nDTEND;VALUE=DATE:20260720\r\nEND:VEVENT\r\nEND:VCALENDAR";
  assert.deepEqual(generarDisponibilidad(texto, HOY), [{ start: "2026-07-18", end: "2026-07-20" }]);
  assert.deepEqual(desplegarLineas("abc\r\n def\r\nghi"), ["abcdef", "ghi"]);
});

test("fechas con hora: se usa el día; un DTEND a media tarde ocupa ese día", () => {
  const rangos = generarDisponibilidad(
    ics(["DTSTART:20260718T160000Z", "DTEND:20260721T110000Z"]),
    HOY
  );
  // La salida a las 11:00 del día 21 ocupa parte del 21: el 22 es el primer día libre.
  assert.deepEqual(rangos, [{ start: "2026-07-18", end: "2026-07-22" }]);

  const medianoche = generarDisponibilidad(
    ics(["DTSTART:20260718T000000Z", "DTEND:20260721T000000Z"]),
    HOY
  );
  assert.deepEqual(medianoche, [{ start: "2026-07-18", end: "2026-07-21" }]);
});

test("fechas imposibles se descartan y los bisiestos se aceptan", () => {
  assert.equal(analizarValorFecha("20270230"), null); // 30 de febrero no existe
  assert.equal(analizarValorFecha("20270229"), null); // 2027 no es bisiesto
  assert.equal(analizarValorFecha("20280229").iso, "2028-02-29"); // 2028 sí lo es
  assert.equal(analizarValorFecha("garbanzos"), null);

  const rangos = generarDisponibilidad(
    ics(
      ["DTSTART;VALUE=DATE:20270230", "DTEND;VALUE=DATE:20270302"], // inválido: fuera
      ["DTSTART;VALUE=DATE:20280228", "DTEND;VALUE=DATE:20280301"] // bisiesto: dentro
    ),
    HOY
  );
  assert.deepEqual(rangos, [{ start: "2028-02-28", end: "2028-03-01" }]);
});

test("sumarDias maneja meses, años y bisiestos", () => {
  assert.equal(sumarDias("2026-07-31"), "2026-08-01");
  assert.equal(sumarDias("2026-12-31"), "2027-01-01");
  assert.equal(sumarDias("2028-02-28"), "2028-02-29");
  assert.equal(sumarDias("2027-02-28"), "2027-03-01");
});

test("hoyEnMadrid usa la zona horaria del alojamiento", () => {
  assert.equal(hoyEnMadrid(new Date("2026-07-13T10:00:00Z")), "2026-07-13");
  // A las 22:30 UTC de verano ya es el día siguiente en Madrid (UTC+2).
  assert.equal(hoyEnMadrid(new Date("2026-07-12T22:30:00Z")), "2026-07-13");
});

test("combinarRangos ordena la salida por fecha de inicio", () => {
  const rangos = combinarRangos([
    { start: "2026-09-01", end: "2026-09-03" },
    { start: "2026-07-18", end: "2026-07-19" },
  ]);
  assert.deepEqual(rangos.map((r) => r.start), ["2026-07-18", "2026-09-01"]);
});

test("descargarICal reintenta y termina fallando sin exponer la URL", async () => {
  let llamadas = 0;
  const fetchFalla = async () => {
    llamadas++;
    throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" });
  };
  await assert.rejects(
    descargarICal("https://secreto.invalido/cal.ics?t=oculto", { fetchFn: fetchFalla, intentos: 3, esperaMs: 1 }),
    (error) => {
      assert.ok(!error.message.includes("secreto.invalido"), "el error no debe contener la URL");
      assert.ok(!error.message.includes("oculto"), "el error no debe contener el token");
      return true;
    }
  );
  assert.equal(llamadas, 3);
});

test("descargarICal se recupera si un reintento funciona y falla con HTTP no OK", async () => {
  let llamadas = 0;
  const fetchInestable = async () => {
    llamadas++;
    if (llamadas < 2) throw new Error("corte de red");
    return { ok: true, text: async () => ics() };
  };
  const texto = await descargarICal("https://x/cal.ics", { fetchFn: fetchInestable, esperaMs: 1 });
  assert.ok(texto.includes("BEGIN:VCALENDAR"));

  const fetch404 = async () => ({ ok: false, status: 404, text: async () => "" });
  await assert.rejects(descargarICal("https://x/cal.ics", { fetchFn: fetch404, intentos: 2, esperaMs: 1 }), /HTTP 404/);
});
