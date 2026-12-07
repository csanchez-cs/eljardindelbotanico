# El Jardín del Botánico — Página web

Web de la villa **El Jardín del Botánico** (Hinojos, Huelva — Parque Natural de Doñana).

Es una página estática: un único archivo `index.html` más la carpeta `imagenes/`. No necesita instalación, servidor ni base de datos. Para verla, abre `index.html` con doble clic.

---

## Estructura

```
eljardindelbotanico/
├── index.html    # Toda la web (HTML + CSS + JavaScript)
├── README.md     # Esta guía
└── imagenes/     # Fotos de la casa (.avif)
```

---

## Cambiar textos

Todo el contenido está al principio de `index.html`, en el bloque `const CONFIG = { ... }`. Está dividido en secciones numeradas, en el mismo orden en que aparecen en la página:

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

Los enlaces a Airbnb y Booking de toda la página se actualizan con esas fechas y viajeros, para que el visitante vea directamente el precio de su estancia.

### Normas de la casa

La lista `normas` aparece bajo los botones de reserva. Añade o quita líneas libremente.

---

## Calendario de disponibilidad (Google Calendar)

La sección «Disponibilidad» muestra un Google Calendar público sincronizado con Airbnb. Para configurarlo o cambiarlo:

1. En **Airbnb → Calendario → Disponibilidad → Sincronizar calendarios**, copia el enlace **Exportar calendario** (termina en `.ics`).
2. En [calendar.google.com](https://calendar.google.com): **Otros calendarios → Desde URL**, pega el enlace `.ics`.
3. En la configuración de ese calendario, hazlo **público** y, en **Integrar el calendario**, copia la dirección del `src` del iframe.
4. Pégala en `calendarioSrc` dentro de CONFIG.

Google actualiza el calendario importado automáticamente cada pocas horas. Deja `calendarioSrc: ""` para ocultarlo.

---

## Mapa

`mapaEmbed` usa la inserción de Google Maps, que no necesita clave:

```js
mapaEmbed: "https://maps.google.com/maps?q=Hinojos,%20Huelva&z=13&output=embed",
```

Cambia lo que va tras `q=` para centrar el mapa en otro sitio (los espacios se escriben `%20`), y `z=` para el zoom. La lista `distancias` es la tarjeta que aparece sobre el mapa.

---

## Publicar en internet (gratis)

### GitHub Pages

1. En el repositorio de GitHub: **Settings → Pages**.
2. **Source: Deploy from a branch → `main` → `/ (root)` → Save**.
3. En un par de minutos estará en `https://csanchez-cs.github.io/eljardindelbotanico/`.

Cada cambio que llegue a `main` se publica solo.

### Netlify

Crea una cuenta en [netlify.com](https://netlify.com) y conecta el repositorio de GitHub, o arrastra la carpeta del proyecto a la zona de despliegue.

### Cualquier hosting

Sube `index.html` y la carpeta `imagenes/` por FTP.

En los tres casos puedes conectar un dominio propio con HTTPS gratuito.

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
