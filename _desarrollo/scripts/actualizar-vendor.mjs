// Regenera los recursos de terceros que se sirven desde el propio sitio:
//   - checkin/vendor/jspdf/      (jsPDF, MIT)       desde node_modules
//   - checkin/js/paises.js       (catálogo ISO 3166-1 alfa-3 en español e inglés,
//                                 generado con i18n-iso-countries, MIT)
// La tipografía (checkin/vendor/dejavu/) se recorta con fontTools; ver
// el comando en REGISTRO-VIAJEROS.md («Recursos de terceros»).
// Uso: cd _desarrollo && npm install && npm run vendor
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const nm = join(raiz, "_desarrollo", "node_modules");

// ---------- jsPDF ----------
const versionJspdf = JSON.parse(readFileSync(join(nm, "jspdf", "package.json"), "utf8")).version;
const destinoJspdf = join(raiz, "checkin", "vendor", "jspdf");
mkdirSync(destinoJspdf, { recursive: true });
copyFileSync(join(nm, "jspdf", "dist", "jspdf.umd.min.js"), join(destinoJspdf, "jspdf.umd.min.js"));
copyFileSync(join(nm, "jspdf", "LICENSE"), join(destinoJspdf, "LICENSE.txt"));
writeFileSync(join(destinoJspdf, "VERSION.txt"), `jsPDF ${versionJspdf} (MIT) · dist/jspdf.umd.min.js\n`);

// ---------- Países ----------
const paises = require("i18n-iso-countries");
paises.registerLocale(require("i18n-iso-countries/langs/es.json"));
paises.registerLocale(require("i18n-iso-countries/langs/en.json"));
const versionPaises = JSON.parse(readFileSync(join(nm, "i18n-iso-countries", "package.json"), "utf8")).version;
const nombres = paises.getNames("es", { select: "official" });
// XK (Kosovo) no tiene código alfa-3 oficial en ISO 3166-1: se excluye.
const EXCLUIR = new Set(["XK"]);
// Nombres alternativos para el buscador (no cambian el código guardado).
const ALIAS = {
  USA: ["EE. UU.", "EEUU", "Estados Unidos de América"],
  GBR: ["Gran Bretaña", "Inglaterra", "Escocia", "Gales", "Irlanda del Norte"],
  NLD: ["Holanda"],
  CZE: ["Chequia"],
  KOR: ["Corea del Sur"],
  PRK: ["Corea del Norte"],
  VAT: ["Vaticano", "Ciudad del Vaticano"],
  RUS: ["Federación de Rusia"],
  CIV: ["Côte d'Ivoire"],
  MKD: ["Macedonia"],
  BOL: ["Bolivia"],
  VEN: ["Venezuela"],
  IRN: ["Irán"],
  SYR: ["Siria"],
  TZA: ["Tanzania"],
  MDA: ["Moldavia"],
  LAO: ["Laos"],
};
const lista = Object.entries(nombres)
  .filter(([a2]) => !EXCLUIR.has(a2))
  .map(([a2, nombre]) => {
    const a3 = paises.alpha2ToAlpha3(a2);
    const fila = { c: a3, n: nombre, en: paises.getName(a2, "en") };
    if (ALIAS[a3]) fila.a = ALIAS[a3];
    return fila;
  })
  .sort((x, y) => x.n.localeCompare(y.n, "es"));
for (const p of lista) if (!/^[A-Z]{3}$/.test(p.c)) throw new Error("Código no válido: " + JSON.stringify(p));
const js = `// Generado por _desarrollo/scripts/actualizar-vendor.mjs. No editar a mano.
// Catálogo ISO 3166-1 alfa-3 con nombres en español e inglés, a partir de
// i18n-iso-countries ${versionPaises} (MIT, https://github.com/michaelwittig/node-i18n-iso-countries).
// c = código guardado, n = español, en = inglés, a = nombres alternativos para buscar.
export const PAISES = Object.freeze(${JSON.stringify(lista, null, 0).replace(/\},\{/g, "},\n  {").replace(/^\[/, "[\n  ").replace(/\]$/, "\n]")}.map(Object.freeze));
`;
writeFileSync(join(raiz, "checkin", "js", "paises.js"), js);
console.log(`jsPDF ${versionJspdf}; ${lista.length} países.`);
