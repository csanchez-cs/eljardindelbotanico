// Datos comunes de la portada. Mantener el JSON-LD estático de index.html en consonancia.
const maxViajeros = 11;
const dormitorios = 5;
const camas = 7;
const banos = 3;
const valoracionNota = "4,91";
const evaluaciones = 33;

const CONFIG = {

  /* ════════════════════════════════════════════════════════════
     1 · DATOS GENERALES (contacto, dirección y licencia)
     ════════════════════════════════════════════════════════════ */
  nombre: "El Jardín del Botánico",
  telefono: "+34 623 81 99 00",
  whatsapp: "34623819900",            // Sin el + ni espacios
  email: "",                          // Déjalo vacío ("") para no mostrarlo
  direccion: "Hinojos (Huelva), Andalucía",
  licencia: "Vivienda Turística de Alojamiento Rural · Nº de Licencia: VTAR/HU/009267",
  enlaceMapa: "https://maps.app.goo.gl/vVWH55kz3ZXNzA3r6",

  /* ════════════════════════════════════════════════════════════
     2 · PORTADA (primera pantalla, sobre la foto grande)
     A la derecha aparece una tarjeta para elegir fechas y
     viajeros; al pulsar el botón se abre WhatsApp con un mensaje
     ya escrito con esas fechas.
     ════════════════════════════════════════════════════════════ */
  lema: "Villa con jardín en el corazón de Doñana",
  descripcionPortada: "Hermoso chalet con un espectacular jardín de más de 2000 m² en el pueblo de Hinojos, a escasos metros de un hermoso pinar, en pleno corazón del Parque Natural de Doñana. A 30 minutos de Sevilla, Huelva y la playa de Matalascañas. Con piscina, chimenea, dos grandes terrazas, zona de juegos con billar y diana, barbacoa y wifi. El lugar perfecto para descansar y pasar unas vacaciones con todas las comodidades.",
  botonPortada1: "Consultar disponibilidad",   // Título de la tarjeta de fechas
  botonPortada2: "Ver la casa",
  reservaCardTexto: "Elige tus fechas y te confirmamos la disponibilidad en el día.",
  maxViajeros,
  valoracionNota,
  valoracionTexto: evaluaciones + " evaluaciones",
  insignia: "Superanfitrión en Airbnb",
  fotoPortada: { src: "imagenes/aerea_1.avif", alt: "Vista aérea de El Jardín del Botánico" },

  /* ════════════════════════════════════════════════════════════
     3 · CIFRAS DESTACADAS (franja bajo la portada)
     ════════════════════════════════════════════════════════════ */
  cifras: [
    { num: maxViajeros,       texto: "Viajeros" },
    { num: dormitorios,        texto: "Dormitorios" },
    { num: "+2000 m²", texto: "de jardín" },
    { num: valoracionNota + "★",    texto: "Valoración en Airbnb" },
  ],

  /* ════════════════════════════════════════════════════════════
     4 · SECCIÓN «LA CASA»
     Su texto ("casaTexto1") es independiente del de la portada.
     "capacidad" se muestra como etiquetas: sepáralas con « · ».
     ════════════════════════════════════════════════════════════ */
  casaEtiqueta: "La casa",
  casaTitulo: "Una villa para desconectar en Doñana",
  casaTexto1: "Disfruta de un precioso chalet de una sola planta situado en Hinojos, en pleno entorno de Doñana y a pocos metros de un extenso pinar. La vivienda cuenta con un espectacular jardín de más de 2.000 m² y se encuentra a solo 30 minutos de Sevilla, Huelva y la playa de Matalascañas, por lo que es un punto de partida ideal para descubrir la zona.",
  casaTexto2: "La casa dispone de todo lo necesario para disfrutar de una estancia cómoda en familia o con amigos: piscina, dos amplias terrazas, barbacoa, chimenea cerrada con leña incluida y una zona de juegos equipada con billar y diana. También cuenta con wifi y una zona de trabajo, además de lavadora, plancha, secador de pelo, ropa de cama y toallas de algodón. Para las familias con niños pequeños, hay cuna y trona disponibles.",
  casaTexto3: "Aunque está rodeada de naturaleza, la vivienda se encuentra dentro del casco urbano, a solo dos minutos a pie del centro de Hinojos. Allí encontrarás supermercados, farmacia, tiendas, restaurantes y parques infantiles. A tu llegada estaremos encantados de recomendarte rutas, actividades y planes para disfrutar de la comarca en función de la época del año.",
  capacidad: `Hasta ${maxViajeros} viajeros · ${dormitorios} dormitorios · ${camas} camas · ${banos} baños`,
  fotoCasa: { src: "imagenes/piscina.avif", alt: "Piscina y porche delantero de la villa" },

  /* ════════════════════════════════════════════════════════════
     5 · SECCIÓN «COMODIDADES» (añade o quita líneas en la lista)
     Opcional en cada línea:
       foto: "imagenes/archivo.avif"  → la tarjeta lleva esa foto de fondo
       tamano: "grande"               → tarjeta grande (2×2)
       tamano: "ancho"                → tarjeta que ocupa toda la fila
     ════════════════════════════════════════════════════════════ */
  serviciosEtiqueta: "Comodidades",
  serviciosTitulo: "Todo tipo de prestaciones",
  serviciosIntro: "Tradición y confort: la casa conserva su encanto original pero está equipada con todas las comodidades para tu estancia.",
  servicios: [
    { icono: "🏊", titulo: "Piscina privada", texto: "Piscina privada descubierta para disfrutar durante la temporada de baño." },
    { icono: "🌳", titulo: "Jardín de más de 2000 m²", texto: "Espectacular jardín vallado con dos grandes terrazas, mobiliario exterior y comedor al aire libre.", foto: "imagenes/pozo.avif", tamano: "grande" },
    { icono: "🎱", titulo: "Zona de juegos", texto: "Mesa de billar, diana, libros y televisión HD de 43 pulgadas para los días tranquilos.", foto: "imagenes/zona_juegos_1.avif", tamano: "ancho" },
    { icono: "🍳", titulo: "Cocina completa", texto: "Lavavajillas, horno, cafetera expreso, barbacoa con utensilios y todo el menaje necesario." },
    { icono: "❄️", titulo: "Clima todo el año", texto: "Aire acondicionado, ventiladores de techo, calefacción y chimenea interior de leña." },
    { icono: "🚗", titulo: "Aparcamiento y llegada fácil", texto: "6 plazas gratuitas dentro de la propiedad y llegada autónoma con caja de seguridad para llaves." },
  ],

  /* ════════════════════════════════════════════════════════════
     6 · SECCIÓN «GALERÍA»
     Añade, quita o reordena líneas. Formato:
     { src: "imagenes/nombre-archivo.avif", titulo: "Texto que aparece sobre la foto" },
     "galeriaVisibles": cuántas fotos se ven antes de pulsar
     «Ver todas las fotos».
     ════════════════════════════════════════════════════════════ */
  galeriaEtiqueta: "Galería",
  galeriaTitulo: "Conoce cada rincón",
  galeriaIntro: "Haz clic en cualquier foto para verla a tamaño completo.",
  galeriaVisibles: 9,
  galeria: [
    { src: "imagenes/porche_delantero_1.avif", titulo: "Porche delantero" },
    { src: "imagenes/porche_delantero_2.avif", titulo: "Entrada y porche delantero" },
    { src: "imagenes/porche_delantero_3.avif", titulo: "Entrada y porche delantero" },
    { src: "imagenes/piscina.avif",            titulo: "Piscina privada" },
    { src: "imagenes/porche_trasero_1.avif",   titulo: "Porche trasero y comedor exterior" },
    { src: "imagenes/porche_trasero_3.avif",   titulo: "Porche trasero y comedor exterior" },
    { src: "imagenes/jardin_trasero.avif",     titulo: "Jardín de más de 2000 m²" },
    { src: "imagenes/salon_1.avif",            titulo: "Salón con chimenea" },
    { src: "imagenes/cocina.avif",             titulo: "Cocina equipada" },
    { src: "imagenes/zona_juegos_1.avif",      titulo: "Zona de juegos con billar" },
    { src: "imagenes/dormitorio_1.avif",       titulo: "Dormitorio triple" },
    { src: "imagenes/dormitorio_2.avif",       titulo: "Dormitorio triple" },
    { src: "imagenes/dormitorio_3.avif",       titulo: "Dormitorio doble" },
    { src: "imagenes/dormitorio_4.avif",       titulo: "Dormitorio" },
    { src: "imagenes/dormitorio_torreta.avif", titulo: "Dormitorio torreta" },
    { src: "imagenes/baño_jakuzi.avif",        titulo: "Baño con bañera y ducha" },
    { src: "imagenes/baño_torreta.avif",       titulo: "Baño con ducha en torreta" },
    { src: "imagenes/baño_habitacion.avif",    titulo: "Baño en habitación" },
    { src: "imagenes/aerea_1.avif",            titulo: "Vista aérea de la finca" },
    { src: "imagenes/aerea_3.avif",            titulo: "Vista aérea de la finca" },
    { src: "imagenes/comedor.avif",            titulo: "Comedor interior" },
  ],

  /* ════════════════════════════════════════════════════════════
     7 · SECCIÓN «EL ENTORNO»
     ════════════════════════════════════════════════════════════ */
  entornoEtiqueta: "El entorno",
  entornoTitulo: "En pleno corazón de Doñana",
  entornoTexto1: "Los pinares de Hinojos son ideales para pasear, montar en bicicleta, observar la fauna y recorrer los caminos tradicionales que atraviesan este paisaje. También puedes descubrir Doñana mediante una visita guiada y conocer uno de los espacios naturales más singulares de Europa.",
  entornoTexto2: "Muy cerca se encuentran la aldea de El Rocío y las playas de la Costa de la Luz. Matalascañas es la opción más próxima, mientras que Cuesta Maneli ofrece un entorno más natural, al que se llega caminando por una pasarela entre dunas y pinares.",
  entornoTexto3: "La comarca ofrece además paseos a caballo, visitas a las bodegas del Condado de Huelva, golf en Aznalcázar, actividades para familias y eventos de automovilismo en el Circuito Monteblanco de La Palma del Condado. Sevilla y Huelva también se encuentran a una distancia cómoda para realizar una excursión durante el día.",
  fotoEntorno: { src: "imagenes/jardin_trasero.avif", alt: "Jardín trasero con pinar al fondo" },

  /* ════════════════════════════════════════════════════════════
     8 · SECCIÓN «UBICACIÓN» (mapa y distancias)
     Deja "mapaEmbed" vacío ("") para ocultar toda la sección.
     ════════════════════════════════════════════════════════════ */
  ubicacionEtiqueta: "Ubicación",
  ubicacionTitulo: "Dónde estamos",
  ubicacionIntro: "En el casco urbano de Hinojos (Huelva), a dos minutos a pie del centro y a pocos metros del pinar.",
  mapaEmbed: "https://maps.google.com/maps?q=37.2919423,-6.3845704&z=17&output=embed",
  distanciasTitulo: "A un paso de todo",
  distancias: [
    { lugar: "Centro de Hinojos",     tiempo: "2 min a pie" },
    { lugar: "Sevilla",               tiempo: "30 min" },
    { lugar: "Huelva",                tiempo: "30 min" },
    { lugar: "Playa de Matalascañas", tiempo: "30 min" },
  ],

  /* ════════════════════════════════════════════════════════════
     9 · SECCIÓN «DISPONIBILIDAD» Y RESERVAS ONLINE
     ════════════════════════════════════════════════════════════ */
  disponibilidadEtiqueta: "Disponibilidad",
  disponibilidadTitulo: "Comprueba fechas y reserva",
  disponibilidadIntro: "La forma más rápida de reservar es contactarnos directamente por teléfono o WhatsApp: te confirmamos las fechas en el día. También puedes reservar a través de Airbnb o Booking.",
  reservaDirectaTitulo: "Reserva directa",
  plataformasTexto: "o también en",
  /* Deja vacío ("") los enlaces que no uses. */
  enlaceAirbnb:  "https://www.airbnb.es/rooms/603506462080632274",
  enlaceBooking: "https://www.booking.com/hotel/es/el-jardin-del-botanico.es.html",
  normasTitulo: "Normas de la casa",
  normas: [
    "Llegada de 15:00 a 20:00",
    "Salida antes de las 11:00",
    `Máximo ${maxViajeros} viajeros`,
    "Llegada autónoma con caja de seguridad para llaves",
  ],
  calendarioTitulo: "Calendario de ocupación",
  /* CALENDARIOS: un Google Calendar público por plataforma (el ID está en
     Google Calendar → Configuración del calendario → Integrar el calendario).
     "color" debe ser uno de los colores de Google Calendar (ver README).
     Deja la lista vacía ([]) para ocultar el calendario. */
  calendarios: [
    { nombre: "Airbnb",  id: "4ko819flq8g2dh70c1jo8ol0l49icbls@import.calendar.google.com", color: "#E67C73" },
    { nombre: "Booking", id: "spdbgti74hm7abv0r8h5k2kplaorta0m@import.calendar.google.com", color: "#3F51B5" },
  ],
  calendarioZonaHoraria: "Europe/Madrid",

  /* ════════════════════════════════════════════════════════════
     10 · SECCIÓN «OPINIONES» (reseñas reales de Airbnb)
     En "opinionesIntro" puedes usar <strong>...</strong> para
     poner una parte del texto en negrita.
     ════════════════════════════════════════════════════════════ */
  opinionesEtiqueta: "Opiniones",
  opinionesTitulo: "Lo que dicen nuestros huéspedes",
  opinionesIntro: `Valoración media de <strong>${valoracionNota} sobre 5</strong> en Airbnb, con ${evaluaciones} evaluaciones. Uno de los alojamientos favoritos de los viajeros.`,
  opinionesPregunta: "¿Has estado en nuestra casa?",
  opinionesEnlace: "Comparte tu experiencia",
  opiniones: [
    { autor: "Jose Mari", fecha: "abril de 2025", texto: "María ha sido una anfitriona de 10. Todo muy limpio y con todas las comodidades para pasar unos días tranquilos en una casa muy íntima, con amplios jardines y zonas de estar muy acogedoras. Recomiendo al 100% tanto el alojamiento como a María." },
    { autor: "Eve", fecha: "julio de 2023", texto: "La villa es preciosa, relajante y tiene todo lo que necesitas. Los jardines eran preciosos, la piscina era un lugar fantástico para relajarse y María fue la anfitriona perfecta, con muchas recomendaciones de actividades en Hinojos y Sevilla." },
    { autor: "Cedric", fecha: "abril de 2025", texto: "Un oasis verde ubicado en un pequeño y tranquilo pueblo andaluz. Siempre nos sentimos cómodos y María siempre estaba disponible para cualquier pregunta. ¡Con gusto volveremos!" },
    { autor: "Claire", fecha: "octubre de 2024", texto: "Preciosa casa con carácter. Limpieza impecable. Hermosos jardines. Muy bonito barrio local con tiendas, restaurantes, parque infantil y bosques a poca distancia a pie. María fue muy servicial y receptiva. Muy recomendable." },
    { autor: "Robert", fecha: "junio de 2025", texto: "Un lugar ideal para alojarse. ¡Excelente ubicación, excelente casa y un anfitrión fabuloso! María nos lo puso todo muy fácil: nos dio recomendaciones fantásticas y respondió a las consultas muy rápidamente." },
    { autor: "Francisco Javier", fecha: "mayo de 2025", texto: "Una casa amplia, con un jardín precioso y muy cuidado, en una zona muy tranquila. María estuvo pendiente todo el fin de semana, y la experiencia ha resultado estupenda." },
    { autor: "Csaba", fecha: "marzo de 2024", texto: "La casa está situada en un pueblo muy encantador. Alojamiento limpio, bonito jardín. María fue de mucha ayuda y es una persona muy agradable. Debido a nuestra llegada muy tarde, nos preparó algo de comida y bebida, y calentó la casa." },
    { autor: "Leonardo", fecha: "agosto de 2023", texto: "Excelente casa y ubicación para pasar unos días de descanso. Todo funciona de maravillas y María y su equipo de gente son encantadores. ¡Muy recomendable!" },
  ],

  /* ════════════════════════════════════════════════════════════
     11 · BLOQUE FINAL «RESERVA»
     ════════════════════════════════════════════════════════════ */
  reservaEtiqueta: "¿Listo para reservar?",
  reservaTitulo: "Realiza tu reserva",
  reservaTexto: "Escríbenos o llámanos y te confirmaremos las fechas disponibles en el día.",
  fotoReserva: { src: "imagenes/porche_trasero_3.avif", alt: "" },
};
