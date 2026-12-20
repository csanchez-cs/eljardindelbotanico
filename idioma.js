// La preferencia explícita solo vive en esta página. Nada se guarda en el navegador.
const preferencia = typeof location === "undefined" ? "es" :
  new URLSearchParams(location.search).get("lang") || navigator.language;
export let ingles = /^en(-|$)/i.test(preferencia);
export const elegir = (es, en) => ingles ? en : es;

// Registrar únicamente textos del HTML inicial, nunca los datos de una ficha.
export function iniciarIdioma(diccionario, cambiar) {
  const selector = document.getElementById("idioma");
  const etiquetas = [];
  function registrar(original, escribir) {
    const clave = original.trim().replace(/\s+/g, " ");
    if (Object.hasOwn(diccionario, clave)) {
      etiquetas.push(() => escribir(ingles ? original.replace(original.trim(), diccionario[clave]) : original));
    }
  }
  const textos = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
  while (textos.nextNode()) {
    const nodo = textos.currentNode;
    if (!nodo.parentElement?.closest("script, style, noscript")) registrar(nodo.data, valor => nodo.data = valor);
  }
  for (const atributo of ["aria-label", "placeholder", "title", "alt"]) {
    for (const elemento of document.querySelectorAll("[" + atributo + "]")) {
      registrar(elemento.getAttribute(atributo), valor => elemento.setAttribute(atributo, valor));
    }
  }
  function aplicar() {
    document.documentElement.lang = ingles ? "en" : "es";
    selector.value = document.documentElement.lang;
    for (const actualizar of etiquetas) actualizar();
  }
  aplicar();
  selector.hidden = false;
  selector.addEventListener("change", () => {
    ingles = selector.value === "en";
    aplicar();
    cambiar();
  });
}
