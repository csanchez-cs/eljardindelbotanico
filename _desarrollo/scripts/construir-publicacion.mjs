// Construye la carpeta que publica Netlify (vista previa) con los mismos
// archivos estáticos que sirve GitHub Pages, sin utilidades ni pruebas.
//   node _desarrollo/scripts/construir-publicacion.mjs   →  _publicacion/
// Variables de Netlify: CONTEXT (production, deploy-preview, branch-deploy…).
// Fuera de «production» todo el sitio se marca con X-Robots-Tag: noindex.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const salida = join(raiz, "_publicacion");
const PUBLICOS = ["index.html", "idioma.js", "robots.txt", "sitemap.xml", "imagenes", "portada", "checkin"];

rmSync(salida, { recursive: true, force: true });
mkdirSync(salida);
for (const p of PUBLICOS) cpSync(join(raiz, p), join(salida, p), { recursive: true });

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : [p];
  });
}
const lista = archivos(salida).map((p) => "/" + relative(salida, p).split("\\").join("/"));

// 1. Nada privado ni de pruebas
for (const f of lista) {
  if (/(^|\/)(_|\.)|node_modules|pruebas|\.test\.|\.spec\./.test(f.slice(1))) throw new Error(`Archivo no público: ${f}`);
  const contenido = readFileSync(join(salida, f));
  const texto = contenido.toString("latin1");
  if (/PRIVATE KEY/.test(texto)) throw new Error(`Posible clave privada: ${f}`);
  if (f.endsWith(".jwk.json")) {
    const jwk = JSON.parse(contenido.toString("utf8"));
    if ("d" in jwk) throw new Error(`JWK con parte privada: ${f}`);
  }
}

// 2. Rutas absolutas usadas por /checkin/ existen en la publicación
const referencias = new Set();
for (const f of lista.filter((x) => x.startsWith("/checkin/") && /\.(html|js|css)$/.test(x))) {
  const t = readFileSync(join(salida, f), "utf8");
  for (const m of t.matchAll(/["'(](\/checkin\/[A-Za-z0-9_\-./]+\.(?:css|js|ttf|json))["')]/g)) {
    if (!m[1].includes("/claves/")) referencias.add(m[1]);
  }
  for (const m of t.matchAll(/from "(\.\/[A-Za-z0-9_\-.]+\.js)"/g)) {
    referencias.add("/" + join(dirname(f.slice(1)), m[1]).split("\\").join("/"));
  }
}
const faltan = [...referencias].filter((r) => !existsSync(join(salida, r)));
if (faltan.length) throw new Error(`Rutas sin archivo: ${faltan.join(", ")}`);

// 3. Cabeceras (Netlify _headers)
const produccion = process.env.CONTEXT === "production";
const cabeceras = [
  ...(produccion ? [] : ["/*", "  X-Robots-Tag: noindex, nofollow, noarchive", ""]),
  "/checkin/*",
  "  X-Frame-Options: DENY",
  "  Content-Security-Policy: frame-ancestors 'none'",
  "  Referrer-Policy: no-referrer",
  "  X-Robots-Tag: noindex, nofollow, noarchive",
  "  X-Content-Type-Options: nosniff",
  "  Cache-Control: no-store",
  "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "",
];
writeFileSync(join(salida, "_headers"), cabeceras.join("\n"));

console.log(`Publicación: ${lista.length} archivos en _publicacion/ (contexto: ${process.env.CONTEXT || "local"}); ${referencias.size} rutas comprobadas.`);
