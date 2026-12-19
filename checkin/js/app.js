// Registro de viajeros · página /checkin/
//
// Flujo: invitación firmada en el fragmento → verificación local → ficha en
// cuatro pasos → PDF + JSON generados en el navegador → subida PUT a la
// carpeta File Drop de la reserva (PDF primero, JSON después).
//
// Privacidad: sin almacenamiento persistente, sin analítica, sin registros
// en consola. Todo el estado vive en memoria y se borra tras cada envío,
// al cambiar de enlace y al salir de la página.

import { ALOJAMIENTO, configuracionPara, rutaClave } from "./config.js";
import { analizarFragmento, caducada, instanteAMs, verificarInvitacion } from "./invitacion.js";
import {
  PARENTESCOS, SEXOS, TIPOS_DOCUMENTO, camposAplicables, construirViajero, contexto, estadoVacio,
  hoyEnMadrid, limpiarNoAplicables, validar,
} from "./reglas.js";
import { CODIGOS_PAIS, SelectorPais, nombrePais } from "./selector-pais.js";
import { LienzoFirma } from "./firma.js";
import { MAX_PDF, construirJSON, instanteLocal, nuevoSubmissionId, serializarFicha, sha256Hex } from "./ficha.js";
import { DOCUMENTO_TEXTO, SEXO_TEXTO, fechaLegible, generarPDF } from "./pdf.js";
import { crearEnvio, subir } from "./envio.js";
import { IDENTIDAD, ETIQUETAS, TEXTO_PENDIENTE, avisoCompleto, crearAviso, versionValida } from "./privacidad.js";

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
let sesion = null;         // { invitacion, aviso, demo }
let relojCaducidad = null;
let estado = estadoVacio();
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

// ------------------------------------------------------------------ utilidades

function entrada() {
  return sesion ? sesion.invitacion.entrada : "2000-01-01";
}

function fechaLarga(civil) {
  const [a, m, d] = civil.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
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
  for (const id of ["comprobando", "enlace-invalido", "no-disponible", "registro", "recibido",
    "revision-pendiente", "demo-resultado", "panel-envio", "banner-demo"]) mostrar(id, false);
}

// ------------------------------------------------------------------ controles

function leerControl(el) {
  const nombre = el.name;
  if (!nombre || !(nombre in estado)) return;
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
  $("a-numeroDocumento").textContent = ayudaDoc[estado.tipoDocumento] || "";
  $("apellido2-opcional").textContent = estado.tipoDocumento === "NIF" && a.has("tipoDocumento") ? "(obligatorio con DNI)" : "(si lo tienes)";

  const cp = $("c-codigoPostal");
  if (estado.pais === "ESP") {
    cp.inputMode = "numeric";
    $("a-codigoPostal").textContent = "5 cifras.";
  } else if (estado.pais) {
    cp.inputMode = "text";
    $("a-codigoPostal").textContent = "Tal como aparece en tu dirección. Si no tiene, marca la casilla de abajo.";
  } else {
    cp.inputMode = "text";
    $("a-codigoPostal").textContent = "Elige primero el país de residencia.";
  }

  const contacto = $("c-contacto");
  const email = estado.tipoContacto === "email";
  contacto.type = email ? "email" : "tel";
  contacto.inputMode = email ? "email" : "tel";
  $("etiqueta-contacto").textContent = email ? "Correo electrónico" : "Teléfono";

  const menor = ctx.tramo === "menor14" || ctx.tramo === "menor";
  $("etiqueta-parentesco").textContent = menor ? "¿Qué es este menor de esa persona adulta?" : "¿Qué eres tú del menor a tu cargo?";
  $("a-parentesco").textContent = menor
    ? "Elige la relación vista desde el menor. Por ejemplo, si la adulta es su madre, elige «Hijo o hija»."
    : "Elige la relación vista desde ti. Por ejemplo, si eres su madre, elige «Padre o madre». Si no es la misma con todos los menores a tu cargo, elige «Otra relación».";

  const info = $("info-edad");
  if (ctx.edad !== null) {
    const extra = ctx.tramo === "menor14"
      ? " Los datos los aporta la persona adulta responsable; el menor no firma."
      : ctx.tramo === "menor" ? " Necesita documento y su propia firma, y se indica el adulto responsable." : "";
    info.textContent = `El día de la entrada tendrá ${ctx.edad} ${ctx.edad === 1 ? "año" : "años"}.${extra}`;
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
  if (p) p.textContent = mensaje;
  const ref = CONTROL_DE_CAMPO[campo];
  const controles = ref && ref.includes("[") ? document.querySelectorAll(`#ficha ${ref}`) : [controlDe(campo)];
  for (const c of controles) c?.setAttribute("aria-invalid", "true");
  if (campo === "nacimiento") for (const id of ["c-nacMes", "c-nacAnio"]) $(id).setAttribute("aria-invalid", "true");
}

function etiquetaDe(campo) {
  const el = document.querySelector(`#ficha [data-campo="${campo}"] legend, #ficha label[for="c-${campo}"]`);
  if (campo === "firma") return "Firma";
  if (campo === "confirmaAdulto") return "Confirmación del adulto";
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
    b.textContent = `${etiquetaDe(c)}: ${errores[c]}`;
    b.addEventListener("click", () => enfocarCampo(c));
    li.appendChild(b);
    lista.appendChild(li);
  }
  $("resumen-titulo").textContent = campos.length === 1 ? "Revisa este dato" : `Revisa estos ${campos.length} datos`;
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
  $("paso-titulo").textContent = `Paso ${n} de 4: ${TITULOS_PASO[n]}`;
  mostrar("atras", n > 1);
  mostrar("continuar", n < 4);
  mostrar("enviar", n === 4);
  $("enviar").textContent = sesion?.demo ? "Generar PDF y JSON de prueba" : "Enviar ficha";
  // El mismo aviso, antes del primer campo y al final de la revisión.
  if (n === 1) document.querySelector('#ficha .paso[data-paso="1"] legend').after($("aviso-privacidad"));
  if (n === 3) {
    pintarRevision();
    $("revision").after($("aviso-privacidad"));
  }
  if (n === 4) prepararFirma();
  if (enfocar) {
    $("paso-titulo").focus({ preventScroll: true });
    $("ficha").scrollIntoView({ block: "start" });
  }
}

function continuar() {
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
    h.textContent = titulo;
    cab.appendChild(h);
    if (pasoCorregir) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "boton contorno pequeno";
      b.textContent = "Corregir";
      b.setAttribute("aria-label", `Corregir ${titulo.toLowerCase()}`);
      b.addEventListener("click", () => irAPaso(pasoCorregir));
      cab.appendChild(b);
    }
    s.appendChild(cab);
    const dl = document.createElement("dl");
    for (const [k, val] of filas) {
      const dt = document.createElement("dt");
      dt.textContent = k;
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
    ["Nacionalidad", nombrePais(v.nacionalidad)], ["Sexo", SEXO_TEXTO[v.sexo]],
    ["Documento", DOCUMENTO_TEXTO[v.tipoDocumento]],
  ];
  if (v.tipoDocumento) filas1.push(["Número de documento", v.numeroDocumento]);
  if (v.soporteDocumento) filas1.push(["Número de soporte", v.soporteDocumento]);
  grupo("Identidad", filas1, 1);
  const filas2 = [
    ["País de residencia", nombrePais(v.pais)], ["Dirección", v.direccion], ["Municipio", v.municipio],
    ["Código postal", v.codigoPostal || (issues.length ? "Sin código postal (lo revisará el alojamiento)" : "")],
    ["Contacto", v.contacto],
  ];
  if (v.acompanante) filas2.push(["Adulto responsable", v.acompanante]);
  if (v.parentesco) filas2.push(["Relación", PARENTESCO_TEXTO[v.parentesco]]);
  grupo("Domicilio y contacto", filas2, 2);
}

function pintarLista(dl, etiquetas, aviso) {
  dl.textContent = "";
  for (const [k, etiqueta] of etiquetas) {
    const dt = document.createElement("dt");
    dt.textContent = etiqueta;
    const dd = document.createElement("dd");
    dd.dir = "auto";
    dd.textContent = aviso[k] || TEXTO_PENDIENTE;
    if (!aviso[k]) dd.className = "pendiente";
    dl.append(dt, dd);
  }
}

function pintarPrivacidad(aviso) {
  mostrar("privacidad-sin-identidad", !aviso.responsable);
  pintarLista($("privacidad"), aviso.responsable ? IDENTIDAD : [], aviso);
  pintarLista($("privacidad-textos"), ETIQUETAS, aviso);
  $("privacidad-version").textContent = aviso.version;
}

// ------------------------------------------------------------------ firma

function prepararFirma() {
  const { viajero: v, tramo } = construirViajero(estado, entrada());
  const menor14 = tramo === "menor14";
  mostrar("bloque-firma", !menor14);
  mostrar("bloque-menor", menor14);
  $("firma-nombre").textContent = `${v.nombre} ${v.apellido1} ${v.apellido2}`.trim();
  $("texto-confirma-adulto").textContent =
    `Soy ${estado.acompNombre.trim()} ${estado.acompApellido.trim()}, la persona adulta responsable, y aporto los datos de este menor.`;
  const h = huella();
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
  const inv = Object.freeze({ reservationId, invitationVersion, entrada, salida });
  const privacyVersion = sesion.aviso.version;
  const demostracion = sesion.demo;
  const { viajero, issues, signatureStatus } = construirViajero(estado, inv.entrada);
  const congelado = Object.freeze({ ...viajero });
  const submissionId = nuevoSubmissionId();
  const createdAt = instanteLocal(new Date());
  const firmaPNG = signatureStatus === "signed" ? lienzo.png() : null;
  const [JsPDF, fuentes] = await Promise.all([cargarJsPDF(), cargarFuentes()]);
  if (!vigente(g)) return null;
  const pdf = generarPDF(JsPDF, fuentes, {
    invitacion: inv, submissionId, createdAt, viajero: congelado, signatureStatus, issues,
    privacyVersion, firmaPNG, nombrePais, parentescoTexto: (c) => PARENTESCO_TEXTO[c],
    alojamiento: ALOJAMIENTO, demostracion,
  });
  if (pdf.length > MAX_PDF) throw new Error("PDF demasiado grande");
  const sha256 = await sha256Hex(pdf);
  if (!vigente(g)) return null;
  const objeto = construirJSON({
    invitacion: inv, submissionId, createdAt, viajero: congelado, privacyVersion,
    signatureStatus, issues, sha256,
  });
  const json = serializarFicha(objeto);
  return { ...crearEnvio({ submissionId, pdf, json }), objeto, sha256 };
}

// ------------------------------------------------------------------ envío

function estadoEnvio(texto, { cancelar = false, reintentar = false, descartar = false } = {}) {
  $("estado-envio").textContent = texto;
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
        const pareja = await preparar(g);
        if (!vigente(g)) return;
        preparado = pareja;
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
    fetch: (...args) => {
      // Comprobar también entre el PUT del PDF y el del JSON.
      if (!vigente(g)) throw new Error("Sesión finalizada");
      return fetch(...args);
    },
    alProgresar: (i, total) => {
      if (g === gen) estadoEnvio(`Enviando la ficha (parte ${i + 1} de ${total})…`, { cancelar: true });
    },
  });
  if (!vigente(g)) return;
  controlador = null;
  const ref = preparado.submissionId.slice(0, 8);
  switch (res.resultado) {
    case "recibido":
      limpiarFicha();
      mostrar("panel-envio", false);
      mostrar("recibido", true);
      $("recibido-titulo").focus();
      break;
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
      { reintentar: true, descartar: true });
      $("reintentar").focus();
      break;
    default: {
      const textos = {
        permiso: "Este enlace ya no admite fichas. Solicita uno nuevo al alojamiento.",
        espacio: "El alojamiento no puede recibir fichas ahora mismo. Inténtalo más tarde o escríbenos.",
        tamano: "El alojamiento no puede recibir esta ficha. Escríbenos y te ayudamos.",
        ocupado: "El servidor está ocupado. Espera un momento y vuelve a intentarlo.",
        conflicto: `No hemos podido guardar la ficha. Escríbenos indicando la referencia ${ref}.`,
        cancelado: "Has cancelado el envío.",
      };
      estadoEnvio(textos[res.motivo] || "No hemos podido enviar la ficha. Inténtalo más tarde o escríbenos.",
        { reintentar: res.motivo !== "conflicto", descartar: true });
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

function mostrarCaducada() {
  cerrarSesion();
  mostrarInvalido("El enlace de tu reserva ha caducado. Solicita uno nuevo al alojamiento.");
  $("invalido-titulo").focus();
}

function vigente(g) {
  if (g !== gen || !sesion) return false;
  // La URL cambia antes de que el navegador entregue el evento hashchange.
  if (sesion.invitacion.v === 2 && location.hash) return false;
  if (sesion.demo || !caducada(sesion.invitacion, Date.now())) return true;
  mostrarCaducada();
  return false;
}

function vigilarCaducidad(g) {
  if (!vigente(g) || sesion.demo) return;
  const restante = instanteAMs(sesion.invitacion.expiresAt) - Date.now();
  relojCaducidad = setTimeout(() => vigilarCaducidad(g), Math.min(restante, 2147483647));
}

// ------------------------------------------------------------------ limpieza

/** Borra datos, firma y documentos temporales. Conserva solo la invitación. */
function limpiarFicha() {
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
  $("estado-envio").textContent = "";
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

function cerrarSesion() {
  gen += 1;
  clearTimeout(relojCaducidad);
  sesion = null;
  limpiarFicha();
  ocultarPaneles();
  $("privacidad-detalles").open = false;
  for (const id of ["privacidad", "privacidad-textos", "privacidad-version", "reserva-fechas"]) {
    $(id).textContent = "";
  }
}

// ------------------------------------------------------------------ enlace

async function obtenerClave(entorno) {
  const ruta = rutaClave(entorno);
  if (!ruta) return null;
  const r = await fetch(ruta, { credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer" });
  if (!r.ok) return null;
  return r.json();
}

function mostrarRegistro(inv, aviso, demo) {
  sesion = Object.freeze({ invitacion: inv, aviso, demo });
  vigilarCaducidad(gen);
  if (!sesion) return;
  $("reserva-fechas").textContent = `Entrada: ${fechaLarga(inv.entrada)} · Salida: ${fechaLarga(inv.salida)}`;
  mostrar("banner-demo", sesion.demo);
  mostrar("registro", true);
  mostrar("ficha", true);
  pintarPrivacidad(aviso);
  irAPaso(1, false);
  actualizarVista();
}

function iniciarDemo() {
  const hoy = hoyEnMadrid();
  const inv = Object.freeze({
    v: 1, kid: "000000000000000000000000", reservationId: "00000000000000000000000000000de0",
    invitationVersion: 1, env: "demostracion", entrada: sumarDias(hoy, 14), salida: sumarDias(hoy, 16),
    expiresAt: "2999-12-31T23:59:59Z", uploadToken: "",
  });
  mostrarRegistro(inv, crearAviso(inv), true);
}

function mostrarInvalido(texto) {
  $("invalido-texto").textContent = texto ||
    "Abre el enlace completo de tu reserva. Si no funciona, solicita uno nuevo al alojamiento.";
  mostrar("ofrecer-demo", cfg.demostracion);
  mostrar("enlace-invalido", true);
}

const textoNoDisponible = $("no-disponible-texto").textContent;

async function cargar() {
  cerrarSesion();
  const g = gen;
  $("no-disponible-texto").textContent = textoNoDisponible;
  const fragmento = window.location.hash.slice(1);
  if (fragmento === "demo" && cfg.demostracion) {
    iniciarDemo();
    return;
  }
  const formatoValido = analizarFragmento(fragmento).ok;
  // v2 contiene información legible. Retirarla antes de la primera petición
  // sin crear otra entrada de historial. Mantener la recarga de ensayos v1.
  const ensayoV1 = cfg.entorno === "pruebas" && formatoValido && fragmento.startsWith("v1.");
  if (fragmento && !ensayoV1) {
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {
      mostrarInvalido();
      return;
    }
  }
  if (!formatoValido || !cfg.entorno) {
    mostrarInvalido();
    return;
  }
  mostrar("comprobando", true);
  let r;
  try {
    r = await verificarInvitacion(fragmento, { entorno: cfg.entorno, obtenerClave, ahoraMs: Date.now() });
  } catch {
    r = { ok: false, motivo: "sin-clave" };
  }
  if (g !== gen || location.hash.slice(1) !== (ensayoV1 ? fragmento : "")) return;
  mostrar("comprobando", false);
  if (!r.ok) {
    if (r.motivo === "caducada") mostrarCaducada();
    else if (r.motivo === "sin-clave") mostrar("no-disponible", true);
    else mostrarInvalido();
    return;
  }
  const inv = r.invitacion;
  if (caducada(inv, Date.now())) return mostrarCaducada();
  if (cfg.entorno === "produccion" && inv.v === 1) {
    $("no-disponible-texto").textContent = "Falta la información del responsable. Solicita una invitación nueva al alojamiento.";
    mostrar("no-disponible", true);
    return;
  }
  const aviso = crearAviso(inv);
  if (!cfg.subidaReal || !versionValida(aviso.version) || (cfg.entorno === "produccion" && !avisoCompleto(aviso))) {
    mostrar("no-disponible", true);
    return;
  }
  mostrarRegistro(inv, aviso, false);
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

function iniciar() {
  // No funcionar dentro de marcos de otros sitios.
  if (window.top !== window.self) {
    mostrar("incrustado", true);
    return;
  }

  const sel = $("c-parentesco");
  for (const [c, t] of PARENTESCOS) sel.add(new Option(t, c));
  // Comprobación de coherencia con las reglas
  if (SEXOS.length !== 4 || TIPOS_DOCUMENTO.length !== 4) return;

  selNacionalidad = new SelectorPais($("c-nacionalidad"), (c) => {
    estado.nacionalidad = c;
    alCambiarDato();
    revalidarPaso();
  });
  selPais = new SelectorPais($("c-pais"), (c) => {
    estado.pais = c;
    alCambiarDato();
    revalidarPaso();
  });
  lienzo = new LienzoFirma($("lienzo-firma"), {
    alCambiar: () => {
      huellaFirma = lienzo.vacia() ? null : huella();
      if (!lienzo.vacia()) {
        mostrar("firma-invalidada", false);
        $("e-firma").textContent = "";
        $("lienzo-firma").removeAttribute("aria-invalid");
      }
    },
  });
  $("lienzo-firma").tabIndex = -1;

  const form = $("ficha");
  form.reset(); // descarta valores que el navegador pudiera restaurar
  form.addEventListener("input", (e) => {
    if (e.target.name === "nacionalidad" || e.target.name === "pais") return;
    leerControl(e.target);
    if (e.target.type === "radio" || e.target.type === "checkbox" || e.target.tagName === "SELECT") alCambiarDato();
    else if (["nacDia", "nacAnio"].includes(e.target.name)) alCambiarDato();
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
  $("otra-persona").addEventListener("click", nuevaFicha);
  $("otra-persona-revision").addEventListener("click", nuevaFicha);
  $("otra-prueba").addEventListener("click", nuevaFicha);
  $("abrir-demo").addEventListener("click", (e) => {
    e.preventDefault();
    if (!cfg.demostracion) return;
    if (window.location.hash === "#demo") cargar();
    else window.location.hash = "demo";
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

  window.addEventListener("hashchange", (e) => {
    if (e.newURL === location.href) cargar();
  });
  document.addEventListener("visibilitychange", () => vigente(gen));
  window.addEventListener("focus", () => vigente(gen));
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
