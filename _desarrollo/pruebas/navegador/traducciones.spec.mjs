import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const comunes = new Set(["ES", "EN", "No", "Idioma / Language", "WhatsApp", "El Jardín del Botánico",
  "El Jardín del Botánico · Hinojos (Huelva) ·", "eljardindelbotanico.es"]);
const leer = nombre => readFileSync(new URL(`../../../checkin/js/${nombre}.js`, import.meta.url), "utf8");
const reglas = leer("reglas");
const fuentes = ["app", "resumen", "errores", "privacidad", "selector-municipio", "selector-pais", "pdf"]
  .map(leer).concat(reglas).join("\n");

for (const [ruta, modulo] of [["/", "/portada/web.js"], ["/checkin/", "/checkin/js/ingles.js"]]) {
  test(`traducciones de ${ruta}`, async ({ page }) => {
    await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort());
    const html = await (await page.goto(ruta)).text();
    const { originales, textos } = await page.evaluate(async ({ html, modulo }) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const valores = [];
      const nodos = doc.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
      while (nodos.nextNode()) {
        const nodo = nodos.currentNode;
        if (!nodo.parentElement.closest("script, style")) valores.push(nodo.data);
      }
      for (const attr of ["aria-label", "placeholder", "title", "alt"]) {
        for (const el of doc.querySelectorAll("[" + attr + "]")) valores.push(el.getAttribute(attr));
      }
      if (doc.querySelector("#ficha")) {
        const { IDENTIDAD, TRATAMIENTO, AVISO } = await import("/checkin/js/privacidad.js");
        const { PARENTESCOS } = await import("/checkin/js/reglas.js");
        for (const [, etiqueta] of [...IDENTIDAD, ...TRATAMIENTO, ...PARENTESCOS]) valores.push(etiqueta);
        for (const [clave] of TRATAMIENTO) valores.push(AVISO[clave]);
      }
      return { originales: valores.map(s => s.trim().replace(/\s+/g, " ")), textos: (await import(modulo)).textos };
    }, { html, modulo });
    const usados = new Set(originales.filter(s => /[a-záéíóúñ]/i.test(s)));
    const dinamicos = ruta === "/" ? "" : fuentes;
    // Los mensajes de validación son literales de reglas.js. Los demás módulos usan t("…").
    if (ruta === "/checkin/") {
      for (const [, valor] of fuentes.matchAll(/\bt\("([^"]+)"/g)) usados.add(valor);
      for (const [, valor] of reglas.matchAll(/"([^"\n]+\.)"/g)) usados.add(valor);
    }
    const faltan = [...new Set([...usados, ...Object.keys(textos)])].filter(s => !comunes.has(s) && !textos[s]?.trim());
    const sobran = Object.keys(textos).filter(s => !usados.has(s) && !dinamicos.includes(JSON.stringify(s)));
    expect({ faltan, sobran }).toEqual({ faltan: [], sobran: [] });
  });
}
