// Registro de viajeros · página /checkin/
//
// Flujo: invitación firmada en el fragmento → verificación local → ficha en
// cuatro pasos → PDF + JSON generados en el navegador → subida PUT a la
// carpeta File Drop de la reserva (PDF primero, JSON después).
//
// Privacidad: sin almacenamiento persistente, sin analítica, sin registros
// en consola. La invitación válida queda en la URL. La ficha vive en memoria y se borra tras cada envío,
// al cambiar de enlace y al salir de la página.

import { elegir, ingles, iniciarIdioma } from "../../idioma.js";
import { t, textos as traducciones } from "./ingles.js";
import { ALOJAMIENTO, configuracionPara, rutaClave } from "./config.js";
import { caducada, instanteAMs, verificarInvitacion } from "./invitacion.js";
import {
  PARENTESCOS, SEXOS, TIPOS_DOCUMENTO, camposAplicables, construirViajero, contexto, estadoVacio,
  hoyEnMadrid, limpiarNoAplicables, validar,
} from "./reglas.js";
import { CODIGOS_PAIS, SelectorPais, nombrePais } from "./selector-pais.js";
import { provincia } from "./municipios.js";
import { selectorMunicipio } from "./selector-municipio.js";
import { LienzoFirma } from "./firma.js";
import { MAX_PDF, construirJSON, instanteLocal, nuevoSubmissionId, serializarFicha, sha256Hex } from "./ficha.js";
import { DOCUMENTO_TEXTO, SEXO_TEXTO, fechaLegible, generarPDF } from "./pdf.js";
import { crearEnvio, subir } from "./envio.js";
import { IDENTIDAD, TRATAMIENTO, TEXTO_PENDIENTE, avisoCompleto, crearAviso } from "./privacidad.js";

const cfg = configuracionPara(window.location.origin);
const $ = (id) => document.getElementById(id);
const PARENTESCO_TEXTO = Object.fromEntries(PARENTESCOS);
const TITULOS_PASO = { 1: "identidad", 2: "domicilio y contacto", 3: "revisión", 4: "firma y envío" };
const PASO_DE_CAMPO = {
  nombre: 1, apellido1: 1, apellido2: 1, nacimiento: 1, nacionalidad: 1, sexo: 1, tipoDocumento: 1,
  numeroDocumento: 1, soporteDocumento: 1, pais: 2, direccion: 2, municipio: 2, codigoPostal: 2,
  contacto: 2, acompNombre: 2, acompApellido: 2, responsableMenor: 2, parentesco: 2, aclaracion: 2,
};
const CONTROL_DE_CAMPO = {
  nacimiento: "c-nacDia", sexo: "input[name=sexo]", tipoDocumento: "input[name=tipoDocumento]",
  responsableMenor: "input[name=responsableMenor]", firma: "lienzo-firma",
};

let gen = 0;               // cambia con cada enlace: invalida respuestas tardías
let sesion = null;         // { invitacion, aviso, demo, hash }
let temporizadorCaducidad = null;
let estado = estadoVacio();
let domicilioSiguiente = null;
let paso = 1;
const intentado = { 1: false, 2: false, 4: false };
let huellaFirma = null;    // datos del parte en el momento de firmar
let huellaConfirma = null; // datos en el momento de la confirmación del adulto
let preparado = null;      // envío congelado (mismos bytes e ID en los reintentos)
let controlador = null;    // AbortController del envío en curso
let ocupado = false;
let urlsDemo = [];
let lienzo = null;
let selNacionalidad = null;
let selPais = null;
let actualizarMunicipio;

// ------------------------------------------------------------------ utilidades

function entrada() {
  return sesion ? sesion.invitacion.entrada : "2000-01-01";
}

function fechaLarga(civil) {
  const [a, m, d] = civil.split("-").map(Number);
  return new Intl.DateTimeFormat(elegir("es-ES", "en-GB"), {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(a, m - 1, d)));
}

function sumarDias(civil, dias) {
  const [a, m, d] = civil.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

function huella() {
  return JSON.stringify(construirViajero(estado, entrada()));
}

function mostrar(id, visible) {
  $(id).hidden = !visible;
}

function ocultarPaneles() {
  for (const id of ["fin-registro", "comprobando", "enlace-invalido", "no-disponible", "registro", "recibido",
    "revision-pendiente", "demo-resultado", "panel-envio", "banner-demo"]) mostrar(id, false);
}

// ------------------------------------------------------------------ controles

function leerControl(el) {
  const nombre = el.name;
  if (!nombre || !(nombre in estado)) return;
  if (nombre === "codigoPostal" && estado.pais === "ESP" &&
      provincia(estado.codigoPostal) !== provincia(el.value)) {
    estado.municipio = $("c-municipio").value = "";
  }
  if (el.type === "checkbox") estado[nombre] = el.checked;
  else if (el.type === "radio") {
    if (!el.checked) return;
    estado[nombre] = nombre === "sexo" && el.value === "-" ? "" : el.value;
  } else estado[nombre] = el.value;
}

function escribirControles() {
  const form = $("ficha");
  for (const el of form.elements) {
    const n = el.name;
    if (!n || !(n in estado) || n === "nacionalidad" || n === "pais") continue;
    if (el.type === "checkbox") el.checked = Boolean(estado[n]);
    else if (el.type === "radio") {
      const v = n === "sexo" && estado.sexo === "" ? "-" : estado[n];
      el.checked = el.value === v;
    } else el.value = estado[n] ?? "";
  }
  selNacionalidad.poner(estado.nacionalidad);
  selPais.poner(estado.pais);
}

function alCambiarDato() {
  const vaciados = limpiarNoAplicables(estado, entrada());
  if (vaciados.length) escribirControles();
  actualizarVista();
}

function actualizarVista() {
  const a = camposAplicables(estado, entrada());
  const ctx = contexto(estado, entrada());
  for (const el of document.querySelectorAll("#ficha [data-campo]")) {
    const c = el.dataset.campo;
    if (["sinDocumento", "tipoDocumento", "numeroDocumento", "soporteDocumento", "codigoPostal",
      "sinCodigoPostal", "acompanante", "responsableMenor", "parentesco", "aclaracion"].includes(c)) {
      el.hidden = !a.has(c);
    }
  }
  // Ayudas que dependen de otras respuestas
  const ayudaDoc = {
    NIF: "8 cifras y una letra, por ejemplo 12345678Z. Puedes escribirlo con espacios o guiones.",
    NIE: "X, Y o Z, 7 cifras y una letra, por ejemplo X1234567L.",
    PAS: "El número que figura en el pasaporte (solo letras y números).",
    OTRO: "El número que figura en el documento (solo letras y números).",
  };
  $("a-numeroDocumento").textContent = t(ayudaDoc[estado.tipoDocumento] || "");
  $("apellido2-opcional").textContent = estado.tipoDocumento === "NIF" && a.has("tipoDocumento") ? t("(obligatorio con DNI)") : t("(si lo tienes)");

  actualizarMunicipio(estado);
  const cp = $("c-codigoPostal");
  if (estado.pais === "ESP") {
    cp.inputMode = "numeric";
    $("a-codigoPostal").textContent = t("5 cifras.");
  } else if (estado.pais) {
    cp.inputMode = "text";
    $("a-codigoPostal").textContent = t("Tal como aparece en tu dirección. Si no tiene, marca la casilla de abajo.");
  } else {
    cp.inputMode = "text";
    $("a-codigoPostal").textContent = t("Elige primero el país de residencia.");
  }

  const contacto = $("c-contacto");
  const email = estado.tipoContacto === "email";
  contacto.type = email ? "email" : "tel";
  contacto.inputMode = email ? "email" : "tel";
  $("etiqueta-contacto").textContent = email ? t("Correo electrónico") : t("Teléfono");

  const menor = ctx.tramo === "menor14" || ctx.tramo === "menor";
  $("etiqueta-parentesco").textContent = menor ? t("¿Qué es este menor de esa persona adulta?") : t("¿Qué eres tú del menor a tu cargo?");
  $("a-parentesco").textContent = menor
    ? t("Elige la relación vista desde el menor. Por ejemplo, si la adulta es su madre, elige «Hijo o hija».")
    : t("Elige la relación vista desde ti. Por ejemplo, si eres su madre, elige «Padre o madre». Si no es la misma con todos los menores a tu cargo, elige «Otra relación».");

  const info = $("info-edad");
  if (ctx.edad !== null) {
    const extra = ctx.tramo === "menor14"
      ? t(" Los datos los aporta la persona adulta responsable; el menor no firma.")
      : ctx.tramo === "menor" ? t(" Necesita documento y su propia firma, y se indica el adulto responsable.") : "";
    info.textContent = ingles ? `Age at check-in: ${ctx.edad}.${extra}` : `El día de la entrada tendrá ${ctx.edad} ${ctx.edad === 1 ? "año" : "años"}.${extra}`;
  } else info.textContent = "";
}

// ------------------------------------------------------------------ errores

function limpiarErrores() {
  for (const p of document.querySelectorAll("#ficha .error")) p.textContent = "";
  for (const el of document.querySelectorAll("#ficha [aria-invalid]")) el.removeAttribute("aria-invalid");
  $("resumen-lista").textContent = "";
  mostrar("resumen-errores", false);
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

function mostrarErrores(todos) {
  const primero = Object.keys(todos)[0];
  if (!primero) return;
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
  mostrar("resumen-errores", true);
  enfocarCampo(campos[0]);
}

function enfocarCampo(campo) {
  const p = PASO_DE_CAMPO[campo];
  if (p && p !== paso) irAPaso(p, false);
  const c = controlDe(campo);
  if (c) {
    c.focus({ preventScroll: true });
    (c.closest(".campo") || c).scrollIntoView({ block: "center" });
  }
}

/** Tras un intento fallido, al cambiar un campo se actualizan sus errores (no al escribir). */
function revalidarPaso() {
  if (!intentado[paso] || paso > 2) return;
  const errores = validar(estado, { entrada: entrada(), hoy: hoyEnMadrid(), paises: CODIGOS_PAIS, paso });
  for (const p of document.querySelectorAll(`#ficha .paso[data-paso="${paso}"] .error`)) {
    const campo = p.id.slice(2);
    if (!errores[campo] && p.textContent) {
      p.textContent = "";
      const ctrl = controlDe(campo);
      ctrl?.removeAttribute("aria-invalid");
      if (campo === "nacimiento") for (const id of ["c-nacMes", "c-nacAnio"]) $(id).removeAttribute("aria-invalid");
      if (CONTROL_DE_CAMPO[campo]?.includes("[")) {
        for (const r of document.querySelectorAll(`#ficha ${CONTROL_DE_CAMPO[campo]}`)) r.removeAttribute("aria-invalid");
      }
    }
  }
  if (!Object.keys(errores).length) mostrar("resumen-errores", false);
}

// ------------------------------------------------------------------ pasos

function irAPaso(n, enfocar = true) {
  paso = n;
  limpiarErrores();
  for (const f of document.querySelectorAll("#ficha .paso")) f.hidden = Number(f.dataset.paso) !== n;
  for (const li of document.querySelectorAll("#progreso li")) {
    const p = Number(li.dataset.paso);
    li.classList.toggle("hecho", p < n);
    if (p === n) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  }
  $("paso-titulo").textContent = elegir(`Paso ${n} de 4: ${TITULOS_PASO[n]}`, `Step ${n} of 4 · ${t(TITULOS_PASO[n])}`);
  mostrar("atras", n > 1);
  mostrar("continuar", n < 4);
  mostrar("enviar", n === 4);
  $("enviar").textContent = sesion?.demo ? t("Generar PDF y JSON de prueba") : t("Enviar ficha");
  if (n === 3) pintarRevision();
  if (n === 4) prepararFirma();
  if (enfocar) {
    $("paso-titulo").focus({ preventScroll: true });
    $("ficha").scrollIntoView({ block: "start" });
  }
}

function continuar() {
  if (!vigente(gen)) return;
  if (paso === 1 || paso === 2) {
    intentado[paso] = true;
    const errores = validar(estado, { entrada: entrada(), hoy: hoyEnMadrid(), paises: CODIGOS_PAIS, paso });
    if (Object.keys(errores).length) {
      mostrarErrores(errores);
      return;
    }
    irAPaso(paso + 1);
  } else if (paso === 3) {
    const errores = validar(estado, { entrada: entrada(), hoy: hoyEnMadrid(), paises: CODIGOS_PAIS, paso: 0 });
    if (Object.keys(errores).length) {
      intentado[1] = intentado[2] = true;
      mostrarErrores(errores);
      return;
    }
    irAPaso(4);
  }
}

// ------------------------------------------------------------------ revisión

function pintarRevision() {
  const cont = $("revision");
  cont.textContent = "";
  const { viajero: v, issues } = construirViajero(estado, entrada());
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
    ["Entrada", fechaLegible(sesion.invitacion.entrada)],
    ["Salida", fechaLegible(sesion.invitacion.salida)],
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

function pintarLista(id, etiquetas, aviso) {
  const dl = $(id);
  dl.textContent = "";
  for (const [k, etiqueta] of etiquetas) {
    const dt = document.createElement("dt");
    dt.textContent = t(etiqueta);
    const dd = document.createElement("dd");
    dd.textContent = !aviso[k] ? t(TEXTO_PENDIENTE) :
      etiquetas === TRATAMIENTO ? t(aviso[k]) : aviso[k];
    if (!aviso[k]) dd.className = "pendiente";
    dl.append(dt, dd);
  }
}

// ------------------------------------------------------------------ firma

function pintarEstadoFirma() {
  $("estado-firma").textContent = lienzo.vacia() ? "" :
    lienzo.suficiente() ? t("Firma lista para enviar.") : t("Trazo muy corto. Sigue firmando dentro del recuadro.");
}

function actualizarFirma() {
  huellaFirma = lienzo.vacia() ? null : huella();
  $("deshacer-firma").disabled = lienzo.vacia();
  pintarEstadoFirma();
  if (!lienzo.vacia()) {
    mostrar("firma-invalidada", false);
    $("e-firma").textContent = "";
    $("lienzo-firma").removeAttribute("aria-invalid");
  }
}

function prepararFirma() {
  const { viajero: v, tramo } = construirViajero(estado, entrada());
  const menor14 = tramo === "menor14";
  mostrar("bloque-firma", !menor14);
  mostrar("bloque-menor", menor14);
  $("firma-nombre").textContent = `${v.nombre} ${v.apellido1} ${v.apellido2}`.trim();
  $("texto-confirma-adulto").textContent =
    ingles ? `I, ${estado.acompNombre.trim()} ${estado.acompApellido.trim()}, am the responsible adult providing this child’s details.` :
    `Soy ${estado.acompNombre.trim()} ${estado.acompApellido.trim()}, la persona adulta responsable, y aporto los datos de este menor.`;
  const h = huella();
  pintarEstadoFirma();
  let invalidada = false;
  if (!menor14 && lienzo && !lienzo.vacia() && huellaFirma !== h) {
    lienzo.borrar();
    invalidada = true;
  }
  if (menor14 && $("c-confirmaAdulto").checked && huellaConfirma !== h) {
    $("c-confirmaAdulto").checked = false;
    invalidada = true;
  }
  if (!menor14) lienzo?._ajustar();
  mostrar("firma-invalidada", invalidada);
  mostrar("volver-a-firmar", invalidada);
}

function errorFirma() {
  const { tramo } = construirViajero(estado, entrada());
  if (tramo === "menor14") {
    if (!$("c-confirmaAdulto").checked || huellaConfirma !== huella()) {
      return { confirmaAdulto: "Marca la casilla para confirmar que eres la persona adulta que aporta los datos." };
    }
    return null;
  }
  if (lienzo.vacia()) return { firma: "Firma dentro del recuadro." };
  if (!lienzo.suficiente()) return { firma: "La firma es demasiado corta. Bórrala y firma de nuevo dentro del recuadro." };
  if (huellaFirma !== huella()) return { firma: "Los datos han cambiado desde que firmaste. Vuelve a firmar." };
  return null;
}

// ------------------------------------------------------------------ PDF y JSON

let jspdfCargado = null;
function cargarJsPDF() {
  if (!jspdfCargado) {
    jspdfCargado = new Promise((resolver, rechazar) => {
      if (window.jspdf?.jsPDF) return resolver(window.jspdf.jsPDF);
      const s = document.createElement("script");
      s.src = "/checkin/vendor/jspdf/jspdf.umd.min.js";
      s.onload = () => (window.jspdf?.jsPDF ? resolver(window.jspdf.jsPDF) : rechazar(new Error("jsPDF")));
      s.onerror = () => rechazar(new Error("jsPDF"));
      document.head.appendChild(s);
    }).catch((e) => {
      jspdfCargado = null;
      throw e;
    });
  }
  return jspdfCargado;
}

async function base64DeRecurso(ruta) {
  const r = await fetch(ruta, { credentials: "same-origin", redirect: "error", referrerPolicy: "no-referrer" });
  if (!r.ok) throw new Error("recurso");
  const bytes = new Uint8Array(await r.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

let fuentesCargadas = null;
function cargarFuentes() {
  if (!fuentesCargadas) {
    fuentesCargadas = Promise.all([
      base64DeRecurso("/checkin/vendor/dejavu/DejaVuSans-latin.ttf"),
      base64DeRecurso("/checkin/vendor/dejavu/DejaVuSans-Bold-latin.ttf"),
    ]).then(([normal, negrita]) => ({ normal, negrita })).catch((e) => {
      fuentesCargadas = null;
      throw e;
    });
  }
  return fuentesCargadas;
}

/** Congela los datos y genera la pareja PDF + JSON (una sola vez por ficha). */
async function preparar(g) {
  const { reservationId, invitationVersion, entrada, salida } = sesion.invitacion;
  const { viajero, issues, signatureStatus } = construirViajero(estado, entrada);
  const comun = {
    invitacion: { reservationId, invitationVersion, entrada, salida },
    submissionId: nuevoSubmissionId(), createdAt: instanteLocal(new Date()),
    viajero: Object.freeze({ ...viajero }), issues, signatureStatus,
    privacyVersion: sesion.aviso.version,
  };
  // 900 px en los 91 mm del PDF equivalen a unos 251 ppp.
  const firmaPNG = signatureStatus === "signed" ? lienzo.png(900) : null;
  const [JsPDF, fuentes] = await Promise.all([cargarJsPDF(), cargarFuentes()]);
  if (!vigente(g)) return null;
  const pdf = generarPDF(JsPDF, fuentes, {
    ...comun, firmaPNG, nombrePais: codigo => nombrePais(codigo, false), parentescoTexto: (c) => PARENTESCO_TEXTO[c],
    alojamiento: ALOJAMIENTO, demostracion: sesion.demo,
  });
  if (pdf.length > MAX_PDF) throw new Error("PDF demasiado grande");
  const sha256 = await sha256Hex(pdf);
  if (!vigente(g)) return null;
  const json = serializarFicha(construirJSON({ ...comun, sha256 }));
  return { ...crearEnvio({ submissionId: comun.submissionId, pdf, json }), sha256, sinCP: issues.includes("SIN_CP") };
}

// ------------------------------------------------------------------ envío

let mensajeEnvio;
function pintarEnvio() {
  const { texto, titulo } = mensajeEnvio;
  $("resultado-envio").textContent = t(titulo);
  mostrar("resultado-envio", Boolean(titulo));
  $("estado-envio").textContent = typeof texto === "function" ? texto() : t(texto);
}

function estadoEnvio(texto, { cancelar = false, reintentar = false, descartar = false, titulo = "" } = {}) {
  mensajeEnvio = { texto, titulo };
  pintarEnvio();
  mostrar("cancelar-envio", cancelar);
  mostrar("reintentar", reintentar);
  mostrar("descartar", descartar);
  mostrar("panel-envio", true);
}

async function enviar() {
  if (ocupado || !vigente(gen)) return;
  const g = gen;
  intentado[4] = true;
  const errores = validar(estado, { entrada: entrada(), hoy: hoyEnMadrid(), paises: CODIGOS_PAIS, paso: 0 });
  if (Object.keys(errores).length) {
    intentado[1] = intentado[2] = true;
    mostrarErrores(errores);
    return;
  }
  const ef = errorFirma();
  if (ef) {
    mostrarErrores(ef);
    return;
  }
  ocupado = true;
  $("enviar").disabled = true;
  try {
    if (!preparado) {
      mostrar("ficha", false);
      estadoEnvio("Preparando la ficha…");
      try {
        const resultado = await preparar(g);
        if (!vigente(g) || !resultado) return;
        preparado = resultado;
      } catch {
        if (!vigente(g)) return;
        mostrar("ficha", true);
        mostrar("panel-envio", false);
        mostrarErrores({ firma: "No hemos podido preparar la ficha en este dispositivo. Vuelve a intentarlo o escríbenos." });
        return;
      }
    }
    if (sesion.demo) {
      mostrarDemo();
      return;
    }
    await subirPreparado(g);
  } finally {
    if (g === gen) {
      ocupado = false;
      $("enviar").disabled = false;
    }
  }
}

async function subirPreparado(g) {
  if (!vigente(g) || sesion.demo || !preparado || preparado.enCurso) return;
  mostrar("ficha", false);
  controlador = new AbortController();
  estadoEnvio("Enviando la ficha…", { cancelar: true });
  const res = await subir(preparado, {
    base: cfg.baseNextcloud,
    token: sesion.invitacion.uploadToken,
    senal: controlador.signal,
    // El plazo puede vencer entre el PDF y el JSON, incluso con la pestaña suspendida.
    fetch: (url, opciones) => {
      if (!vigente(g)) throw new Error("Sesión finalizada");
      return fetch(url, opciones);
    },
    alProgresar: (i, total) => {
      if (g === gen) estadoEnvio(() => elegir(`Enviando la ficha (parte ${i + 1} de ${total})…`, `Sending form (part ${i + 1} of ${total})…`), { cancelar: true });
    },
  });
  if (!vigente(g)) return;
  controlador = null;
  const ref = preparado.submissionId.slice(0, 8);
  switch (res.resultado) {
    case "recibido": {
      const { pais, direccion, codigoPostal, municipio, sinCodigoPostal } = estado;
      const domicilio = $("guardar-domicilio").checked
        ? { pais, direccion, codigoPostal, municipio, sinCodigoPostal } : null;
      $("revision-postal").hidden = !preparado.sinCP;
      limpiarFicha();
      mostrar("panel-envio", false);
      domicilioSiguiente = domicilio;
      mostrar("opcion-domicilio", Boolean(domicilio));
      mostrar("recibido", true);
      $("recibido-titulo").focus();
      break;
    }
    case "revision":
      limpiarFicha();
      mostrar("panel-envio", false);
      $("revision-ref").textContent = ref;
      mostrar("revision-pendiente", true);
      $("revision-titulo").focus();
      break;
    case "incierto":
      estadoEnvio(res.motivo === "cancelado"
        ? "Has cancelado el envío. Puede que una parte haya llegado; si vuelves a intentarlo no se duplicará."
        : "No hemos podido confirmar el envío. Comprueba la conexión y vuelve a intentarlo: la ficha sigue preparada y no se duplicará.",
      { reintentar: true, descartar: true, titulo: "Recepción sin confirmar" });
      $("reintentar").focus();
      break;
    default: {
      const textos = {
        permiso: "Este enlace ya no admite fichas. Solicita uno nuevo al alojamiento.",
        espacio: "El alojamiento no puede recibir fichas ahora mismo. Inténtalo más tarde o escríbenos.",
        tamano: "El alojamiento no puede recibir esta ficha. Escríbenos y te ayudamos.",
        ocupado: "El servidor está ocupado. Espera un momento y vuelve a intentarlo.",
        conflicto: () => elegir(`No hemos podido guardar la ficha. Escríbenos indicando la referencia ${ref}.`,
          `We couldn’t save the form. Contact us with reference ${ref}.`),
        cancelado: "Has cancelado el envío.",
      };
      estadoEnvio(textos[res.motivo] || "No hemos podido enviar la ficha. Inténtalo más tarde o escríbenos.",
        { reintentar: res.motivo !== "conflicto", descartar: true, titulo: "Envío interrumpido" });
      ($("reintentar").hidden ? $("descartar") : $("reintentar")).focus();
    }
  }
}

function mostrarDemo() {
  for (const u of urlsDemo) URL.revokeObjectURL(u);
  const archivos = preparado.archivos;
  urlsDemo = [
    URL.createObjectURL(new Blob([archivos[0].bytes], { type: "application/pdf" })),
    URL.createObjectURL(new Blob([archivos[1].bytes], { type: "application/json" })),
  ];
  $("demo-pdf").href = urlsDemo[0];
  $("demo-json").href = urlsDemo[1];
  $("demo-hash").textContent = preparado.sha256;
  $("demo-json-texto").textContent = new TextDecoder().decode(archivos[1].bytes);
  mostrar("panel-envio", false);
  mostrar("ficha", false);
  mostrar("demo-resultado", true);
  $("demo-titulo").focus();
}

// ------------------------------------------------------------------ limpieza

/** Borra datos, firma y documentos temporales. Conserva solo la invitación. */
function limpiarFicha() {
  domicilioSiguiente = null;
  mostrar("opcion-domicilio", false);
  controlador?.abort();
  controlador = null;
  estado = estadoVacio();
  $("ficha").reset();
  escribirControles();
  lienzo?.borrar();
  huellaFirma = null;
  huellaConfirma = null;
  if (preparado) {
    for (const a of preparado.archivos) a.bytes = new Uint8Array(0);
  }
  preparado = null;
  for (const u of urlsDemo) URL.revokeObjectURL(u);
  urlsDemo = [];
  $("demo-pdf").removeAttribute("href");
  $("demo-json").removeAttribute("href");
  $("demo-json-texto").textContent = "";
  $("demo-hash").textContent = "";
  $("revision").textContent = "";
  $("revision-ref").textContent = "";
  mensajeEnvio = null;
  $("estado-envio").textContent = "";
  $("detalle-privacidad").open = false;
  $("firma-nombre").textContent = "";
  $("texto-confirma-adulto").textContent = "";
  $("e-firma").textContent = "";
  intentado[1] = intentado[2] = intentado[4] = false;
  ocupado = false;
  $("enviar").disabled = false;
  limpiarErrores();
  mostrar("firma-invalidada", false);
  mostrar("volver-a-firmar", false);
  actualizarVista();
}

function nuevaFicha() {
  if (!vigente(gen)) return;
  limpiarFicha();
  for (const id of ["recibido", "revision-pendiente", "demo-resultado", "panel-envio"]) mostrar(id, false);
  mostrar("ficha", true);
  irAPaso(1);
}

// ------------------------------------------------------------------ enlace

function cerrarSesion() {
  gen++;
  clearTimeout(temporizadorCaducidad);
  sesion = null;
  ocultarPaneles();
  limpiarFicha();
  for (const id of ["reserva-fechas", "privacidad", "tratamiento", "privacidad-version"]) {
    $(id).textContent = "";
  }
}

const CADUCADA = "El enlace de tu reserva ha caducado. Solicita uno nuevo al alojamiento.";

function vigente(g) {
  if (g !== gen || !sesion || window.location.hash !== sesion.hash) return false;
  if (sesion.demo || !caducada(sesion.invitacion, Date.now())) return true;
  retirarFragmento();
  cerrarSesion();
  mostrarInvalido(CADUCADA);
  $("invalido-titulo").focus();
  return false;
}

function vigilarCaducidad(g) {
  if (!vigente(g) || sesion.demo) return;
  const restante = instanteAMs(sesion.invitacion.expiresAt) - Date.now();
  // setTimeout usa un entero de 32 bits. Reprogramar las estancias lejanas.
  temporizadorCaducidad = setTimeout(() => vigilarCaducidad(g), Math.min(restante, 2147483647));
}

async function obtenerClave(entorno) {
  const ruta = rutaClave(entorno);
  if (!ruta) return null;
  const r = await fetch(ruta, { credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer" });
  if (!r.ok) return null;
  return r.json();
}

function pintarEstancia() {
  const inv = sesion.invitacion;
  $("reserva-fechas").textContent = `${t("Entrada")}: ${fechaLarga(inv.entrada)} · ${t("Salida")}: ${fechaLarga(inv.salida)}`;
  pintarLista("privacidad", IDENTIDAD, sesion.aviso);
  pintarLista("tratamiento", TRATAMIENTO, sesion.aviso);
}

function mostrarRegistro() {
  pintarEstancia();
  mostrar("opcion-familia", !sesion.demo);
  mostrar("banner-demo", sesion.demo);
  mostrar("registro", true);
  mostrar("ficha", true);
  $("privacidad-version").textContent = sesion.aviso.version;
  irAPaso(1, false);
  actualizarVista();
}

function iniciarDemo() {
  const hoy = hoyEnMadrid();
  sesion = Object.freeze({
    demo: true, hash: "",
    aviso: crearAviso(),
    invitacion: Object.freeze({
      v: 1, kid: "000000000000000000000000", reservationId: "00000000000000000000000000000de0",
      invitationVersion: 1, env: "demostracion", entrada: sumarDias(hoy, 14), salida: sumarDias(hoy, 16),
      expiresAt: "2999-12-31T23:59:59Z", uploadToken: "",
    }),
  });
  mostrarRegistro();
}

let motivoInvalido;
function mostrarInvalido(texto) {
  motivoInvalido = texto ||
    "Abre el enlace completo de tu reserva. Si no funciona, solicita uno nuevo al alojamiento.";
  $("invalido-texto").textContent = t(motivoInvalido);
  mostrar("ofrecer-demo", cfg.demostracion);
  mostrar("enlace-invalido", true);
}

function retirarFragmento() {
  if (!window.location.hash) return;
  try {
    history.replaceState(null, "", window.location.pathname);
  } catch {
    // Si el navegador bloquea replaceState, el enlace sigue sin dar acceso.
  }
}

async function cargar() {
  cerrarSesion();
  const g = gen;
  // Conservar la URL permite copiarla y revalidarla al recargar. Nunca guardar la ficha.
  const hash = window.location.hash;
  const fragmento = hash.slice(1);
  if (fragmento === "demo" && cfg.demostracion) {
    retirarFragmento();
    iniciarDemo();
    return;
  }
  mostrar("comprobando", true);
  let r;
  try {
    r = await verificarInvitacion(fragmento, { entorno: cfg.entorno, obtenerClave });
  } catch {
    r = { ok: false, motivo: "sin-clave" };
  }
  if (g !== gen || window.location.hash !== hash) return;
  mostrar("comprobando", false);
  if (!r.ok) {
    // Si falla la descarga de la clave, permitir reintentar con una recarga.
    if (r.motivo !== "sin-clave") retirarFragmento();
    if (r.motivo === "caducada") mostrarInvalido(CADUCADA);
    else if (r.motivo === "sin-clave") mostrar("no-disponible", true);
    else mostrarInvalido();
    return;
  }
  const invitacion = r.invitacion;
  const aviso = crearAviso(invitacion.v === 2 ? invitacion.privacidad : undefined);
  if (cfg.subidaReal !== true || (cfg.entorno === "produccion" && !avisoCompleto(aviso))) {
    retirarFragmento();
    mostrar("no-disponible", true);
    return;
  }
  sesion = Object.freeze({ demo: false, invitacion, aviso, hash });
  vigilarCaducidad(g);
  if (sesion) mostrarRegistro();
}

// ------------------------------------------------------------------ datos ficticios (solo demostración)

function rellenarDemo() {
  if (!sesion?.demo) return;
  Object.assign(estado, {
    nombre: "Prueba", apellido1: "Ensayo", apellido2: "", nacDia: "15", nacMes: "3", nacAnio: "1980",
    nacionalidad: "PRT", sexo: "", tipoDocumento: "PAS", numeroDocumento: "DEMO1",
    pais: "PRT", direccion: "Calle de prueba", municipio: "Ficción", codigoPostal: "0123-555",
    tipoContacto: "email", contacto: "a@example.test", responsableMenor: "no",
  });
  escribirControles();
  alCambiarDato();
}

// ------------------------------------------------------------------ inicio

function cambiarIdioma() {
  for (const selector of [selNacionalidad, selPais]) {
    selector.lista.setAttribute("aria-label", t("Países"));
    if (selector.codigo) selector.poner(selector.codigo);
  }
  const ayuda = document.querySelector(".ayuda .whatsapp");
  const url = new URL(ayuda.href);
  url.searchParams.set("text", elegir("Hola, necesito ayuda con el registro de viajeros", "Hello, I need help with guest registration"));
  ayuda.href = url.href;
  document.querySelector(".volver").href = "/?lang=" + document.documentElement.lang;
  if (motivoInvalido) $("invalido-texto").textContent = t(motivoInvalido);
  if (!sesion) return;
  pintarEstancia();
  if (mensajeEnvio) pintarEnvio();
  if ($("ficha").hidden) return;
  const conErrores = !$("resumen-errores").hidden;
  const invalidada = !$("firma-invalidada").hidden;
  actualizarVista();
  irAPaso(paso, false);
  if (paso === 4 && invalidada) {
    mostrar("firma-invalidada", true);
    mostrar("volver-a-firmar", true);
  }
  if (conErrores) {
    const errores = paso === 4 ? errorFirma() :
      validar(estado, { entrada: entrada(), hoy: hoyEnMadrid(), paises: CODIGOS_PAIS, paso });
    if (errores) mostrarErrores(errores);
  }
}

function iniciar() {
  // No funcionar dentro de marcos de otros sitios.
  if (window.top !== window.self) {
    retirarFragmento();
    mostrar("incrustado", true);
    return;
  }

  const sel = $("c-parentesco");
  for (const [codigo, etiqueta] of PARENTESCOS) sel.add(new Option(etiqueta, codigo));
  // Comprobación de coherencia con las reglas
  if (SEXOS.length !== 4 || TIPOS_DOCUMENTO.length !== 4) return;

  selNacionalidad = new SelectorPais($("c-nacionalidad"), (c) => {
    estado.nacionalidad = c;
    alCambiarDato();
    revalidarPaso();
  });
  actualizarMunicipio = selectorMunicipio($("c-municipio"), $("a-municipio"), $("lista-municipios"));
  selPais = new SelectorPais($("c-pais"), (c) => {
    if (estado.pais !== c) {
      estado.municipio = $("c-municipio").value = "";
      estado.codigoPostal = $("c-codigoPostal").value = "";
      estado.sinCodigoPostal = $("c-sinCodigoPostal").checked = false;
    }
    estado.pais = c;
    alCambiarDato();
    revalidarPaso();
  });
  lienzo = new LienzoFirma($("lienzo-firma"), { alCambiar: actualizarFirma });
  $("lienzo-firma").tabIndex = -1;

  const form = $("ficha");
  form.reset(); // descarta valores que el navegador pudiera restaurar
  form.addEventListener("input", (e) => {
    if (e.target.name === "nacionalidad" || e.target.name === "pais") return;
    leerControl(e.target);
    if (e.target.type === "radio" || e.target.type === "checkbox" || e.target.tagName === "SELECT") alCambiarDato();
    else if (["nacDia", "nacAnio", "codigoPostal"].includes(e.target.name)) alCambiarDato();
  });
  form.addEventListener("change", (e) => {
    if (e.target.name === "nacionalidad" || e.target.name === "pais") return;
    leerControl(e.target);
    if (e.target.id === "c-confirmaAdulto") {
      huellaConfirma = e.target.checked ? huella() : null;
      if (e.target.checked) $("e-confirmaAdulto").textContent = "";
    }
    alCambiarDato();
    revalidarPaso();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (paso < 4) continuar(); // Intro nunca envía la ficha
  });
  $("atras").addEventListener("click", () => irAPaso(Math.max(1, paso - 1)));
  $("enviar").addEventListener("click", enviar);
  $("deshacer-firma").addEventListener("click", () => lienzo.deshacer());
  $("borrar-firma").addEventListener("click", () => lienzo.borrar());
  $("volver-a-firmar").addEventListener("click", () => {
    lienzo.borrar();
    mostrar("firma-invalidada", false);
    mostrar("volver-a-firmar", false);
    $("lienzo-firma").scrollIntoView({ block: "center" });
  });
  $("cancelar-envio").addEventListener("click", () => controlador?.abort());
  $("reintentar").addEventListener("click", async () => {
    if (ocupado) return;
    ocupado = true;
    const g = gen;
    try {
      await subirPreparado(g);
    } finally {
      if (g === gen) ocupado = false;
    }
  });
  $("descartar").addEventListener("click", nuevaFicha);
  $("mismo-domicilio").addEventListener("click", () => {
    if (!vigente(gen) || !domicilioSiguiente) return;
    const domicilio = domicilioSiguiente;
    nuevaFicha();
    Object.assign(estado, domicilio);
    escribirControles();
    actualizarVista();
  });
  function terminar() {
    cerrarSesion();
    mostrar("fin-registro", true);
    $("fin-titulo").focus();
  }
  $("terminar").addEventListener("click", terminar);
  $("terminar-revision").addEventListener("click", terminar);
  $("otra-persona").addEventListener("click", nuevaFicha);
  $("otra-persona-revision").addEventListener("click", nuevaFicha);
  $("otra-prueba").addEventListener("click", nuevaFicha);
  $("abrir-demo").addEventListener("click", (e) => {
    e.preventDefault();
    if (!cfg.demostracion) return;
    window.location.hash = "demo";
  });

  if (cfg.demostracion) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton contorno pequeno";
    b.id = "rellenar-demo";
    b.textContent = "Rellenar con datos ficticios";
    b.addEventListener("click", rellenarDemo);
    $("banner-demo").appendChild(b);
  }

  iniciarIdioma(traducciones, cambiarIdioma);
  cambiarIdioma();
  window.addEventListener("hashchange", (e) => {
    if (e.newURL === window.location.href) cargar();
  });
  window.addEventListener("focus", () => vigente(gen));
  document.addEventListener("visibilitychange", () => vigente(gen));
  // Al salir de la página (o al guardarla en la caché de atrás/adelante) se
  // borra todo; al volver se comprueba el enlace de nuevo.
  window.addEventListener("pagehide", cerrarSesion);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) cargar();
  });

  cargar();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
else iniciar();
