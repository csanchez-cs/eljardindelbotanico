import { CONFIG } from "./config.js";
import { elegir, iniciarIdioma } from "../idioma.js";

iniciarIdioma({
  "Casa rural con piscina en Doñana | El Jardín del Botánico": "Country house with a pool near Doñana · El Jardín del Botánico",
  "Principal": "Main",
  "La casa": "The house",
  "Comodidades": "Amenities",
  "Galería": "Gallery",
  "Entorno": "Local area",
  "Opiniones": "Reviews",
  "Disponibilidad": "Availability",
  "Contacto": "Contact",
  "Reservar": "Book",
  "Abrir menú": "Open menu",
  "Casa rural con piscina privada y jardín en Hinojos (Huelva), junto a Doñana.": "Holiday home with a private pool and garden in Hinojos, Huelva, near Doñana.",
  "Consulta la disponibilidad directamente con el alojamiento.": "Contact us directly to check availability.",
  "Llamar al +34 623 81 99 00": "Call +34 623 81 99 00",
  "Llegada": "Check-in",
  "Salida": "Check-out",
  "Viajeros": "Guests",
  "Datos del alojamiento": "Property details",
  "Opiniones de huéspedes": "Guest reviews",
  "Opiniones anteriores": "Previous reviews",
  "Más opiniones": "More reviews",
  "Secciones": "Sections",
  "· Todos los derechos reservados": "· All rights reserved",
  "Contactar por WhatsApp": "Contact us on WhatsApp",
  "Visor de fotos": "Photo viewer",
  "Cerrar visor": "Close viewer",
  "Foto anterior": "Previous photo",
  "Foto siguiente": "Next photo"
}, () => {
  const url = new URL(location.href);
  url.searchParams.set("lang", document.documentElement.lang);
  try {
    sessionStorage.setItem("reservaIdioma", JSON.stringify([fLlegada.value, fSalida.value, fViajeros.value]));
  } catch { /* El cambio de idioma también funciona sin almacenamiento. */ }
  location.replace(url);
});

const $ = id => document.getElementById(id);
function crear(etiqueta, clase, texto){
  const e = document.createElement(etiqueta);
  if(clase) e.className = clase;
  if(texto != null) e.textContent = texto;
  return e;
}

/* Iconos (fijos, no proceden de CONFIG) */
const ICONO = {
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>',
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  externo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/></svg>',
  izq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  der: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};
/* Crea un enlace-botón con icono opcional; el texto siempre como texto plano */
function boton(clase, href, texto, icono, externo){
  const a = crear("a", "boton " + clase);
  a.href = href;
  if(externo){ a.target = "_blank"; a.rel = "noopener"; }
  if(icono) a.insertAdjacentHTML("beforeend", ICONO[icono]);
  a.append(crear("span", null, texto));
  return a;
}

const telHref = "tel:" + CONFIG.telefono.replace(/\s/g, "");
const waHref = msg => "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(msg);
const msgBase = elegir("Hola, me gustaría consultar la disponibilidad de ", "Hello, I’d like to check availability at ") + CONFIG.nombre;

/* ---------- Textos ---------- */
document.querySelectorAll("[data-texto]").forEach(el => { el.textContent = CONFIG[el.dataset.texto] || ""; });
document.querySelectorAll("[data-texto-html]").forEach(el => { el.innerHTML = CONFIG[el.dataset.textoHtml] || ""; });
/* El título de la pestaña (<title>) se define en el HTML, en el bloque
   «METADATOS SEO Y REDES SOCIALES»: no se sobrescribe aquí para que
   coincida con lo que leen Google y las redes sociales. */
$("anio").textContent = new Date().getFullYear();
if(CONFIG.enlaceAirbnb) $("enlace-resenas").href = CONFIG.enlaceAirbnb + "#reviews";
else $("enlace-resenas").remove();
$("boton-ver-casa").insertAdjacentHTML("beforeend", ICONO.flecha);

/* ---------- Fotos ---------- */
function crearFoto(foto, prioritaria){
  const img = new Image();
  img.className = "foto";
  img.alt = foto.alt || foto.titulo || "";
  img.decoding = "async";
  if(prioritaria) img.fetchPriority = "high"; else img.loading = "lazy";
  img.addEventListener("load", () => img.classList.add("cargada"));
  img.addEventListener("error", () => {
    const hueco = crear("div", "hueco-foto");
    hueco.append(crear("strong", null, elegir("Falta esta foto", "Photo unavailable")), crear("span", null, elegir("Guarda tu imagen como:", "Expected image file")), crear("code", null, foto.src));
    img.replaceWith(hueco);
  });
  img.src = foto.src;
  return img;
}
$("foto-portada").append(crearFoto(CONFIG.fotoPortada, true));
$("foto-sobre").append(crearFoto(CONFIG.fotoCasa));
$("foto-entorno").append(crearFoto(CONFIG.fotoEntorno));
if(CONFIG.fotoReserva && CONFIG.fotoReserva.src) $("foto-reserva").append(crearFoto(CONFIG.fotoReserva));

/* ---------- Cifras ---------- */
CONFIG.cifras.forEach((c, i) => {
  const d = crear("div", "cifra revelar" + (i ? " d" + i : ""));
  d.append(crear("div", "num", c.num), crear("div", "etq", c.texto));
  $("lista-cifras").append(d);
});

/* ---------- Capacidad como etiquetas ---------- */
CONFIG.capacidad.split("·").map(t => t.trim()).filter(Boolean).forEach(t => $("chips-capacidad").append(crear("li", "chip", t)));

/* ---------- Comodidades ---------- */
CONFIG.servicios.forEach((s, i) => {
  const item = crear("article", "bento-item revelar d" + (i % 3 + 1));
  if(s.foto){
    item.classList.add("con-foto");
    item.append(crearFoto({ src: s.foto, alt: "" }));
  }
  if(s.tamano === "grande") item.classList.add("grande");
  if(s.tamano === "ancho") item.classList.add("ancho");
  const cuerpo = crear("div", "bento-cuerpo");
  cuerpo.append(crear("span", "icono", s.icono), crear("h3", null, s.titulo), crear("p", null, s.texto));
  item.append(cuerpo);
  $("lista-servicios").append(item);
});

/* ---------- Galería ---------- */
const visibles = CONFIG.galeriaVisibles || CONFIG.galeria.length;
CONFIG.galeria.forEach((foto, i) => {
  const fig = crear("figure", "revelar d" + (i % 3 + 1) + (i >= visibles ? " oculta" : ""));
  fig.tabIndex = 0;
  fig.setAttribute("role", "button");
  fig.setAttribute("aria-label", elegir("Ampliar foto: ", "Enlarge photo: ") + (foto.titulo || elegir("foto ", "photo ") + (i + 1)));
  fig.append(crearFoto(foto));
  if(foto.titulo) fig.append(crear("figcaption", null, foto.titulo));
  fig.addEventListener("click", () => abrirVisor(i));
  fig.addEventListener("keydown", e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); abrirVisor(i); } });
  $("lista-galeria").append(fig);
});
if(CONFIG.galeria.length > visibles){
  const verTodas = $("ver-todas");
  verTodas.hidden = false;
  verTodas.textContent = elegir("Ver las ", "View all ") + CONFIG.galeria.length + elegir(" fotos", " photos");
  verTodas.addEventListener("click", () => {
    document.querySelectorAll("#lista-galeria .oculta").forEach(f => f.classList.remove("oculta"));
    verTodas.hidden = true;
  });
}

/* ---------- Ubicación ---------- */
if(CONFIG.mapaEmbed){
  const mapa = crear("iframe");
  mapa.src = CONFIG.mapaEmbed + elegir("", "&hl=en");
  mapa.title = elegir("Mapa: ", "Map: ") + CONFIG.direccion;
  mapa.loading = "lazy";
  mapa.referrerPolicy = "no-referrer-when-downgrade";
  $("mapa").append(mapa);
  (CONFIG.distancias || []).forEach(d => {
    const li = crear("li");
    li.append(crear("span", null, d.lugar), crear("b", null, d.tiempo));
    $("lista-distancias").append(li);
  });
} else {
  $("ubicacion").remove();
  document.querySelectorAll('a[href="#ubicacion"]').forEach(a => a.parentElement.remove());
}

/* ---------- Disponibilidad ---------- */
if(CONFIG.whatsapp) $("acciones-directas").append(boton("whatsapp bloque", waHref(msgBase), elegir("Reservar por WhatsApp", "Book via WhatsApp"), "wa", true));
$("acciones-directas").append(boton("bloque", telHref, elegir("Llamar: ", "Call: ") + CONFIG.telefono, "tel"));
const enlacesAirbnb = [], enlacesBooking = [];
if(CONFIG.enlaceAirbnb){
  const a = boton("contorno", CONFIG.enlaceAirbnb, "Airbnb", "externo", true);
  enlacesAirbnb.push(a); $("plataformas-reserva").append(a);
}
if(CONFIG.enlaceBooking){
  const a = boton("contorno", CONFIG.enlaceBooking, "Booking.com", "externo", true);
  enlacesBooking.push(a); $("plataformas-reserva").append(a);
}
if(!CONFIG.enlaceAirbnb && !CONFIG.enlaceBooking) $("bloque-plataformas").remove();
if(CONFIG.normas && CONFIG.normas.length){
  CONFIG.normas.forEach(n => {
    const li = crear("li");
    li.insertAdjacentHTML("beforeend", ICONO.check);
    li.append(crear("span", null, n));
    $("lista-normas").append(li);
  });
} else {
  $("bloque-normas").remove();
}
const calendarios = (CONFIG.calendarios || []).filter(c => c.id);
if(calendarios.length){
  const params = new URLSearchParams({ ctz: CONFIG.calendarioZonaHoraria || "Europe/Madrid", hl: document.documentElement.lang, showCalendars: "0", showPrint: "0" });
  calendarios.forEach(c => { params.append("src", c.id); if(c.color) params.append("color", c.color); });
  const cal = crear("iframe");
  cal.src = "https://calendar.google.com/calendar/embed?" + params;
  cal.title = elegir("Calendario de disponibilidad", "Availability calendar");
  cal.loading = "lazy";
  $("calendario-container").append(cal);
  if(calendarios.length > 1){
    const leyenda = crear("ul", "calendario-leyenda");
    calendarios.forEach(c => {
      const li = crear("li"), punto = crear("span");
      punto.style.background = c.color || "var(--oliva)";
      li.append(punto, c.nombre);
      leyenda.append(li);
    });
    $("calendario-container").append(leyenda);
  }
} else {
  $("calendario-container").remove();
  $("dispo-grid").classList.add("sin-calendario");
}

/* ---------- Tarjeta de fechas de la portada ---------- */
const fLlegada = $("f-llegada"), fSalida = $("f-salida"), fViajeros = $("f-viajeros"), rcInfo = $("rc-info");
const isoLocal = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const sumarDias = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoLocal(d); };
const legible = iso => iso.split("-").reverse().join("/");
const noches = () => (fLlegada.value && fSalida.value) ? Math.round((new Date(fSalida.value) - new Date(fLlegada.value)) / 86400000) : 0;

const hoyMadrid = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
fLlegada.min = hoyMadrid();
fSalida.min = sumarDias(fLlegada.min, 1);
for(let n = 1; n <= CONFIG.maxViajeros; n++){
  const op = crear("option", null, n + (n === 1 ? elegir(" viajero", " guest") : elegir(" viajeros", " guests")));
  op.value = n;
  if(n === 2) op.selected = true;
  fViajeros.append(op);
}
$("rc-enviar").insertAdjacentHTML("beforeend", CONFIG.whatsapp ? ICONO.wa : ICONO.tel);
$("rc-enviar").append(crear("span", null, CONFIG.whatsapp ? elegir("Consultar por WhatsApp", "Ask via WhatsApp") : elegir("Llamar para reservar", "Call to book")));
$("rc-llamar").href = telHref;
$("rc-llamar").insertAdjacentHTML("beforeend", ICONO.tel);
$("rc-llamar").append(crear("span", null, elegir("Llamar", "Call")));
if(CONFIG.enlaceAirbnb){
  const a = crear("a", null, "Airbnb"); a.href = CONFIG.enlaceAirbnb; a.target = "_blank"; a.rel = "noopener";
  enlacesAirbnb.push(a); $("rc-plataformas").append(a);
}
if(CONFIG.enlaceBooking){
  const a = crear("a", null, "Booking"); a.href = CONFIG.enlaceBooking; a.target = "_blank"; a.rel = "noopener";
  enlacesBooking.push(a); $("rc-plataformas").append(a);
}

/* Las plataformas piden adultos y menores por separado. Solo enviamos fechas. */
function errorFechas(){
  if(fLlegada.value && fLlegada.value < hoyMadrid())
    return elegir("La llegada no puede ser anterior a hoy.", "Check-in cannot be in the past.");
  if((fLlegada.value || fSalida.value) && noches() <= 0)
    return elegir("Revisa las fechas: la salida debe ser posterior a la llegada.", "Please choose a check-out date after check-in.");
  return "";
}

function enlaceConFechas(base, pLlegada, pSalida, n){
  try{
    const u = new URL(base);
    if(n > 0){
      u.searchParams.set(pLlegada, fLlegada.value);
      u.searchParams.set(pSalida, fSalida.value);
    }
    return u.toString();
  }catch(e){ return base; }
}
function actualizarTarjeta(){
  const error = errorFechas();
  rcInfo.classList.toggle("error", Boolean(error));
  const n = error ? 0 : noches();
  rcInfo.textContent = n > 0 ? n + (n === 1 ? elegir(" noche", " night") : elegir(" noches", " nights")) + elegir(" · del ", " · from ") + legible(fLlegada.value) + elegir(" al ", " to ") + legible(fSalida.value) : error;
  enlacesAirbnb.forEach(a => a.href = enlaceConFechas(CONFIG.enlaceAirbnb, "check_in", "check_out", n));
  enlacesBooking.forEach(a => a.href = enlaceConFechas(CONFIG.enlaceBooking, "checkin", "checkout", n));
  return !error;
}
try {
  const datos = sessionStorage.getItem("reservaIdioma");
  if(datos){
    sessionStorage.removeItem("reservaIdioma");
    const [llegada, salida, viajeros] = JSON.parse(datos);
    fLlegada.value = llegada;
    fSalida.value = salida;
    if(fLlegada.value) fSalida.min = sumarDias(fLlegada.value, 1);
    if([...fViajeros.options].some(op => op.value === viajeros)) fViajeros.value = viajeros;
  }
} catch { /* Sin datos recuperables. */ }

fLlegada.addEventListener("change", () => {
  fSalida.min = sumarDias(fLlegada.value || fLlegada.min, 1);
  if(fLlegada.value){
    if(!fSalida.value || fSalida.value <= fLlegada.value) fSalida.value = sumarDias(fLlegada.value, 2);
  }
  actualizarTarjeta();
});
fSalida.addEventListener("change", actualizarTarjeta);
fViajeros.addEventListener("change", actualizarTarjeta);
$("form-reserva").addEventListener("submit", e => {
  e.preventDefault();
  if(!actualizarTarjeta()) return;
  if(!CONFIG.whatsapp){ location.href = telHref; return; }
  const v = fViajeros.value + (fViajeros.value === "1" ? elegir(" viajero", " guest") : elegir(" viajeros", " guests"));
  const fechas = noches() > 0 ? elegir(" del ", " from ") + legible(fLlegada.value) + elegir(" al ", " to ") + legible(fSalida.value) + " (" + noches() + (noches() === 1 ? elegir(" noche)", " night)") : elegir(" noches)", " nights)")) : "";
  window.open(waHref(msgBase + fechas + elegir(" para ", " for ") + v + "."), "_blank", "noopener");
});
actualizarTarjeta();

/* ---------- Opiniones (carrusel) ---------- */
const carrusel = $("lista-opiniones");
CONFIG.opiniones.forEach(o => {
  const art = crear("article", "opinion");
  const autor = crear("div", "autor");
  const datos = crear("div");
  datos.append(crear("b", null, o.autor));
  if(o.fecha) datos.append(crear("small", null, o.fecha));
  autor.append(crear("span", "avatar", (o.autor || "·").trim().charAt(0).toUpperCase()), datos);
  const estrellas = crear("div", "estrellas", "★★★★★");
  estrellas.setAttribute("aria-label", elegir("5 estrellas", "5 stars"));
  art.append(estrellas, crear("blockquote", null, "«" + o.texto + "»"), autor);
  carrusel.append(art);
});
$("op-ant").innerHTML = ICONO.izq;
$("op-sig").innerHTML = ICONO.der;
const pasoCarrusel = () => (carrusel.firstElementChild ? carrusel.firstElementChild.offsetWidth + 20 : 300);
$("op-ant").addEventListener("click", () => carrusel.scrollBy({ left: -pasoCarrusel(), behavior: "smooth" }));
$("op-sig").addEventListener("click", () => carrusel.scrollBy({ left: pasoCarrusel(), behavior: "smooth" }));
function estadoCarrusel(){
  $("op-ant").disabled = carrusel.scrollLeft < 8;
  $("op-sig").disabled = carrusel.scrollLeft + carrusel.clientWidth > carrusel.scrollWidth - 8;
}
carrusel.addEventListener("scroll", estadoCarrusel, { passive: true });
window.addEventListener("resize", estadoCarrusel);
estadoCarrusel();

/* ---------- Bloque final y pie ---------- */
if(CONFIG.whatsapp) $("botones-cta").append(boton("whatsapp", waHref(elegir("Hola, me gustaría reservar ", "Hello, I’d like to book ") + CONFIG.nombre), elegir("Reservar por WhatsApp", "Book via WhatsApp"), "wa", true));
$("botones-cta").append(boton("claro", telHref, elegir("Llamar: ", "Call: ") + CONFIG.telefono, "tel"));
if(CONFIG.enlaceAirbnb) $("botones-cta").append(boton("cristal", CONFIG.enlaceAirbnb, elegir("También en Airbnb", "Also on Airbnb"), "externo", true));

function itemPie(texto, href, externo){
  const li = crear("li"), a = crear("a", null, texto);
  a.href = href;
  if(externo){ a.target = "_blank"; a.rel = "noopener"; }
  li.append(a);
  $("pie-contacto").append(li);
}
itemPie(CONFIG.direccion, CONFIG.enlaceMapa, true);
itemPie(CONFIG.telefono, telHref);
if(CONFIG.whatsapp) itemPie("WhatsApp", waHref(msgBase), true);
if(CONFIG.email) itemPie(CONFIG.email, "mailto:" + CONFIG.email);

/* ---------- WhatsApp flotante y barra móvil ---------- */
if(CONFIG.whatsapp){
  $("wa-float").href = waHref(msgBase);
  $("wa-float").innerHTML = ICONO.wa;
  $("barra-movil").append(boton("whatsapp", waHref(msgBase), "WhatsApp", "wa", true));
} else {
  $("wa-float").remove();
}
$("barra-movil").append(boton("", telHref, elegir("Llamar", "Call"), "tel"));
if(!CONFIG.whatsapp) $("barra-movil").style.gridTemplateColumns = "1fr";

/* ---------- Visor de fotos ---------- */
const visor = $("visor"), visorImg = $("visor-img"), miniaturas = $("miniaturas");
let fotoActual = 0, focoPrevio = null;
$("visor-cerrar").innerHTML = ICONO.cerrar;
$("visor-ant").innerHTML = ICONO.izq;
$("visor-sig").innerHTML = ICONO.der;
visorImg.addEventListener("load", () => visorImg.classList.add("cargada"));

function mostrarFoto(){
  const f = CONFIG.galeria[fotoActual];
  visorImg.classList.remove("cargada");
  visorImg.src = f.src;
  visorImg.alt = f.titulo || "";
  $("visor-pie").textContent = f.titulo || "";
  $("visor-contador").textContent = (fotoActual + 1) + " / " + CONFIG.galeria.length;
  [...miniaturas.children].forEach((b, i) => {
    b.classList.toggle("activa", i === fotoActual);
    b.setAttribute("aria-current", i === fotoActual ? "true" : "false");
  });
  const activa = miniaturas.children[fotoActual];
  if(activa) activa.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  const sig = new Image(); sig.src = CONFIG.galeria[(fotoActual + 1) % CONFIG.galeria.length].src;
}
function abrirVisor(i){
  if(!miniaturas.children.length){
    CONFIG.galeria.forEach((f, j) => {
      const b = crear("button");
      b.type = "button";
      b.setAttribute("aria-label", elegir("Ver foto ", "View photo ") + (j + 1) + (f.titulo ? ": " + f.titulo : ""));
      const m = new Image(); m.src = f.src; m.alt = ""; m.loading = "lazy";
      b.append(m);
      b.addEventListener("click", () => { fotoActual = j; mostrarFoto(); });
      miniaturas.append(b);
    });
  }
  focoPrevio = document.activeElement;
  fotoActual = i;
  visor.classList.add("abierto");
  document.body.style.overflow = "hidden";
  mostrarFoto();
  $("visor-cerrar").focus();
}
function cerrarVisor(){
  visor.classList.remove("abierto");
  document.body.style.overflow = "";
  if(focoPrevio) focoPrevio.focus();
}
function moverFoto(paso){
  fotoActual = (fotoActual + paso + CONFIG.galeria.length) % CONFIG.galeria.length;
  mostrarFoto();
}
$("visor-cerrar").addEventListener("click", cerrarVisor);
$("visor-ant").addEventListener("click", () => moverFoto(-1));
$("visor-sig").addEventListener("click", () => moverFoto(1));
$("visor-escena").addEventListener("click", e => { if(e.target === e.currentTarget) cerrarVisor(); });
document.addEventListener("keydown", e => {
  if(!visor.classList.contains("abierto")) return;
  if(e.key === "Escape") cerrarVisor();
  if(e.key === "ArrowLeft") moverFoto(-1);
  if(e.key === "ArrowRight") moverFoto(1);
  if(e.key === "Tab"){
    const focos = [...visor.querySelectorAll("button")];
    const primero = focos[0], ultimo = focos[focos.length - 1];
    if(e.shiftKey && document.activeElement === primero){ e.preventDefault(); ultimo.focus(); }
    else if(!e.shiftKey && document.activeElement === ultimo){ e.preventDefault(); primero.focus(); }
  }
});
let toqueX = null;
visor.addEventListener("touchstart", e => { toqueX = e.touches[0].clientX; }, { passive: true });
visor.addEventListener("touchend", e => {
  if(toqueX === null) return;
  const dx = e.changedTouches[0].clientX - toqueX;
  if(Math.abs(dx) > 50) moverFoto(dx < 0 ? 1 : -1);
  toqueX = null;
});

document.documentElement.classList.add("js");

/* ---------- Cabecera, menú y barra móvil al hacer scroll ---------- */
const cabecera = $("cabecera"), hero = $("inicio");
function alHacerScroll(){
  cabecera.classList.toggle("scrolled", window.scrollY > 40);
  $("barra-movil").classList.toggle("visible", window.scrollY > hero.offsetHeight * .75);
}
window.addEventListener("scroll", alHacerScroll, { passive: true });
alHacerScroll();

const toggle = $("menu-toggle"), navMenu = $("nav-menu");
function abrirMenu(abrir){
  navMenu.classList.toggle("abierta", abrir);
  toggle.classList.toggle("abierto", abrir);
  cabecera.classList.toggle("menu-abierto", abrir);
  toggle.setAttribute("aria-expanded", abrir);
  toggle.setAttribute("aria-label", abrir ? elegir("Cerrar menú", "Close menu") : elegir("Abrir menú", "Open menu"));
  document.body.style.overflow = abrir ? "hidden" : "";
}
toggle.addEventListener("click", () => abrirMenu(!navMenu.classList.contains("abierta")));
navMenu.addEventListener("click", e => { if(e.target.closest("a")) abrirMenu(false); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && navMenu.classList.contains("abierta")) abrirMenu(false); });

/* Marca en el menú la sección que se está viendo */
const enlacesNav = [...navMenu.querySelectorAll('a[href^="#"]')];
if("IntersectionObserver" in window){
  const obsNav = new IntersectionObserver(entradas => {
    entradas.forEach(en => {
      if(en.isIntersecting){
        enlacesNav.forEach(a => a.setAttribute("aria-current", a.getAttribute("href") === "#" + en.target.id ? "true" : "false"));
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  enlacesNav.forEach(a => { const s = document.querySelector(a.getAttribute("href")); if(s) obsNav.observe(s); });
}

/* ---------- Aparición de elementos al hacer scroll ---------- */
const animables = document.querySelectorAll(".revelar");
if("IntersectionObserver" in window){
  const obs = new IntersectionObserver((entradas, observador) => {
    entradas.forEach(en => {
      if(en.isIntersecting){ en.target.classList.add("visible"); observador.unobserve(en.target); }
    });
  }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
  animables.forEach(el => obs.observe(el));
} else {
  animables.forEach(el => el.classList.add("visible"));
}
