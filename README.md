# El Jardín del Botánico — Página web

Web de la villa **El Jardín del Botánico** (Hinojos, Huelva — Parque Natural de Doñana).

La portada es estática. El registro de viajeros se carga por separado y requiere una invitación. Para editar la portada consulta [textos](#cambiar-textos) y [fotos](#cambiar-fotos). Para el formulario consulta el [contrato de intercambio](REGISTRO-VIAJEROS.md#contrato-de-intercambio), las [pruebas locales](_desarrollo/pruebas/README.md) y el [historial](CHANGELOG.md).

La portada no requiere compilación. Si cambias el nombre, el teléfono o WhatsApp, revisa también el título y los enlaces de contacto básicos en `index.html`. Estos se muestran si el navegador no ejecuta JavaScript o falla la carga de los scripts.

## Idiomas

La portada detecta el inglés del navegador y utiliza español en los demás casos. El selector recarga la página con `?lang=es` o `?lang=en`. Al cambiar de idioma, la pestaña conserva las fechas y el número de viajeros en `sessionStorage` y borra la copia al recuperarla. Si el navegador bloquea ese almacenamiento, tendrás que volver a introducirlos. La fecha mínima es hoy en Madrid. La URL canónica y los metadatos de la página estática se mantienen en español.

En `portada/config.js`, edita las dos versiones en `elegir("Texto en español", "English text")`. Las fotos, la capacidad y los enlaces son comunes. Las etiquetas del HTML se traducen en `portada/web.js`. Los textos sin traducción se mantienen en español. No se utiliza ningún servicio de traducción.

## Vista local

Desde la raíz del proyecto ejecuta `python3 -m http.server 8000 --bind 127.0.0.1` y abre [la portada](http://127.0.0.1:8000/) o [la demostración sin envío](http://127.0.0.1:8000/checkin/#demo). Usa datos ficticios. Una invitación de pruebas puede subir archivos si el origen tiene permiso.

---

## Estructura

```
eljardindelbotanico/
├── index.html    # Portada, metadatos y contacto sin JavaScript
├── portada/      # config.js, web.js, acciones.js y estilos.css
├── README.md     # Esta guía
├── CNAME         # Dominio propio de GitHub Pages (eljardindelbotanico.es)
├── sitemap.xml   # Lista de páginas para los buscadores
├── robots.txt    # Reglas de rastreo para los buscadores
├── REGISTRO-VIAJEROS.md  # Guía del registro de viajeros
├── checkin/      # Registro de viajeros (página por invitación, no indexada)
│   ├── index.html
│   ├── checkin.css
│   ├── js/       # app.js coordina los módulos del formulario
│   ├── claves/   # Solo claves públicas
│   ├── esquema/  # Contrato JSON
│   └── vendor/   # Bibliotecas y fuentes locales
├── _desarrollo/  # Pruebas y utilidades
└── imagenes/     # Fotos de la casa (.avif) e imagen para redes sociales (.jpg)
```

---

## Cambiar textos

Edita los datos de la portada en `portada/config.js`. Al principio están las cifras compartidas de capacidad y valoraciones. El resto del contenido está en `CONFIG`. Está dividido en secciones numeradas, en el mismo orden en que aparecen en la página:

| Sección de CONFIG | Qué controla |
|---|---|
| 1 · Datos generales | Nombre, teléfono, WhatsApp, email, dirección, licencia |
| 2 · Portada | Lema, descripción, tarjeta de fechas, valoración |
| 3 · Cifras destacadas | La franja de cifras bajo la portada |
| 4 · La casa | Textos, etiquetas de capacidad y foto |
| 5 · Comodidades | Tarjetas de servicios |
| 6 · Galería | Fotos de la galería |
| 7 · El entorno | Textos y foto |
| 8 · Ubicación | Mapa y tabla de distancias |
| 9 · Disponibilidad | Botones de reserva, normas de la casa y calendario |
| 10 · Opiniones | Reseñas de huéspedes |
| 11 · Reserva | Bloque final y su foto de fondo |

Edita solo el texto que va **entre comillas** y no borres las comas del final de cada línea. El texto que muestra Google en los resultados de búsqueda está arriba del todo, en `<meta name="description">`.

Si dejas vacío (`""`) un campo opcional, la web oculta lo que depende de él. Por ejemplo, con `email: ""` no aparece el email en el pie, y con `mapaEmbed: ""` desaparece la sección de ubicación.

---

## Cambiar fotos

Las fotos están en la carpeta `imagenes/` y se asignan en CONFIG con su ruta, por ejemplo:

```js
fotoPortada: { src: "imagenes/aerea_1.avif", alt: "Vista aérea de El Jardín del Botánico" },
```

Para **cambiar** una foto, sustituye el archivo manteniendo el nombre o cambia la ruta en CONFIG. Si una foto no existe, la web muestra un aviso con el nombre exacto del archivo que falta.

### Galería

- **Añadir** una foto: copia una línea dentro de `galeria: [ ... ]` y cambia `src` y `titulo`.
- **Quitar** una foto: borra su línea.
- **Reordenar**: mueve las líneas.
- `galeriaVisibles` indica cuántas fotos se ven al principio; el resto aparece al pulsar «Ver las N fotos». Todas se pueden recorrer en el visor a pantalla completa (con flechas del teclado o deslizando el dedo en el móvil).

### Comodidades

Cada línea de `servicios` es una tarjeta. Además de `icono`, `titulo` y `texto`, admite dos opciones:

```js
{ icono: "🌳", titulo: "Jardín", texto: "...", foto: "imagenes/pozo.avif", tamano: "grande" },
```

- `foto`: la tarjeta lleva esa imagen de fondo.
- `tamano: "grande"`: tarjeta grande (ocupa 2 × 2). `tamano: "ancho"`: ocupa toda la fila.

### Consejos

- Formato recomendado: AVIF o WebP (más ligeros); JPG también sirve.
- Ancho recomendado: 1600–2000 px.
- Comprime antes de subir, por ejemplo con [squoosh.app](https://squoosh.app).

---

## Reservas

La web prioriza la **reserva directa**: WhatsApp y teléfono aparecen siempre primero, y Airbnb y Booking como alternativa.

| Campo | Para qué sirve |
|---|---|
| `telefono` | Botones «Llamar» (formato libre, p. ej. `+34 623 81 99 00`) |
| `whatsapp` | Solo dígitos con prefijo, sin `+` ni espacios (`34623819900`). Activa el botón flotante, la barra inferior en móvil y los botones de WhatsApp |
| `enlaceAirbnb` | URL del anuncio de Airbnb (`""` para ocultarlo) |
| `enlaceBooking` | URL del anuncio de Booking.com (`""` para ocultarlo) |

### Tarjeta de fechas de la portada

El visitante elige llegada, salida y número de viajeros (`maxViajeros` fija el máximo). Al pulsar «Consultar por WhatsApp» se abre WhatsApp con un mensaje ya escrito, por ejemplo:

> Hola, me gustaría consultar la disponibilidad de El Jardín del Botánico del 10/05/2027 al 12/05/2027 (2 noches) para 6 viajeros.

Los enlaces a Airbnb y Booking reciben solo las fechas. Cada plataforma pregunta por los adultos y menores. WhatsApp conserva el total de viajeros.

### Normas de la casa

La lista `normas` aparece bajo los botones de reserva. Añade o quita líneas libremente.

---

## Calendario de disponibilidad (Google Calendar)

La sección «Disponibilidad» muestra en un mismo cuadro los calendarios de **Airbnb** y **Booking**, cada uno de un color y con una leyenda debajo. Cada plataforma es un Google Calendar público que importa el calendario `.ics` de esa plataforma. Se configuran en CONFIG:

```js
calendarios: [
  { nombre: "Airbnb",  id: "4ko819...@import.calendar.google.com", color: "#E67C73" },
  { nombre: "Booking", id: "spdbgt...@import.calendar.google.com", color: "#3F51B5" },
],
calendarioZonaHoraria: "Europe/Madrid",
```

### Añadir o cambiar un calendario

1. Copia el enlace `.ics` de exportación de la plataforma:
   - **Airbnb**: Calendario → Disponibilidad → Sincronizar calendarios → **Exportar calendario**.
   - **Booking.com** (Extranet): Tarifas y disponibilidad → Sincronizar calendarios → **Exportar calendario**.
2. En [calendar.google.com](https://calendar.google.com): **Otros calendarios (+) → Desde URL**, pega el enlace `.ics`.
3. En la configuración de ese calendario: **Permisos de acceso → Hacer disponible públicamente** (si no, los visitantes no lo ven).
4. En **Integrar el calendario**, copia el **ID del calendario** y ponlo en `id` dentro de la lista `calendarios`.

- `nombre` es el texto de la leyenda (la leyenda solo aparece si hay más de un calendario).
- `color` debe ser uno de los colores de Google Calendar, que son los únicos que respeta: `#D50000`, `#E67C73`, `#F4511E`, `#F6BF26`, `#33B679`, `#0B8043`, `#039BE5`, `#3F51B5`, `#7986CB`, `#8E24AA`, `#616161`.

Google actualiza los calendarios importados automáticamente cada pocas horas. Si Airbnb y Booking están sincronizados entre sí, una misma reserva puede aparecer en los dos colores. Deja `calendarios: []` para ocultar el calendario.

---

## Mapa

`mapaEmbed` usa la inserción de Google Maps, que no necesita clave:

```js
mapaEmbed: "https://maps.google.com/maps?q=37.2919423,-6.3845704&z=17&output=embed",
```

Tras `q=` van las coordenadas exactas de la chincheta (latitud,longitud) y `z=` es el zoom. Para obtener las coordenadas de un punto, haz clic derecho sobre él en Google Maps y copia la primera línea del menú. También puedes escribir una dirección (los espacios se escriben `%20`), pero entonces Google pone el punto en el centro de esa zona. `enlaceMapa` es el enlace «Cómo llegar» y admite el enlace corto de Google Maps (`https://maps.app.goo.gl/...`). La lista `distancias` es la tarjeta que aparece sobre el mapa.

---

## Publicación

El dominio de GitHub Pages figura en `CNAME`. Tras fusionar en `main`, comprueba el despliegue y abre [eljardindelbotanico.es](https://eljardindelbotanico.es/). La guía del formulario documenta la vista previa y los orígenes permitidos. Para ensayar el proceso de publicación local, sigue las [instrucciones de desarrollo](_desarrollo/pruebas/README.md).

## Buscadores: sitemap.xml y robots.txt

Los dos archivos están en la raíz del repositorio, junto a `index.html`. GitHub Pages los publica tal cual en la raíz del dominio:

| Archivo | Dirección pública | Para qué sirve |
|---|---|---|
| `sitemap.xml` | `https://eljardindelbotanico.es/sitemap.xml` | Indica a Google y a otros buscadores qué páginas deben indexar |
| `robots.txt` | `https://eljardindelbotanico.es/robots.txt` | Permite rastrear toda la web (incluidos CSS, JavaScript e imágenes) e indica dónde está el sitemap |

`robots.txt` no oculta nada: todo lo que hay en el repositorio es público. No lo uses para proteger información.

### Mantener el sitemap al día

La web es una sola página, así que el sitemap contiene una única URL: `https://eljardindelbotanico.es/`. Las secciones del menú (`#casa`, `#galeria`…) son partes de esa misma página y no se añaden.

- **Cambios importantes en el contenido** (textos, fotos, servicios): pon en `<lastmod>` la fecha en que se publican, en formato `AAAA-MM-DD`. No la cambies por retoques menores: Google solo tiene en cuenta esta fecha si es fiable.
- **Página nueva** (por ejemplo `normas.html`): añade otro bloque `<url>` con su dirección completa:

  ```xml
  <url>
    <loc>https://eljardindelbotanico.es/normas.html</loc>
    <lastmod>2027-01-15</lastmod>
  </url>
  ```

  Usa siempre `https://eljardindelbotanico.es/…`. No pongas direcciones `github.io`, anclas (`#`) ni parámetros (`?utm_…`).
- **Versión en otro idioma** con su propia dirección (por ejemplo `/en/`): añádela también y enlaza las versiones entre sí con `hreflang`, siguiendo la [guía de Google sobre versiones localizadas](https://developers.google.com/search/docs/specialty/international/localized-versions).

### Registrar el sitemap en Google Search Console

1. Entra en [Google Search Console](https://search.google.com/search-console) y elige la propiedad de `eljardindelbotanico.es`.
2. En el menú lateral, abre **Indexación → Sitemaps**.
3. Escribe `sitemap.xml` en el campo para añadir un sitemap nuevo y pulsa **Enviar**.
4. Al cabo de unos minutos el estado debe ser **Correcto**, con 1 página descubierta.

No hace falta volver a enviarlo cada vez que lo cambies: Google lo vuelve a leer periódicamente.

---

## Metadatos SEO y redes sociales

Al principio del `<head>` de `index.html`, en el bloque comentado **«METADATOS SEO Y REDES SOCIALES»**, están las etiquetas que leen Google y las redes sociales. Están escritas tal cual en el HTML (no las genera JavaScript), porque WhatsApp, Facebook, X o LinkedIn no ejecutan JavaScript al crear la vista previa de un enlace.

| Etiqueta | Para qué sirve |
|---|---|
| `<title>` | Título del resultado en Google y de la pestaña del navegador. Unos 50-60 caracteres |
| `<meta name="description">` | Texto bajo el título en Google (si Google decide usarlo). Unos 140-160 caracteres |
| `<link rel="canonical">` | Dirección oficial de la página: siempre `https://eljardindelbotanico.es/` |
| `og:*` (Open Graph) | Vista previa al compartir en WhatsApp, Facebook, LinkedIn, Telegram... |
| `twitter:*` | Vista previa en X (Twitter), con imagen grande (`summary_large_image`) |

### Cambiar el título o la descripción

El mismo texto aparece en varios sitios. Cámbialo en todos para que no se contradigan:

1. `<title>`, `og:title` y `twitter:title`.
2. `<meta name="description">`, `og:description` y `twitter:description`.
3. En los datos estructurados, entidad `WebPage`: `name` (= título) y `description`.

Escribe textos naturales y ciertos, que se correspondan con lo que se ve en la página. No repitas palabras clave ni uses `meta keywords` (Google la ignora). El título de la pestaña no se toca desde `CONFIG`: el JavaScript ya no lo sobrescribe.

### Dirección canónica

`canonical`, `og:url`, la `<loc>` de `sitemap.xml` y la `url` del JSON-LD deben ser la misma: `https://eljardindelbotanico.es/`, con HTTPS, sin `www`, sin `github.io`, sin anclas (`#galeria`) ni parámetros (`?utm_…`). Debe haber una sola etiqueta `canonical`.

### Imagen para compartir

La imagen es `imagenes/og-casa-rural-piscina-jardin-donana.jpg`: un recorte de `imagenes/piscina.avif` (la foto original no se ha modificado) a **1200 × 630 px en JPEG**, el formato que aceptan todas las redes (AVIF no es compatible con varias de ellas). Pesa unos 190 KB.

Para cambiarla:

1. Prepara una foto real de la casa en JPEG de 1200 × 630 px (proporción 1,91:1), recortada sin deformar, de menos de 300 KB si es posible.
2. Guárdala en `imagenes/` con un nombre sin espacios, tildes ni `ñ`.
3. Actualiza `og:image`, `og:image:secure_url` y `twitter:image` con la dirección completa (`https://eljardindelbotanico.es/imagenes/...`), y `og:image:width`, `og:image:height`, `og:image:type` y los dos `...:image:alt` con los datos reales.

Las redes guardan la vista previa en caché durante días. Tras publicar un cambio, fuérzala con el [Depurador de compartir de Facebook](https://developers.facebook.com/tools/debug/) (sirve también para WhatsApp) y el [Post Inspector de LinkedIn](https://www.linkedin.com/post-inspector/).

### Idiomas

Los metadatos estáticos están en español (`<html lang="es">`, `og:locale` `es_ES`) y tiene una única dirección, así que no lleva etiquetas `hreflang`. Si algún día se crea una versión en otro idioma con su propia dirección (por ejemplo `/en/`), esa página necesitará su propio título, descripción, `canonical`, `og:locale` (`en_GB`), etiquetas `hreflang` recíprocas en ambas versiones y su entrada en `sitemap.xml`. No añadas `hreflang` que apunten todas a la misma dirección.

### Cuenta de X

No se usa `twitter:site` porque el alojamiento no tiene cuenta oficial en X. Si se crea, añade `<meta name="twitter:site" content="@cuenta">` junto a las demás etiquetas `twitter:*`.

---

## Datos estructurados (Schema.org)

Para que Google, Bing y otros buscadores entiendan qué es el alojamiento, dónde está y qué ofrece, `index.html` lleva en el `<head>` un único bloque `<script type="application/ld+json">`, justo debajo de las etiquetas `<meta>`. No se ve en la página y no usa JavaScript: está escrito tal cual en el HTML.

El bloque usa `@graph` con tres entidades enlazadas por `@id`:

| Entidad | `@id` | Qué representa |
|---|---|---|
| `WebSite` | `https://eljardindelbotanico.es/#website` | La web oficial |
| `WebPage` | `https://eljardindelbotanico.es/#webpage` | La página de inicio. Apunta a la web (`isPartOf`) y al alojamiento (`mainEntity`) |
| `VacationRental` | `https://eljardindelbotanico.es/#alojamiento` | La villa: nombre, descripción, teléfono, horarios, dirección, coordenadas, fotos, perfiles de Airbnb y Booking (`sameAs`) |

Dentro de `VacationRental`, `containsPlace` (tipo `Accommodation`) recoge la capacidad (`occupancy`), los dormitorios, los baños, las camas (`bed`) y las comodidades (`amenityFeature`), incluido el número de registro turístico (`licenseNum`).

### Mantenerlos al día

Los datos estructurados **repiten** información del bloque `CONFIG`. Si cambias algo de esta lista en `CONFIG`, cámbialo también en el JSON-LD:

| Dato en CONFIG | Propiedad en el JSON-LD |
|---|---|
| `telefono` | `telephone` |
| `licencia` | `amenityFeature` → `licenseNum` |
| `maxViajeros`, `dormitorios`, `camas`, `banos` | `occupancy`, `numberOfBedrooms`, `numberOfBathroomsTotal`, `bed` |
| `servicios`, `casaTexto2` | `amenityFeature` |
| `normas` (horas de llegada y salida) | `checkinTime`, `checkoutTime` (formato `HH:MM:SS`) |
| `mapaEmbed` (coordenadas) | `geo` |
| `enlaceAirbnb`, `enlaceBooking` | `sameAs` |
| Fotos de `imagenes/` | `image` |

Reglas:

- **No cambies** `identifier` (`eljardindelbotanico-hinojos`) ni los `@id`: Google los usa para reconocer el mismo alojamiento a lo largo del tiempo.
- Los nombres de comodidades que entiende Google van **en inglés** y con la grafía exacta de su [lista](https://developers.google.com/search/docs/appearance/structured-data/vacation-rental) (`pool`, `wifi`, `ac`, `fireplace`…). Las que no están en esa lista se escriben en español y Google puede ignorarlas.
- Pon solo datos que también aparezcan en la web y sean ciertos. No añadas precios, disponibilidad ni valoraciones copiadas de Airbnb o Booking.
- Las fotos van con dirección completa (`https://eljardindelbotanico.es/imagenes/...`). La `ñ` se escribe `%C3%B1` (por ejemplo `ba%C3%B1o_torreta.avif`). Google pide al menos 8, con dormitorio, baño y zona común.
- Si añades una dirección postal o el código postal, hazlo dentro de `address` (`streetAddress`, `postalCode`) y solo si quieres que sean públicos.

### Validar después de cada cambio

1. Comprueba que el JSON es válido (una coma de más lo invalida entero). Por ejemplo, pega el contenido del bloque en [jsonlint.com](https://jsonlint.com).
2. Publica el cambio y pasa la dirección `https://eljardindelbotanico.es/` por:
   - [Schema Markup Validator](https://validator.schema.org/): validez según Schema.org. Debe salir sin errores.
   - [Prueba de resultados enriquecidos de Google](https://search.google.com/test/rich-results): requisitos de Google.
3. En Search Console, **Inspección de URLs → Solicitar indexación** si el cambio es importante.

### Limitaciones

- Un marcado válido no garantiza resultados enriquecidos. Los resultados de alquiler vacacional de Google están reservados a proveedores integrados con **Google Hotel Center** (por invitación o mediante su formulario de interés). Para una web propia como esta, el marcado sirve sobre todo para que los buscadores identifiquen bien el alojamiento.
- Por eso es normal que la Prueba de resultados enriquecidos diga que la página no es apta para un tipo concreto de resultado, aunque Schema Markup Validator no muestre errores.
- No se incluyen valoraciones (`aggregateRating`, `review`): las de la web proceden de Airbnb, y Google no admite marcar reseñas recogidas en otras plataformas.

---

## Registro de viajeros

El formulario de `/checkin/` verifica la invitación firmada v2 y muestra la información de protección de datos de esa estancia antes de recoger la ficha. Cada viajero genera un PDF y un JSON de esquema v1. La página lleva `noindex` y queda fuera de la portada y del sitemap.

La configuración de producción habilita la subida. La recepción efectiva depende de la invitación, la clave pública, el aviso y los permisos de Nextcloud. Las invitaciones v1 requieren un enlace nuevo en producción.

Guía completa (invitación, entornos, Nextcloud y CORS, contrato de archivos, privacidad, vista previa en Netlify y pruebas): **[REGISTRO-VIAJEROS.md](REGISTRO-VIAJEROS.md)**.

---

## Personalización avanzada

| Qué cambiar | Dónde |
|---|---|
| Colores | Variables CSS en `:root`, al inicio de `<style>` |
| Tipografías | Enlace de Google Fonts en `<head>` y variables `--serif` / `--sans` |
| Añadir o quitar secciones | HTML, entre `<main>` y `</main>` |

La web respeta la preferencia del sistema «reducir movimiento»: si está activada, se desactivan las animaciones.

---

## Licencia

Uso libre para el proyecto de esta casa rural.
