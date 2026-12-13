/* Registro de viajeros · El Jardín del Botánico
 *
 * Muestra el formulario de Nextcloud Forms de cada reserva dentro de
 * https://eljardindelbotanico.es/checkin/#IDENTIFICADOR
 *
 * El identificador es el último segmento del enlace público de la copia
 * del formulario (…/apps/forms/s/IDENTIFICADOR). Solo se lee del
 * fragmento (#…); nunca de la query ni de otras partes de la URL.
 *
 * Ajustes en un único sitio: el objeto AJUSTES de abajo.
 * Si cambias ORIGEN_NEXTCLOUD, cambia también frame-src en la
 * Content-Security-Policy de index.html. Guía: REGISTRO-VIAJEROS.md
 *
 * Sin dependencias, sin peticiones de red propias, sin almacenamiento
 * y sin registros en consola.
 */
(function () {
  "use strict";

  var AJUSTES = Object.freeze({
    // Origen exacto del servidor de Nextcloud (esquema + dominio [+ puerto]),
    // sin barra final ni rutas. Debe coincidir con el dominio que aparece en
    // el enlace público que genera Forms.
    ORIGEN_NEXTCLOUD: "https://secloud.duckdns.org",

    // Prefijo de ruta. Déjalo vacío ("") si los enlaces de Forms son
    // https://…/apps/forms/s/… y pon "/index.php" si son
    // https://…/index.php/apps/forms/s/…
    PREFIJO_RUTA: "",

    // Ruta que se carga dentro de la página (incrustación).
    RUTA_INCRUSTAR: "/apps/forms/embed/",

    // Formato aceptado para el identificador. Nextcloud Forms solo admite
    // letras y números en estas rutas y genera identificadores aleatorios
    // de 24 caracteres. Regla local de formato: no es una autenticación.
    FORMATO_IDENTIFICADOR: /^[A-Za-z0-9]{16,64}$/,

    SEGUNDOS_ESPERA: 12,
    ALTURA_INICIAL: 1100,
    // Píxeles que se suman a la altura que comunica Forms. Forms mide solo
    // hasta el final del formulario y no cuenta los márgenes inferiores de
    // su página, así que sin este margen el iframe se queda unos píxeles
    // corto y el formulario se desplaza por dentro (tapando el título).
    // Si en tu servidor aún aparece desplazamiento interior, súbelo.
    MARGEN_ALTURA: 80,
    ALTURA_MINIMA: 320,
    ALTURA_MAXIMA: 12000
  });

  var TEXTO_CARGANDO = "Cargando el formulario…";
  var TEXTO_EXITO = "Hemos recibido la ficha de una persona.";

  var el = {};
  var activo = null;      // { iframe, identificador, temporizador, exito, senal }
  var generacion = 0;
  var origenValido = false;

  function $(id) { return document.getElementById(id); }

  function comprobarOrigen() {
    try {
      var u = new URL(AJUSTES.ORIGEN_NEXTCLOUD);
      return u.protocol === "https:" && u.origin === AJUSTES.ORIGEN_NEXTCLOUD;
    } catch (e) {
      return false;
    }
  }

  // Lee exclusivamente el fragmento. No decodifica ni transforma nada:
  // cualquier carácter fuera de la lista permitida invalida el enlace.
  function leerIdentificador() {
    var valor = window.location.hash.slice(1);
    return AJUSTES.FORMATO_IDENTIFICADOR.test(valor) ? valor : null;
  }

  function construirUrl(ruta, identificador) {
    var u = new URL(AJUSTES.PREFIJO_RUTA + ruta + identificador, AJUSTES.ORIGEN_NEXTCLOUD);
    var esperado = AJUSTES.PREFIJO_RUTA + ruta + identificador;
    if (u.origin !== AJUSTES.ORIGEN_NEXTCLOUD || u.pathname !== esperado || u.search || u.hash) {
      return null;
    }
    return u.href;
  }

  function limitarAltura(h) {
    return Math.round(Math.min(AJUSTES.ALTURA_MAXIMA, Math.max(AJUSTES.ALTURA_MINIMA, h)));
  }

  function esObjetoPlano(v) {
    if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
    var proto = Object.getPrototypeOf(v);
    return proto === Object.prototype || proto === null;
  }

  function ponerEstado(texto, cargando) {
    el.estado.textContent = texto;
    el.estado.classList.toggle("cargando", Boolean(cargando));
  }

  // Quita el formulario anterior y todo su estado.
  function desmontar() {
    generacion += 1;
    if (activo) {
      clearTimeout(activo.temporizador);
      activo.iframe.remove();
      activo = null;
    }
    el.marco.textContent = "";
    el.avisoLento.hidden = true;
    el.exito.hidden = true;
    el.exitoTexto.textContent = "";
    ponerEstado("", false);
  }

  function mostrarInvalido() {
    var yaVisible = !el.invalido.hidden;
    desmontar();
    el.registro.hidden = true;
    el.invalido.hidden = false;
    if (!yaVisible && document.readyState === "complete") el.invalidoTitulo.focus();
  }

  function montar(identificador, moverFoco) {
    var urlIncrustar = construirUrl(AJUSTES.RUTA_INCRUSTAR, identificador);
    if (!urlIncrustar) {
      mostrarInvalido();
      return;
    }

    desmontar();
    var gen = generacion;
    el.invalido.hidden = true;
    el.registro.hidden = false;

    var iframe = document.createElement("iframe");
    iframe.title = "Formulario de registro de viajeros";
    iframe.referrerPolicy = "no-referrer";
    iframe.setAttribute("referrerpolicy", "no-referrer");
    iframe.loading = "eager";
    iframe.width = "100%";
    iframe.height = String(AJUSTES.ALTURA_INICIAL);

    activo = {
      iframe: iframe,
      identificador: identificador,
      temporizador: 0,
      exito: false,
      senal: false
    };

    iframe.addEventListener("load", function () {
      if (gen !== generacion) return;
      // Con otro origen, «load» no indica si el formulario está activo,
      // cerrado o caducado: solo deja de mostrar el indicador de carga.
      ponerEstado("", false);
    });

    activo.temporizador = setTimeout(function () {
      if (gen !== generacion || !activo || activo.senal) return;
      el.avisoLento.hidden = false;
    }, AJUSTES.SEGUNDOS_ESPERA * 1000);

    ponerEstado(TEXTO_CARGANDO, true);
    iframe.src = urlIncrustar;
    el.marco.appendChild(iframe);

    if (moverFoco) el.registroTitulo.focus();
  }

  function senalUtil() {
    if (!activo) return;
    activo.senal = true;
    clearTimeout(activo.temporizador);
    el.avisoLento.hidden = true;
    ponerEstado("", false);
  }

  function alRecibirMensaje(evento) {
    if (!activo || !origenValido) return;
    if (evento.origin !== AJUSTES.ORIGEN_NEXTCLOUD) return;
    if (!activo.iframe.contentWindow || evento.source !== activo.iframe.contentWindow) return;

    var datos = evento.data;
    if (!esObjetoPlano(datos) || typeof datos.type !== "string" || !esObjetoPlano(datos.payload)) return;

    if (datos.type === "resize-iframe") {
      var h = datos.payload.height;
      if (typeof h !== "number" || !isFinite(h) || h <= 0) return;
      activo.iframe.height = String(limitarAltura(h + AJUSTES.MARGEN_ALTURA));
      // Una vez que Forms comunica su altura, el iframe deja de tener barra
      // de desplazamiento propia: la rueda y el dedo mueven solo la página.
      // Si el mensaje no llega nunca, se mantiene el desplazamiento interior
      // para que el formulario siga siendo utilizable.
      activo.iframe.setAttribute("scrolling", "no");
      senalUtil();
      return;
    }

    if (datos.type === "form-saved") {
      var id = datos.payload.id;
      // Solo se comprueba el formato; el identificador no se guarda ni se muestra.
      if (typeof id !== "number" || !isFinite(id) || id <= 0 || Math.floor(id) !== id) return;
      senalUtil();
      if (activo.exito) return;
      activo.exito = true;
      el.exito.hidden = false;
      el.exitoTexto.textContent = TEXTO_EXITO;
      // Lleva el aviso a la vista sin mover el foco (el lector de pantalla
      // ya lo anuncia por la región aria-live).
      if (el.exito.scrollIntoView) el.exito.scrollIntoView({ block: "nearest" });
    }
  }

  function actualizar() {
    if (!origenValido) {
      mostrarInvalido();
      return;
    }
    var identificador = leerIdentificador();
    if (!identificador) {
      mostrarInvalido();
      return;
    }
    if (activo && activo.identificador === identificador) return;
    montar(identificador, false);
  }

  function iniciar() {
    el.registro = $("registro");
    el.registroTitulo = $("registro-titulo");
    el.estado = $("estado");
    el.exito = $("exito");
    el.exitoTexto = $("exito-texto");
    el.avisoLento = $("aviso-lento");
    el.marco = $("marco");
    el.invalido = $("enlace-invalido");
    el.invalidoTitulo = $("invalido-titulo");

    origenValido = comprobarOrigen();

    $("otra-persona").addEventListener("click", function () {
      if (activo) montar(activo.identificador, true);
    });
    $("recargar").addEventListener("click", function () {
      if (activo) montar(activo.identificador, true);
    });

    window.addEventListener("message", alRecibirMensaje);
    window.addEventListener("hashchange", actualizar);
    window.addEventListener("pageshow", function (e) {
      if (e.persisted) actualizar();
    });

    actualizar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
