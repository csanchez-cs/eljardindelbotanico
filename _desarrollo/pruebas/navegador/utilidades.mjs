// Utilidades de las pruebas de navegador. Solo datos ficticios.
// Las claves se generan en cada ejecución (efímeras) y nunca se guardan.
import { expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const NEXTCLOUD = "https://secloud.duckdns.org";
export const ORIGEN = "http://localhost:8000";

// ---------------------------------------------------------------- vector del gestor
export const VECTOR_JWK = {
  crv: "P-256", ext: true, key_ops: ["verify"], kid: "593c3cf1d1d40153ee885591", kty: "EC",
  x: "yGuNhWsSCluPVm-wNnRocTZCaOMToIAuOECWwMHmXVY", y: "M_J86MUITBHCZ6Zz9dHxYbQVuoARLP_-CNiGfJO7cwg",
};
export const VECTOR_FRAGMENTO =
  "v1.eyJlbnRyYWRhIjoiMjAzNS0wNS0xMiIsImVudiI6InBydWViYXMiLCJleHBpcmVzQXQiOiIyMDM1LTA1LTEzVDAwOjAwOjAwKzAyOjAwIiwiaW52aXRhdGlvblZlcnNpb24iOjEsImtpZCI6IjU5M2MzY2YxZDFkNDAxNTNlZTg4NTU5MSIsInJlc2VydmF0aW9uSWQiOiIyYzFmMDA0Mjg4M2U5MjE0OWE2NzhlYjgyOGU0YTMzYyIsInNhbGlkYSI6IjIwMzUtMDUtMTQiLCJ1cGxvYWRUb2tlbiI6IlNvbG9QcnVlYmFzMTAwMDAwMDAiLCJ2IjoxfQ.iXQUULOo8zRqgzLWn3Z7MZ1SRwNI4lpanHp_TpAcyoY6u3KIP4wGtLBTwwKbDAQYwWkq8bci6fedBdaqiJS0EQ";
export const VECTOR_TOKEN = "SoloPruebas10000000";
export const RELOJ = new Date("2026-12-13T12:00:00+01:00"); // antes del 12/05/2035

// ---------------------------------------------------------------- claves efímeras
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

export async function nuevaClave(kid = "0123456789abcdef01234567") {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = await crypto.subtle.exportKey("jwk", par.publicKey);
  return {
    privada: par.privateKey,
    jwk: { crv: "P-256", ext: true, key_ops: ["verify"], kid, kty: "EC", x: pub.x, y: pub.y },
  };
}

let contadorReserva = 1;
export function datosInvitacion(extra = {}) {
  const id = (contadorReserva++).toString(16).padStart(32, "a");
  return {
    entrada: "2035-05-12", env: "pruebas", expiresAt: "2035-05-13T00:00:00+02:00", invitationVersion: 1,
    kid: "0123456789abcdef01234567", reservationId: id, salida: "2035-05-14",
    uploadToken: `Prueba${id.slice(-12)}Token`, v: 1, ...extra,
  };
}

export async function firmarInvitacion(clave, datos) {
  const s = b64url(new TextEncoder().encode(JSON.stringify(datos)));
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, clave.privada, new TextEncoder().encode("v1." + s));
  return `v1.${s}.${b64url(new Uint8Array(firma))}`;
}

// ---------------------------------------------------------------- Nextcloud simulado
/**
 * Simula el WebDAV público de File Drop. Guarda los archivos en memoria por
 * token y aplica If-None-Match: *. `comportamiento(peticion)` puede devolver
 *   { estado, html }      respuesta fija sin guardar
 *   { guardarYCortar }    guarda el archivo y corta la conexión (respuesta perdida)
 *   { cortar }            corta sin guardar
 *   { esperar: promesa }  retrasa la respuesta
 *   { htmlVacio }         guarda el archivo y responde como Nextcloud con
 *                         Apache: 201 + «text/html; charset=UTF-8» + cuerpo vacío
 *   { estado: 201, html } responde 201 con una página HTML real sin guardar
 *   { estado: 201, xhtml }  ídem con application/xhtml+xml
 */
export class NextcloudSimulado {
  constructor(comportamiento = () => null) {
    this.archivos = new Map(); // token/nombre → Buffer
    this.peticiones = [];
    this.comportamiento = comportamiento;
  }

  async atender(route) {
    const req = route.request();
    const url = new URL(req.url());
    const cors = {
      "Access-Control-Allow-Origin": req.headers()["origin"] || ORIGEN,
      "Access-Control-Allow-Methods": "PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, If-None-Match, X-Requested-With",
      Vary: "Origin",
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const m = /^\/public\.php\/dav\/files\/([A-Za-z0-9_-]+)\/([^/]+)$/.exec(url.pathname);
    const p = {
      metodo: req.method(), url: req.url(), token: m?.[1], nombre: m?.[2], cabeceras: req.headers(),
      cuerpo: req.postDataBuffer() || Buffer.alloc(0),
    };
    this.peticiones.push(p);
    if (!m || req.method() !== "PUT") return route.fulfill({ status: 405, headers: cors });
    const accion = (await this.comportamiento(p, this)) || {};
    if (accion.esperar) await accion.esperar;
    if (accion.cortar) return route.abort("failed");
    if (accion.estado) {
      const tipo = accion.xhtml ? "application/xhtml+xml" : accion.html ? "text/html" : "text/plain";
      return route.fulfill({ status: accion.estado, headers: { ...cors, "Content-Type": tipo }, body: accion.html || accion.xhtml ? "<html><body>Iniciar sesión</body></html>" : "" });
    }
    const clave = `${p.token}/${p.nombre}`;
    if (p.cabeceras["if-none-match"] === "*" && this.archivos.has(clave)) {
      return route.fulfill({ status: 412, headers: cors, body: "" });
    }
    this.archivos.set(clave, p.cuerpo);
    if (accion.guardarYCortar) return route.abort("failed");
    if (accion.htmlVacio) {
      return route.fulfill({ status: 201, headers: { ...cors, "Content-Type": "text/html; charset=UTF-8", "Content-Length": "0" }, body: "" });
    }
    return route.fulfill({ status: 201, headers: { ...cors, "OC-Etag": '"e1"' }, body: "" });
  }

  puts() {
    return this.peticiones.filter((p) => p.metodo === "PUT");
  }
}

// ---------------------------------------------------------------- página
/**
 * Prepara la página: reloj fijo, clave pública interceptada, Nextcloud
 * simulado y bloqueo (con registro) de cualquier otro destino externo.
 */
export async function prepararPagina(page, { jwk = VECTOR_JWK, nextcloud = new NextcloudSimulado(), clave = "ok", reloj = RELOJ, retrasoClave } = {}) {
  const registro = { externos: [], locales: [], consola: [], errores: [], claves: 0 };
  await page.clock.setFixedTime(reloj);
  page.on("console", (m) => registro.consola.push(`${m.type()}: ${m.text()}`));
  page.on("pageerror", (e) => registro.errores.push(e.message));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") registro.locales.push({ url: r.url(), metodo: r.method(), cuerpo: r.postData() });
  });
  await page.route("**/checkin/claves/*/publica.jwk.json", async (route) => {
    registro.claves += 1;
    if (retrasoClave) await retrasoClave(route.request());
    if (clave === "404") return route.fulfill({ status: 404, body: "" });
    const entorno = route.request().url().includes("/produccion/") ? "produccion" : "pruebas";
    const contenido = typeof jwk === "function" ? jwk(entorno) : jwk;
    if (!contenido) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(contenido) });
  });
  await page.route((url) => url.hostname !== "localhost" && url.hostname !== "127.0.0.1", async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.endsWith("/publica.jwk.json")) return route.fallback();
    if (u.origin === NEXTCLOUD) return nextcloud.atender(route);
    registro.externos.push(route.request().url());
    return route.abort("blockedbyclient");
  });
  return { registro, nextcloud };
}

export async function abrir(page, fragmento, origen = ORIGEN) {
  await page.goto(`${origen}/checkin/${fragmento === undefined ? "" : "#" + fragmento}`);
}

/** Sirve los archivos del repositorio como si fueran del dominio de producción. */
export async function simularProduccion(page) {
  const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".ttf": "font/ttf", ".avif": "image/avif", ".xml": "application/xml", ".txt": "text/plain" };
  await page.route("https://eljardindelbotanico.es/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.endsWith("/publica.jwk.json")) return route.fallback();
    let ruta = decodeURIComponent(u.pathname);
    if (ruta.endsWith("/")) ruta += "index.html";
    const ext = ruta.slice(ruta.lastIndexOf("."));
    try {
      return route.fulfill({ status: 200, contentType: tipos[ext] || "application/octet-stream", body: readFileSync(join(RAIZ, ruta)) });
    } catch {
      return route.fulfill({ status: 404, body: "" });
    }
  });
}

// ---------------------------------------------------------------- rellenar
export async function elegirPais(page, id, texto) {
  const input = page.locator(`#${id}`);
  await input.fill("");
  await input.pressSequentially(texto.slice(0, 5));
  const opcion = page.locator(`#${id} ~ ul [role=option]`, { hasText: new RegExp(`^${texto}$`) });
  await opcion.first().click();
}

/** d: { nombre, apellido1, apellido2, nacimiento: "AAAA-MM-DD", nacionalidad, sexo, documento, numero, soporte, sinDocumento } */
export async function rellenarIdentidad(page, d) {
  await page.fill("#c-nombre", d.nombre);
  await page.fill("#c-apellido1", d.apellido1);
  await page.fill("#c-apellido2", d.apellido2 ?? "");
  const [a, m, dia] = d.nacimiento.split("-");
  await page.fill("#c-nacDia", String(Number(dia)));
  await page.selectOption("#c-nacMes", String(Number(m)));
  await page.fill("#c-nacAnio", a);
  await page.locator("#c-nacAnio").blur();
  await elegirPais(page, "c-nacionalidad", d.nacionalidad ?? "España");
  await page.check(`input[name=sexo][value="${d.sexo ?? "-"}"]`);
  if (d.sinDocumento) await page.check("#c-sinDocumento");
  else {
    await page.check(`input[name=tipoDocumento][value=${d.documento ?? "PAS"}]`);
    await page.fill("#c-numeroDocumento", d.numero ?? "DEMO1");
    if (d.soporte !== undefined) await page.fill("#c-soporteDocumento", d.soporte);
  }
}

/** d: { pais, direccion, municipio, cp, sinCp, contacto, tipoContacto, responsable, parentesco, acompNombre, acompApellido, aclaracion } */
export async function rellenarDomicilio(page, d) {
  await elegirPais(page, "c-pais", d.pais ?? "España");
  await page.fill("#c-direccion", d.direccion ?? "Calle Ficticia 1");
  await page.fill("#c-municipio", d.municipio ?? "Almonte");
  if (d.sinCp) await page.check("#c-sinCodigoPostal");
  else await page.fill("#c-codigoPostal", d.cp ?? "21730");
  if (d.tipoContacto === "email") await page.check("input[name=tipoContacto][value=email]");
  await page.fill("#c-contacto", d.contacto ?? "600000000");
  if (d.acompNombre !== undefined) {
    await page.fill("#c-acompNombre", d.acompNombre);
    await page.fill("#c-acompApellido", d.acompApellido);
  }
  if (d.responsable) await page.check(`input[name=responsableMenor][value=${d.responsable}]`);
  if (d.parentesco) await page.selectOption("#c-parentesco", d.parentesco);
  if (d.aclaracion) await page.fill("#c-aclaracion", d.aclaracion);
}

export async function continuar(page, pasoEsperado) {
  await page.click("#continuar");
  if (pasoEsperado) await expect(page.locator("#paso-titulo")).toContainText(`Paso ${pasoEsperado} de 4`);
}

export async function firmar(page, escala = 1) {
  const lienzo = page.locator("#lienzo-firma");
  await lienzo.scrollIntoViewIfNeeded();
  const c = await lienzo.boundingBox();
  await page.mouse.move(c.x + c.width * 0.1, c.y + c.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) {
    await page.mouse.move(c.x + c.width * (0.1 + 0.02 * i) * escala, c.y + c.height * (0.6 + 0.25 * Math.sin(i / 3)));
  }
  await page.mouse.up();
}

export async function pixelesFirma(page) {
  return page.evaluate(() => {
    const c = document.getElementById("lienzo-firma");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  });
}

/** Rellena una ficha completa de adulto con pasaporte y llega al paso 4. */
export async function fichaAdulto(page, extra = {}) {
  await rellenarIdentidad(page, { nombre: "Prueba", apellido1: "Ensayo", nacimiento: "1980-03-15", nacionalidad: "Portugal", documento: "PAS", numero: "DEMO1", ...extra.identidad });
  await continuar(page, 2);
  await rellenarDomicilio(page, { pais: "Portugal", cp: "0123-555", municipio: "Ficción", contacto: "a@example.test", tipoContacto: "email", responsable: "no", ...extra.domicilio });
  await continuar(page, 3);
  await continuar(page, 4);
}

// ---------------------------------------------------------------- contrato
const esquema = JSON.parse(readFileSync(join(RAIZ, "checkin", "esquema", "ficha-v1.schema.json"), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
export const validarEsquema = ajv.compile(esquema);

export function sha256(buf) {
  return crypto.subtle.digest("SHA-256", buf).then((h) => Buffer.from(h).toString("hex"));
}

/** Devuelve la pareja { pdf, json, objeto } de un token y comprueba contrato y hash. */
export async function parejaValida(nextcloud, token) {
  const nombres = [...nextcloud.archivos.keys()].filter((k) => k.startsWith(token + "/"));
  const pdfs = nombres.filter((n) => n.endsWith(".pdf"));
  const resultado = [];
  for (const n of pdfs) {
    const id = n.slice(token.length + 1, -4);
    const pdf = nextcloud.archivos.get(n);
    const json = nextcloud.archivos.get(`${token}/${id}.json`);
    expect(json, `falta el JSON de ${id}`).toBeTruthy();
    expect(json.length).toBeLessThanOrEqual(32 * 1024);
    expect(pdf.length).toBeLessThanOrEqual(5 * 1024 * 1024);
    const objeto = JSON.parse(json.toString("utf8"));
    const ok = validarEsquema(objeto);
    expect(ok, JSON.stringify(validarEsquema.errors)).toBe(true);
    expect(objeto.submissionId).toBe(id);
    expect(objeto.pdf.name).toBe(`${id}.pdf`);
    expect(objeto.pdf.sha256).toBe(await sha256(pdf));
    const texto = pdf.toString("latin1");
    expect(texto.startsWith("%PDF-")).toBe(true);
    for (const prohibido of ["/OpenAction", "/JavaScript", "/JS ", "/Encrypt", "/EmbeddedFile", "/Launch", "/AA "]) {
      expect(texto.includes(prohibido), prohibido).toBe(false);
    }
    const paginas = (texto.match(/\/Type \/Page[^s]/g) || []).length;
    expect(paginas).toBeGreaterThanOrEqual(1);
    expect(paginas).toBeLessThanOrEqual(8);
    resultado.push({ id, pdf, json, objeto, paginas, imagenes: (texto.match(/\/Subtype \/Image/g) || []).length });
  }
  return resultado;
}
