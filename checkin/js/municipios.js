// El gestor privado reconoce cada denominación por separado y los artículos invertidos.
import { catalogo } from "./catalogo-ine.js";

export const provincias = ("Álava|Albacete|Alicante|Almería|Ávila|Badajoz|Illes Balears|Barcelona|Burgos|Cáceres|" +
  "Cádiz|Castellón|Ciudad Real|Córdoba|A Coruña|Cuenca|Girona|Granada|Guadalajara|Gipuzkoa|" +
  "Huelva|Huesca|Jaén|León|Lleida|La Rioja|Lugo|Madrid|Málaga|Murcia|Navarra|Ourense|Asturias|" +
  "Palencia|Las Palmas|Pontevedra|Salamanca|Santa Cruz de Tenerife|Cantabria|Segovia|Sevilla|" +
  "Soria|Tarragona|Teruel|Toledo|Valencia|Valladolid|Bizkaia|Zamora|Zaragoza|Ceuta|Melilla").split("|");

export function provincia(cp) {
  const valor = String(cp).trim();
  return /^\d{5}$/.test(valor) && provincias[Number(valor.slice(0, 2)) - 1] ? valor.slice(0, 2) : "";
}

function clave(texto) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const indice = new Map();
function listado(prefijo) {
  if (!prefijo) return [];
  if (!indice.has(prefijo)) {
    const filas = catalogo.filter(([id]) => id.startsWith(prefijo)).map(([id, nombre]) => {
      const partes = nombre.split("/").map(s => s.trim());
      const variantes = partes.map(s => s.split(",").reverse().map(t => t.trim()).join(" ").replace(/([’']) /g, "$1"));
      return { id, nombre: variantes[0], etiqueta: variantes.join(" / "),
        claves: partes.concat(variantes).map(clave) };
    });
    filas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    indice.set(prefijo, filas);
  }
  return indice.get(prefijo);
}

export function buscarMunicipios(cp, consulta) {
  const q = clave(consulta);
  return listado(provincia(cp)).filter(m => m.claves.some(k => k.includes(q)));
}

export function municipioINE(cp, texto) {
  const q = clave(texto);
  if (!q) return null;
  const exactos = listado(provincia(cp)).filter(m => m.claves.includes(q));
  return exactos.length === 1 ? exactos[0] : null;
}
