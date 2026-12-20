// Registro de viajeros · selector de país con buscador (combobox ARIA).
// Busca sin distinguir mayúsculas ni tildes; España aparece primero.
// Guarda el código ISO 3166-1 alfa-3 y mantiene el nombre en español para el PDF.

import { ingles } from "../../idioma.js";
import { t } from "./ingles.js";
import { PAISES } from "./paises.js";

export const CODIGOS_PAIS = new Set(PAISES.map((p) => p.c));
const POR_CODIGO = new Map(PAISES.map((p) => [p.c, p]));
const DESTACADO = "ESP";

export function nombrePais(codigo, en = ingles) {
  const pais = POR_CODIGO.get(codigo);
  return (en && pais?.en) || pais?.n || codigo;
}

export function plegar(texto) {
  return String(texto).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

const INDICE = PAISES.map((p) => ({ p, claves: [p.n, p.en, ...(p.a || [])].map(plegar) }));

export function buscarPaises(consulta) {
  const q = plegar(consulta);
  let lista;
  if (!q) lista = INDICE.map((x) => x.p);
  else {
    const empieza = [], contiene = [];
    for (const x of INDICE) {
      if (x.claves.some((k) => k.startsWith(q) || k.split(" ").some((w) => w.startsWith(q)))) empieza.push(x.p);
      else if (x.claves.some((k) => k.includes(q)) || x.p.c.toLowerCase() === q) contiene.push(x.p);
    }
    lista = [...empieza, ...contiene];
  }
  if (ingles) lista.sort((a, b) => a.en.localeCompare(b.en, "en"));
  const i = lista.findIndex((p) => p.c === DESTACADO);
  if (i > 0) lista.unshift(lista.splice(i, 1)[0]);
  return lista;
}

let contador = 0;

/**
 * Convierte un <input> en combobox. alCambiar(codigo) se llama al elegir
 * (o vaciar) un país.
 */
export class SelectorPais {
  constructor(input, alCambiar) {
    this.input = input;
    this.alCambiar = alCambiar;
    this.codigo = "";
    this.activo = -1;
    this.opciones = [];
    const id = `lista-paises-${++contador}`;
    this.lista = document.createElement("ul");
    this.lista.id = id;
    this.lista.className = "combo-lista";
    this.lista.setAttribute("role", "listbox");
    this.lista.setAttribute("aria-label", "Países");
    this.lista.hidden = true;
    input.insertAdjacentElement("afterend", this.lista);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", id);
    input.autocomplete = "off";
    input.spellcheck = false;

    input.addEventListener("input", () => {
      if (this.codigo && input.value !== nombrePais(this.codigo)) this._fijar("", false);
      this.abrir();
    });
    input.addEventListener("focus", () => input.select?.());
    input.addEventListener("click", () => this.abrir());
    input.addEventListener("keydown", (e) => this._tecla(e));
    input.addEventListener("blur", () => setTimeout(() => this._alSalir(), 150));
    this.lista.addEventListener("mousedown", (e) => e.preventDefault());
    this.lista.addEventListener("click", (e) => {
      const li = e.target.closest("li[data-codigo]");
      if (li) this.elegir(li.dataset.codigo);
    });
  }

  abrir() {
    this.opciones = buscarPaises(this.input.value).slice(0, 60);
    this.lista.textContent = "";
    this.opciones.forEach((p, i) => {
      const li = document.createElement("li");
      li.id = `${this.lista.id}-${i}`;
      li.setAttribute("role", "option");
      li.dataset.codigo = p.c;
      li.textContent = nombrePais(p.c);
      li.setAttribute("aria-selected", p.c === this.codigo ? "true" : "false");
      if (p.c === DESTACADO) li.classList.add("destacado");
      this.lista.appendChild(li);
    });
    if (!this.opciones.length) {
      const li = document.createElement("li");
      li.className = "sin-resultados";
      li.textContent = t("Ningún país coincide. Prueba con otro nombre.");
      this.lista.appendChild(li);
    }
    this.activo = -1;
    this.input.removeAttribute("aria-activedescendant");
    this.lista.hidden = false;
    this.input.setAttribute("aria-expanded", "true");
  }

  cerrar() {
    this.lista.hidden = true;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
    this.activo = -1;
  }

  _marcar(i) {
    const items = this.lista.querySelectorAll("li[role=option]");
    if (!items.length) return;
    this.activo = (i + items.length) % items.length;
    items.forEach((li, j) => li.classList.toggle("activo", j === this.activo));
    const li = items[this.activo];
    this.input.setAttribute("aria-activedescendant", li.id);
    li.scrollIntoView?.({ block: "nearest" });
  }

  _tecla(e) {
    const abierta = !this.lista.hidden;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!abierta) this.abrir();
      this._marcar(this.activo + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!abierta) this.abrir();
      this._marcar(this.activo - 1);
    } else if (e.key === "Enter") {
      if (abierta) {
        e.preventDefault();
        e.stopPropagation();
        const p = this.activo >= 0 ? this.opciones[this.activo] : this.opciones.length === 1 ? this.opciones[0] : null;
        if (p) this.elegir(p.c);
      }
    } else if (e.key === "Escape") {
      if (abierta) {
        e.preventDefault();
        this.cerrar();
      }
    }
  }

  _alSalir() {
    if (document.activeElement === this.input) return;
    if (!this.codigo) {
      const exacto = INDICE.find(x => x.claves.includes(plegar(this.input.value)))?.p;
      if (exacto) this.elegir(exacto.c, false);
    }
    this.cerrar();
  }

  elegir(codigo, enfocar = true) {
    this._fijar(codigo, true);
    this.cerrar();
    if (enfocar) this.input.focus();
  }

  _fijar(codigo, escribir) {
    const nuevo = CODIGOS_PAIS.has(codigo) ? codigo : "";
    const cambio = nuevo !== this.codigo;
    this.codigo = nuevo;
    if (escribir) this.input.value = nuevo ? nombrePais(nuevo) : "";
    if (cambio) this.alCambiar(nuevo);
  }

  /** Para restablecer o restaurar desde el estado. */
  poner(codigo) {
    this.codigo = CODIGOS_PAIS.has(codigo) ? codigo : "";
    this.input.value = this.codigo ? nombrePais(this.codigo) : "";
    this.cerrar();
  }
}
