import { t } from "./ingles.js";
import { buscarMunicipios, municipioINE, provincia, provincias } from "./municipios.js";

export function selectorMunicipio(input, ayuda, lista) {
  let cp = "", prefijo = "", activo = -1, opciones = [];
  function cerrar() {
    activo = -1;
    lista.hidden = true;
    input.removeAttribute("aria-activedescendant");
    if (prefijo) input.setAttribute("aria-expanded", "false");
  }
  function elegir(m) {
    input.value = m.nombre;
    cerrar();
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function abrir() {
    if (!prefijo) return;
    activo = -1;
    input.removeAttribute("aria-activedescendant");
    opciones = buscarMunicipios(cp, input.value);
    lista.replaceChildren();
    opciones.forEach(m => {
      const li = document.createElement("li");
      li.id = "ine-" + m.id;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.textContent = m.etiqueta;
      li.addEventListener("click", () => elegir(m));
      lista.appendChild(li);
    });
    if (!opciones.length) {
      const aviso = document.createElement("li");
      aviso.className = "sin-resultados";
      aviso.textContent = t("Sin coincidencias. Comprueba el código postal o busca el municipio de tu localidad.");
      lista.appendChild(aviso);
    }
    lista.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  lista.addEventListener("mousedown", e => e.preventDefault());
  input.addEventListener("click", abrir);
  input.addEventListener("input", abrir);
  input.addEventListener("blur", () => {
    if (!prefijo) return;
    const m = municipioINE(cp, input.value);
    if (m && m.nombre !== input.value) elegir(m);
    setTimeout(() => { if (document.activeElement !== input) cerrar(); }, 180);
  });
  input.addEventListener("keydown", e => {
    if (!prefijo) return;
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (lista.hidden) abrir();
      if (!opciones.length) return;
      const n = opciones.length;
      activo = e.key === "ArrowDown" ? (activo + 1) % n : (activo < 0 ? n : activo) - 1;
      if (activo < 0) activo = n - 1;
      [...lista.children].forEach((li, i) => {
        li.classList.toggle("activo", i === activo);
        li.setAttribute("aria-selected", String(i === activo));
      });
      const li = lista.children[activo];
      input.setAttribute("aria-activedescendant", li.id);
      li.scrollIntoView({ block: "nearest" });
    } else if (!lista.hidden && e.key === "Enter") {
      e.preventDefault();
      const m = opciones[activo] || (opciones.length === 1 ? opciones[0] : municipioINE(cp, input.value));
      if (m) elegir(m);
    } else if (!lista.hidden && e.key === "Escape") {
      e.preventDefault();
      cerrar();
    }
  });

  return estado => {
    const esp = estado.pais === "ESP";
    cp = estado.codigoPostal;
    const nuevo = esp ? provincia(cp) : "";
    if (nuevo !== prefijo || !estado.pais) {
      cerrar();
      prefijo = nuevo;
      lista.replaceChildren();
      opciones = [];
    }
    input.disabled = !estado.pais || (esp && !prefijo);
    if (prefijo) {
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-controls", lista.id);
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-expanded", String(!lista.hidden));
      ayuda.textContent = t("Provincia: ") + provincias[Number(prefijo) - 1] + t(". Busca y elige tu municipio en la lista.");
    } else {
      for (const attr of ["role", "aria-controls", "aria-autocomplete", "aria-expanded"]) input.removeAttribute(attr);
      ayuda.textContent = esp ? t("Introduce primero las cinco cifras del código postal.") :
        estado.pais ? t("Escribe el nombre de tu localidad.") : t("Elige primero el país de residencia.");
    }
  };
}
