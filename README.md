# El Jardín del Botánico — Página web

Página web estática para casa rural: una sola archivo HTML, sin instalaciones, sin servidor. Ábrete en cualquier navegador.

---

## Inicio rápido

1. Descarga o clona este repositorio.
2. Crea una carpeta `fotos/` junto al archivo `index.html`.
3. Guarda tus imágenes dentro con los nombres indicados abajo.
4. Abre `index.html` con doble clic → se abre en el navegador.

---

## Cambiar textos

Todos los textos (nombre, lema, teléfono, email, dirección, licencia…) están al principio de `index.html`, en el bloque `const CONFIG`. Edítalos con cualquier editor de texto (Bloc de notas, VS Code, etc.) y guarda.

---

## Cambiar fotos

Crea la carpeta `fotos/` junto al `index.html` y guarda tus imágenes con estos nombres:

| Archivo              | Dónde aparece                        |
|----------------------|--------------------------------------|
| `fotos/portada.jpg`  | Foto de fondo de la portada          |
| `fotos/fachada.jpg`  | Sección "La casa"                    |
| `fotos/entorno.jpg`  | Sección "El entorno"                 |
| `fotos/galeria-1.jpg` … `galeria-6.jpg` | Galería de fotos |

Si una foto falta, la web muestra un aviso con el nombre exacto del archivo que hay que añadir.

### Añadir más fotos a la galería

Abre `index.html`, busca el bloque `galeria:` en CONFIG y añade una línea:

```js
{ src: "fotos/galeria-7.jpg", titulo: "Vista desde la terraza" },
```

### Quitar una foto de la galería

Borra su línea del bloque `galeria:`.

### Consejos para las fotos

- Formato JPG, horizontal preferiblemente.
- Ancho recomendado: 1600–2000 px (portada puede ser mayor).
- Comprime antes de subir: [tinypng.com](https://tinypng.com) o [squoosh.app](https://squoosh.app).

---

## Reservas y disponibilidad

### Airbnb

1. Pon la URL de tu anuncio en `CONFIG.enlaceAirbnb`.
2. Aparecerá un botón "Ver en Airbnb" tanto en la sección de disponibilidad como en el CTA final.

### Booking.com (opcional)

Pon la URL de tu anuncio en `CONFIG.enlaceBooking`. Deja `""` para ocultarlo.

### WhatsApp

Pon tu número en `CONFIG.whatsapp` (solo dígitos, con prefijo internacional, sin el `+`). Aparecerá un botón flotante en todas las páginas y un botón en el CTA final.

---

## Calendario de disponibilidad (iCal / Airbnb)

La web muestra un calendario con las fechas ocupadas leyendo el enlace iCal de Airbnb configurado en `index.html`:

```js
calendarioIcalUrl: "https://www.airbnb.es/calendar/ical/...",
```

Para cambiarlo, ve a **Airbnb → Anfitrión → Calendario → Disponibilidad → Sincronizar calendarios**, copia el enlace **Exportar calendario** (termina en `.ics`) y pégalo en `CONFIG.calendarioIcalUrl`.

> **Actualización automática**: el calendario se consulta cada vez que se abre la página. En Netlify se usa primero la función propia `/.netlify/functions/ical`, porque los navegadores no pueden leer directamente muchos enlaces `.ics` de Airbnb por las reglas CORS aunque `wget` o `curl` sí puedan descargarlos. Si la función no está disponible, la web intenta proxies públicos de solo lectura como respaldo. Si Airbnb o un proxy bloquean temporalmente la consulta, se muestra un enlace a la página de reserva en lugar de enlazar al fichero `.ics`.

### Alternativa con Google Calendar

Si prefieres usar un calendario público embebido de Google, deja `calendarioIcalUrl: ""` y pega el `src` del iframe en `calendarioSrc`.

---

## Publicar en internet (gratis)

### Opción A — Netlify (más fácil)

1. Ve a [netlify.com](https://netlify.com) y crea una cuenta gratuita.
2. Arrastra la carpeta completa (con `index.html` y la carpeta `fotos/`) a la zona de despliegue.
3. En segundos obtendrás una URL pública. Puedes conectar tu propio dominio.

### Opción B — GitHub Pages

1. Sube este repositorio a GitHub.
2. Ve a **Settings → Pages → Source → Deploy from a branch → main / root**.
3. La web estará disponible en `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

### Opción C — Cualquier hosting

Sube la carpeta completa (el `index.html` + la carpeta `fotos/`) por FTP a tu hosting. No se necesita base de datos ni lenguaje de servidor.

---

## Estructura del proyecto

```
eljardindelbotanico/
├── index.html       # Toda la web (HTML + CSS + JS en un solo archivo)
├── README.md        # Esta guía
└── fotos/           # Crea esta carpeta y añade tus imágenes
    ├── portada.jpg
    ├── fachada.jpg
    ├── entorno.jpg
    ├── galeria-1.jpg
    └── ...
```

---

## Personalización avanzada

| Qué cambiar | Dónde está |
|---|---|
| Colores del sitio | Variables CSS `:root` al inicio del `<style>` |
| Fuentes tipográficas | Enlace de Google Fonts en el `<head>` + propiedad `font-family` |
| Secciones de servicios | Array `servicios:` en CONFIG |
| Opiniones / reseñas | Array `opiniones:` en CONFIG |
| Añadir/quitar secciones | Editar el HTML directamente |

---

## Licencia

Uso libre para el proyecto personal de esta casa rural.
