import { elegir } from "../idioma.js";

// Datos comunes de la portada. Mantener el JSON-LD estático de index.html en consonancia.
const maxViajeros = 12;
const dormitorios = 5;
const camas = 7;
const banos = 3;
const valoracionNota = elegir("4,91", "4.91");
const evaluaciones = 33;

export const CONFIG = {

  /* ════════════════════════════════════════════════════════════
     1 · DATOS GENERALES (contacto, dirección y licencia)
     ════════════════════════════════════════════════════════════ */
  nombre: "El Jardín del Botánico",
  telefono: "+34 623 81 99 00",
  whatsapp: "34623819900",            // Sin el + ni espacios
  email: "",                          // Déjalo vacío ("") para no mostrarlo
  direccion: elegir("Hinojos (Huelva), Andalucía", "Hinojos (Huelva), Andalusia"),
  licencia: elegir("Vivienda Turística de Alojamiento Rural · Nº de Licencia: VTAR/HU/009267", "Rural holiday home · Licence no. VTAR/HU/009267"),
  enlaceMapa: "https://maps.app.goo.gl/vVWH55kz3ZXNzA3r6",

  /* ════════════════════════════════════════════════════════════
     2 · PORTADA (primera pantalla, sobre la foto grande)
     A la derecha aparece una tarjeta para elegir fechas y
     viajeros; al pulsar el botón se abre WhatsApp con un mensaje
     ya escrito con esas fechas.
     ════════════════════════════════════════════════════════════ */
  lema: elegir("Villa con jardín en el corazón de Doñana", "A garden villa in the heart of Doñana"),
  descripcionPortada: elegir("Hermoso chalet con un espectacular jardín de más de 2000 m² en el pueblo de Hinojos, a escasos metros de un hermoso pinar, en pleno corazón del Parque Natural de Doñana. A 30 minutos de Sevilla, Huelva y la playa de Matalascañas. Con piscina, chimenea, dos grandes terrazas, zona de juegos con billar y diana, barbacoa y wifi. El lugar perfecto para descansar y pasar unas vacaciones con todas las comodidades.", "Our villa in Hinojos has over 2,000 m² of gardens just a short walk from the pine forest in Doñana Natural Park. Seville, Huelva and Matalascañas beach are half an hour away. Enjoy a private pool, a fireplace, two large terraces, a games room with a pool table and darts, a barbecue and Wi-Fi."),
  botonPortada1: elegir("Consultar disponibilidad", "Check availability"),   // Título de la tarjeta de fechas
  botonPortada2: elegir("Ver la casa", "Explore the house"),
  reservaCardTexto: elegir("Elige tus fechas y te confirmamos la disponibilidad en el día.", "Choose your dates and we’ll confirm availability today."),
  maxViajeros,
  valoracionNota,
  valoracionTexto: evaluaciones + elegir(" evaluaciones", " reviews"),
  insignia: elegir("Superanfitrión en Airbnb", "Airbnb Superhost"),
  fotoPortada: { src: "imagenes/aerea_1.avif", alt: elegir("Vista aérea de El Jardín del Botánico", "Aerial view of El Jardín del Botánico") },

  /* ════════════════════════════════════════════════════════════
     3 · CIFRAS DESTACADAS (franja bajo la portada)
     ════════════════════════════════════════════════════════════ */
  cifras: [
    { num: maxViajeros,       texto: elegir("Viajeros", "Guests") },
    { num: dormitorios,        texto: elegir("Dormitorios", "Bedrooms") },
    { num: "+2000 m²", texto: elegir("de jardín", "of gardens") },
    { num: valoracionNota + "★",    texto: elegir("Valoración en Airbnb", "Airbnb rating") },
  ],

  /* ════════════════════════════════════════════════════════════
     4 · SECCIÓN «LA CASA»
     Su texto ("casaTexto1") es independiente del de la portada.
     "capacidad" se muestra como etiquetas: sepáralas con « · ».
     ════════════════════════════════════════════════════════════ */
  casaEtiqueta: elegir("La casa", "The house"),
  casaTitulo: elegir("Una villa para desconectar en Doñana", "Unwind in Doñana"),
  casaTexto1: elegir("Disfruta de un precioso chalet de una sola planta situado en Hinojos, en pleno entorno de Doñana y a pocos metros de un extenso pinar. La vivienda cuenta con un espectacular jardín de más de 2.000 m² y se encuentra a solo 30 minutos de Sevilla, Huelva y la playa de Matalascañas, por lo que es un punto de partida ideal para descubrir la zona.", "The villa is on one level, surrounded by more than 2,000 m² of gardens in Hinojos. The pine forest is only a few steps away. Seville, Huelva and the beach at Matalascañas are all within a 30-minute drive."),
  casaTexto2: elegir("La casa dispone de todo lo necesario para disfrutar de una estancia cómoda en familia o con amigos: piscina, dos amplias terrazas, barbacoa, chimenea cerrada con leña incluida y una zona de juegos equipada con billar y diana. También cuenta con wifi y una zona de trabajo, además de lavadora, plancha, secador de pelo, ropa de cama y toallas de algodón. Para las familias con niños pequeños, hay cuna y trona disponibles.", "Take a dip in the pool, relax on either terrace or light the enclosed fireplace with the firewood provided. There’s a pool table, darts, a barbecue, Wi-Fi and a workspace. We also provide a washing machine, iron, hairdryer, cotton sheets and towels, a cot and a high chair."),
  casaTexto3: elegir("Aunque está rodeada de naturaleza, la vivienda se encuentra dentro del casco urbano, a solo dos minutos a pie del centro de Hinojos. Allí encontrarás supermercados, farmacia, tiendas, restaurantes y parques infantiles. A tu llegada estaremos encantados de recomendarte rutas, actividades y planes para disfrutar de la comarca en función de la época del año.", "Despite the woodland setting, the village centre is just a two-minute walk away. You’ll find supermarkets, pharmacies, shops, restaurants and playgrounds nearby. When you arrive, we’ll be happy to suggest places to visit and things to do."),
  capacidad: elegir(
    `Hasta ${maxViajeros} viajeros · ${dormitorios} dormitorios · ${camas} camas · ${banos} baños`,
    `Up to ${maxViajeros} guests · ${dormitorios} bedrooms · ${camas} beds · ${banos} bathrooms`),
  fotoCasa: { src: "imagenes/piscina.avif", alt: elegir("Piscina y porche delantero de la villa", "Villa pool and front porch") },

  /* ════════════════════════════════════════════════════════════
     5 · SECCIÓN «COMODIDADES» (añade o quita líneas en la lista)
     Opcional en cada línea:
       foto: "imagenes/archivo.avif"  → la tarjeta lleva esa foto de fondo
       tamano: "grande"               → tarjeta grande (2×2)
       tamano: "ancho"                → tarjeta que ocupa toda la fila
     ════════════════════════════════════════════════════════════ */
  serviciosEtiqueta: elegir("Comodidades", "Amenities"),
  serviciosTitulo: elegir("Todo tipo de prestaciones", "Everything you need for your stay"),
  serviciosIntro: elegir("Tradición y confort: la casa conserva su encanto original pero está equipada con todas las comodidades para tu estancia.", "The house combines its original character with modern comforts."),
  servicios: [
    { icono: "🏊", titulo: elegir("Piscina privada", "Private pool"), texto: elegir("Piscina privada descubierta para disfrutar durante la temporada de baño.", "Private outdoor pool open during the swimming season.") },
    { icono: "🌳", titulo: elegir("Jardín de más de 2000 m²", "Over 2,000 m² of gardens"), texto: elegir("Espectacular jardín vallado con dos grandes terrazas, mobiliario exterior y comedor al aire libre.", "Enclosed garden with two large terraces, outdoor furniture and an outdoor dining area."), foto: "imagenes/pozo.avif", tamano: "grande" },
    { icono: "🎱", titulo: elegir("Zona de juegos", "Games room"), texto: elegir("Mesa de billar, diana, libros y televisión HD de 43 pulgadas para los días tranquilos.", "Pool table, dartboard, books and a 43-inch HD TV for quiet days in."), foto: "imagenes/zona_juegos_1.avif", tamano: "ancho" },
    { icono: "🍳", titulo: elegir("Cocina completa", "Fully equipped kitchen"), texto: elegir("Lavavajillas, horno, cafetera expreso, barbacoa con utensilios y todo el menaje necesario.", "Dishwasher, oven, espresso machine, barbecue with utensils and all the kitchenware you need.") },
    { icono: "❄️", titulo: elegir("Clima todo el año", "Year-round comfort"), texto: elegir("Aire acondicionado, ventiladores de techo, calefacción y chimenea interior de leña.", "Air conditioning, ceiling fans, heating and a wood-burning fireplace.") },
    { icono: "🚗", titulo: elegir("Aparcamiento y llegada fácil", "Parking and easy arrival"), texto: elegir("6 plazas gratuitas dentro de la propiedad y llegada autónoma con caja de seguridad para llaves.", "Six free parking spaces on the property and self check-in with a key safe.") },
  ],

  /* ════════════════════════════════════════════════════════════
     6 · SECCIÓN «GALERÍA»
     Añade, quita o reordena líneas. Formato:
     { src: "imagenes/nombre-archivo.avif", titulo: "Texto que aparece sobre la foto" },
     "galeriaVisibles": cuántas fotos se ven antes de pulsar
     «Ver todas las fotos».
     ════════════════════════════════════════════════════════════ */
  galeriaEtiqueta: elegir("Galería", "Gallery"),
  galeriaTitulo: elegir("Conoce cada rincón", "Take a look around"),
  galeriaIntro: elegir("Haz clic en cualquier foto para verla a tamaño completo.", "Select a photo to see it full size."),
  galeriaVisibles: 9,
  galeria: [
    { src: "imagenes/porche_delantero_1.avif", titulo: elegir("Porche delantero", "Front porch") },
    { src: "imagenes/porche_delantero_2.avif", titulo: elegir("Entrada y porche delantero", "Entrance and front porch") },
    { src: "imagenes/porche_delantero_3.avif", titulo: elegir("Entrada y porche delantero", "Entrance and front porch") },
    { src: "imagenes/piscina.avif",            titulo: elegir("Piscina privada", "Private pool") },
    { src: "imagenes/porche_trasero_1.avif",   titulo: elegir("Porche trasero y comedor exterior", "Back porch and outdoor dining area") },
    { src: "imagenes/porche_trasero_3.avif",   titulo: elegir("Porche trasero y comedor exterior", "Back porch and outdoor dining area") },
    { src: "imagenes/jardin_trasero.avif",     titulo: elegir("Jardín de más de 2000 m²", "Over 2,000 m² of gardens") },
    { src: "imagenes/salon_1.avif",            titulo: elegir("Salón con chimenea", "Living room with fireplace") },
    { src: "imagenes/cocina.avif",             titulo: elegir("Cocina equipada", "Kitchen") },
    { src: "imagenes/zona_juegos_1.avif",      titulo: elegir("Zona de juegos con billar", "Games room with pool table") },
    { src: "imagenes/dormitorio_1.avif",       titulo: elegir("Dormitorio triple", "Triple bedroom") },
    { src: "imagenes/dormitorio_2.avif",       titulo: elegir("Dormitorio triple", "Triple bedroom") },
    { src: "imagenes/dormitorio_3.avif",       titulo: elegir("Dormitorio doble", "Double bedroom") },
    { src: "imagenes/dormitorio_4.avif",       titulo: elegir("Dormitorio", "Bedroom") },
    { src: "imagenes/dormitorio_torreta.avif", titulo: elegir("Dormitorio torreta", "Tower bedroom") },
    { src: "imagenes/baño_jakuzi.avif",        titulo: elegir("Baño con bañera y ducha", "Bathroom with bath and shower") },
    { src: "imagenes/baño_torreta.avif",       titulo: elegir("Baño con ducha en torreta", "Tower bathroom with shower") },
    { src: "imagenes/baño_habitacion.avif",    titulo: elegir("Baño en habitación", "En suite bathroom") },
    { src: "imagenes/aerea_1.avif",            titulo: elegir("Vista aérea de la finca", "Aerial view of the property") },
    { src: "imagenes/aerea_3.avif",            titulo: elegir("Vista aérea de la finca", "Aerial view of the property") },
    { src: "imagenes/comedor.avif",            titulo: elegir("Comedor interior", "Dining room") },
  ],

  /* ════════════════════════════════════════════════════════════
     7 · SECCIÓN «EL ENTORNO»
     ════════════════════════════════════════════════════════════ */
  entornoEtiqueta: elegir("El entorno", "Local area"),
  entornoTitulo: elegir("En pleno corazón de Doñana", "In the heart of Doñana"),
  entornoTexto1: elegir("Los pinares de Hinojos son ideales para pasear, montar en bicicleta, observar la fauna y recorrer los caminos tradicionales que atraviesan este paisaje. También puedes descubrir Doñana mediante una visita guiada y conocer uno de los espacios naturales más singulares de Europa.", "Explore the pine forests of Hinojos on foot or by bike, watch wildlife and follow traditional trails. A guided tour of Doñana will introduce you to one of Europe’s most distinctive natural landscapes."),
  entornoTexto2: elegir("Muy cerca se encuentran la aldea de El Rocío y las playas de la Costa de la Luz. Matalascañas es la opción más próxima, mientras que Cuesta Maneli ofrece un entorno más natural, al que se llega caminando por una pasarela entre dunas y pinares.", "The village of El Rocío and the Costa de la Luz beaches are close by. Matalascañas is the nearest beach. For a wilder setting, take the boardwalk through dunes and pine woods to Cuesta Maneli."),
  entornoTexto3: elegir("La comarca ofrece además paseos a caballo, visitas a las bodegas del Condado de Huelva, golf en Aznalcázar, actividades para familias y eventos de automovilismo en el Circuito Monteblanco de La Palma del Condado. Sevilla y Huelva también se encuentran a una distancia cómoda para realizar una excursión durante el día.", "Try horse riding, tour the wineries of Condado de Huelva or play golf in Aznalcázar. There are family activities and motorsport events at Circuito Monteblanco in La Palma del Condado. Seville and Huelva are both easy day trips."),
  fotoEntorno: { src: "imagenes/jardin_trasero.avif", alt: elegir("Jardín trasero con pinar al fondo", "Back garden overlooking the pine forest") },

  /* ════════════════════════════════════════════════════════════
     8 · SECCIÓN «UBICACIÓN» (mapa y distancias)
     Deja "mapaEmbed" vacío ("") para ocultar toda la sección.
     ════════════════════════════════════════════════════════════ */
  ubicacionEtiqueta: elegir("Ubicación", "Location"),
  ubicacionTitulo: elegir("Dónde estamos", "Find us"),
  ubicacionIntro: elegir("En el casco urbano de Hinojos (Huelva), a dos minutos a pie del centro y a pocos metros del pinar.", "In Hinojos, Huelva, a two-minute walk from the centre and a few steps from the pine forest."),
  mapaEmbed: "https://maps.google.com/maps?q=37.2919423,-6.3845704&z=17&output=embed",
  distanciasTitulo: elegir("A un paso de todo", "Getting around"),
  distancias: [
    { lugar: elegir("Centro de Hinojos", "Hinojos centre"),     tiempo: elegir("2 min a pie", "2 min walk") },
    { lugar: elegir("Sevilla", "Seville"),               tiempo: "30 min" },
    { lugar: "Huelva",                tiempo: "30 min" },
    { lugar: elegir("Playa de Matalascañas", "Matalascañas beach"), tiempo: "30 min" },
  ],

  /* ════════════════════════════════════════════════════════════
     9 · SECCIÓN «DISPONIBILIDAD» Y RESERVAS ONLINE
     ════════════════════════════════════════════════════════════ */
  disponibilidadEtiqueta: elegir("Disponibilidad", "Availability"),
  disponibilidadTitulo: elegir("Comprueba fechas y reserva", "Check dates and book"),
  disponibilidadIntro: elegir("La forma más rápida de reservar es contactarnos directamente por teléfono o WhatsApp: te confirmamos las fechas en el día. También puedes reservar a través de Airbnb o Booking.", "Call or message us on WhatsApp for the quickest reply. We’ll confirm your dates today. You can also book through Airbnb or Booking.com."),
  reservaDirectaTitulo: elegir("Reserva directa", "Book direct"),
  plataformasTexto: elegir("o también en", "or book on"),
  /* Deja vacío ("") los enlaces que no uses. */
  enlaceAirbnb:  "https://www.airbnb.es/rooms/603506462080632274",
  enlaceBooking: "https://www.booking.com/hotel/es/el-jardin-del-botanico.es.html",
  normasTitulo: elegir("Normas de la casa", "House rules"),
  normas: [
    elegir("Llegada de 15:00 a 20:00", "Check-in from 15:00 to 20:00"),
    elegir("Salida antes de las 11:00", "Check-out before 11:00"),
    elegir(`Máximo ${maxViajeros} viajeros`, `Maximum ${maxViajeros} guests`),
    elegir("Llegada autónoma con caja de seguridad para llaves", "Self check-in with a key safe"),
  ],
  calendarioTitulo: elegir("Calendario de ocupación", "Booking calendar"),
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
  opinionesEtiqueta: elegir("Opiniones", "Reviews"),
  opinionesTitulo: elegir("Lo que dicen nuestros huéspedes", "What our guests say"),
  opinionesIntro: elegir(`Valoración media de <strong>${valoracionNota} sobre 5</strong> en Airbnb, con ${evaluaciones} evaluaciones. Uno de los alojamientos favoritos de los viajeros.`,
    `Rated <strong>${valoracionNota} out of 5</strong> on Airbnb from ${evaluaciones} reviews. A guest favourite.`),
  opinionesPregunta: elegir("¿Has estado en nuestra casa?", "Have you stayed with us?"),
  opinionesEnlace: elegir("Comparte tu experiencia", "Share your experience"),
  opiniones: [
    { autor: "Jose Mari", fecha: elegir("abril de 2025", "April 2025"), texto: elegir("María ha sido una anfitriona de 10. Todo muy limpio y con todas las comodidades para pasar unos días tranquilos en una casa muy íntima, con amplios jardines y zonas de estar muy acogedoras. Recomiendo al 100% tanto el alojamiento como a María.", "María was a fantastic host. Everything was very clean and we had all we needed for a peaceful stay in a private house with spacious gardens and cosy sitting areas. I thoroughly recommend both the accommodation and María.") },
    { autor: "Eve", fecha: elegir("julio de 2023", "July 2023"), texto: elegir("La villa es preciosa, relajante y tiene todo lo que necesitas. Los jardines eran preciosos, la piscina era un lugar fantástico para relajarse y María fue la anfitriona perfecta, con muchas recomendaciones de actividades en Hinojos y Sevilla.", "The villa is beautiful, relaxing and has everything you need. The gardens were lovely, the pool was a wonderful place to unwind and María was the perfect host, with plenty of suggestions for Hinojos and Seville.") },
    { autor: "Cedric", fecha: elegir("abril de 2025", "April 2025"), texto: elegir("Un oasis verde ubicado en un pequeño y tranquilo pueblo andaluz. Siempre nos sentimos cómodos y María siempre estaba disponible para cualquier pregunta. ¡Con gusto volveremos!", "A green oasis in a small, quiet Andalusian village. We always felt comfortable and María was always available for questions. We’d gladly return!") },
    { autor: "Claire", fecha: elegir("octubre de 2024", "October 2024"), texto: elegir("Preciosa casa con carácter. Limpieza impecable. Hermosos jardines. Muy bonito barrio local con tiendas, restaurantes, parque infantil y bosques a poca distancia a pie. María fue muy servicial y receptiva. Muy recomendable.", "A beautiful house full of character. Spotlessly clean. Lovely gardens. A great neighbourhood with shops, restaurants, a playground and woods within walking distance. María was helpful and responsive. Highly recommended.") },
    { autor: "Robert", fecha: elegir("junio de 2025", "June 2025"), texto: elegir("Un lugar ideal para alojarse. ¡Excelente ubicación, excelente casa y un anfitrión fabuloso! María nos lo puso todo muy fácil: nos dio recomendaciones fantásticas y respondió a las consultas muy rápidamente.", "An ideal place to stay. Great location, great house and a fabulous host! María made everything so easy with excellent recommendations and quick replies.") },
    { autor: "Francisco Javier", fecha: elegir("mayo de 2025", "May 2025"), texto: elegir("Una casa amplia, con un jardín precioso y muy cuidado, en una zona muy tranquila. María estuvo pendiente todo el fin de semana, y la experiencia ha resultado estupenda.", "A spacious house with a beautiful, well-kept garden in a very quiet area. María looked after us throughout the weekend and we had a wonderful time.") },
    { autor: "Csaba", fecha: elegir("marzo de 2024", "March 2024"), texto: elegir("La casa está situada en un pueblo muy encantador. Alojamiento limpio, bonito jardín. María fue de mucha ayuda y es una persona muy agradable. Debido a nuestra llegada muy tarde, nos preparó algo de comida y bebida, y calentó la casa.", "The house is in a charming village. Clean accommodation and a lovely garden. María was very helpful and kind. As we arrived very late she prepared some food and drinks and warmed up the house.") },
    { autor: "Leonardo", fecha: elegir("agosto de 2023", "August 2023"), texto: elegir("Excelente casa y ubicación para pasar unos días de descanso. Todo funciona de maravillas y María y su equipo de gente son encantadores. ¡Muy recomendable!", "Excellent house and location for a relaxing break. Everything works beautifully and María and her team are delightful. Highly recommended!") },
  ],

  /* ════════════════════════════════════════════════════════════
     11 · BLOQUE FINAL «RESERVA»
     ════════════════════════════════════════════════════════════ */
  reservaEtiqueta: elegir("¿Listo para reservar?", "Ready to book?"),
  reservaTitulo: elegir("Realiza tu reserva", "Book your stay"),
  reservaTexto: elegir("Escríbenos o llámanos y te confirmaremos las fechas disponibles en el día.", "Call or message us and we’ll confirm available dates today."),
  fotoReserva: { src: "imagenes/porche_trasero_3.avif", alt: "" },
};
