import { ALOJAMIENTO } from "./config.js";
import { t } from "./ingles.js";
import { DOCUMENTO_TEXTO, SEXO_TEXTO, fechaLegible } from "./pdf.js";
import { construirViajero, PARENTESCOS } from "./reglas.js";
import { nombrePais } from "./selector-pais.js";

export const PARENTESCO_TEXTO = Object.fromEntries(PARENTESCOS);

export function pintarRevision(estado, invitacion, irAPaso) {
  const cont = document.getElementById("revision");
  cont.textContent = "";
  const { viajero: v, issues } = construirViajero(estado, invitacion.entrada);
  const grupo = (titulo, filas, pasoCorregir) => {
    const s = document.createElement("section");
    s.className = "revision-grupo";
    const cab = document.createElement("div");
    cab.className = "revision-cab";
    const h = document.createElement("h3");
    h.textContent = t(titulo);
    cab.appendChild(h);
    if (pasoCorregir) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "boton contorno pequeno";
      b.textContent = t("Corregir");
      b.setAttribute("aria-label", t("Corregir") + " " + t(titulo).toLowerCase());
      b.addEventListener("click", () => irAPaso(pasoCorregir));
      cab.appendChild(b);
    }
    s.appendChild(cab);
    const dl = document.createElement("dl");
    for (const [k, val] of filas) {
      const dt = document.createElement("dt");
      dt.textContent = t(k);
      const dd = document.createElement("dd");
      dd.textContent = val === "" ? "—" : val;
      dl.append(dt, dd);
    }
    s.appendChild(dl);
    cont.appendChild(s);
  };
  grupo("Estancia", [
    ["Alojamiento", `${ALOJAMIENTO.nombre}, ${ALOJAMIENTO.lugar}`],
    ["Entrada", fechaLegible(invitacion.entrada)],
    ["Salida", fechaLegible(invitacion.salida)],
  ]);
  const filas1 = [
    ["Nombre", v.nombre], ["Primer apellido", v.apellido1], ["Segundo apellido", v.apellido2],
    ["Fecha de nacimiento", fechaLegible(v.fechaNacimiento)],
    ["Nacionalidad", nombrePais(v.nacionalidad)], ["Sexo", t(SEXO_TEXTO[v.sexo])],
    ["Documento", t(DOCUMENTO_TEXTO[v.tipoDocumento])],
  ];
  if (v.tipoDocumento) filas1.push(["Número de documento", v.numeroDocumento]);
  if (v.soporteDocumento) filas1.push(["Número de soporte", v.soporteDocumento]);
  grupo("Identidad", filas1, 1);
  const filas2 = [
    ["País de residencia", nombrePais(v.pais)], ["Dirección", v.direccion], ["Municipio", v.municipio],
    ["Código postal", v.codigoPostal || (issues.length ? t("Sin código postal (lo revisará el alojamiento)") : "")],
    ["Contacto", v.contacto],
  ];
  if (v.acompanante) filas2.push(["Adulto responsable", v.acompanante]);
  if (v.parentesco) filas2.push(["Relación", t(PARENTESCO_TEXTO[v.parentesco])]);
  grupo("Domicilio y contacto", filas2, 2);
}
