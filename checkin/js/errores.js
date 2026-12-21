import { elegir } from "../../idioma.js";
import { t } from "./ingles.js";

const $ = id => document.getElementById(id);
const PASO_DE_CAMPO = {
  nombre: 1, apellido1: 1, apellido2: 1, nacimiento: 1, nacionalidad: 1, sexo: 1, tipoDocumento: 1,
  numeroDocumento: 1, soporteDocumento: 1, pais: 2, direccion: 2, municipio: 2, codigoPostal: 2,
  contacto: 2, acompNombre: 2, acompApellido: 2, responsableMenor: 2, parentesco: 2, aclaracion: 2,
};
const CONTROL_DE_CAMPO = {
  nacimiento: "c-nacDia", sexo: "input[name=sexo]", tipoDocumento: "input[name=tipoDocumento]",
  responsableMenor: "input[name=responsableMenor]", firma: "lienzo-firma",
};

export function limpiarErrores() {
  for (const p of document.querySelectorAll("#ficha .error")) p.textContent = "";
  for (const el of document.querySelectorAll("#ficha [aria-invalid]")) el.removeAttribute("aria-invalid");
  $("resumen-lista").textContent = "";
  $("resumen-errores").hidden = true;
}

function controlDe(campo) {
  const ref = CONTROL_DE_CAMPO[campo];
  if (ref && ref.includes("[")) return document.querySelector(`#ficha ${ref}`);
  return $(ref || `c-${campo}`);
}

function ponerError(campo, mensaje) {
  const p = $(`e-${campo}`);
  if (p) p.textContent = t(mensaje);
  const ref = CONTROL_DE_CAMPO[campo];
  const controles = ref && ref.includes("[") ? document.querySelectorAll(`#ficha ${ref}`) : [controlDe(campo)];
  for (const c of controles) c?.setAttribute("aria-invalid", "true");
  if (campo === "nacimiento") for (const id of ["c-nacMes", "c-nacAnio"]) $(id).setAttribute("aria-invalid", "true");
}

function etiquetaDe(campo) {
  const el = document.querySelector(`#ficha [data-campo="${campo}"] legend, #ficha label[for="c-${campo}"]`);
  if (campo === "firma") return t("Firma");
  if (campo === "confirmaAdulto") return t("Confirmación del adulto");
  return el ? el.textContent.replace(/\s*\(.*\)\s*$/, "").trim() : campo;
}

export function pintarErrores(todos, paso, irAPaso, enfocar) {
  const primero = Object.keys(todos)[0];
  if (!primero) return limpiarErrores();
  // Se muestran los errores del paso del primer dato incorrecto.
  const destino = PASO_DE_CAMPO[primero] ?? paso;
  if (destino !== paso) irAPaso(destino, false);
  limpiarErrores();
  const errores = Object.fromEntries(Object.entries(todos).filter(([c]) => (PASO_DE_CAMPO[c] ?? paso) === destino));
  const campos = Object.keys(errores);
  for (const c of campos) ponerError(c, errores[c]);
  const lista = $("resumen-lista");
  for (const c of campos) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "enlace";
    b.textContent = `${etiquetaDe(c)}: ${t(errores[c])}`;
    b.addEventListener("click", () => enfocarCampo(c));
    li.appendChild(b);
    lista.appendChild(li);
  }
  $("resumen-titulo").textContent = campos.length === 1 ? t("Revisa este dato") :
    elegir(`Revisa estos ${campos.length} datos`, `Check these ${campos.length} fields`);
  $("resumen-errores").hidden = false;
  if (enfocar) enfocarCampo(campos[0]);
}

function enfocarCampo(campo) {
  const c = controlDe(campo);
  if (c) {
    c.focus({ preventScroll: true });
    (c.closest(".campo") || c).scrollIntoView({ block: "center" });
  }
}
