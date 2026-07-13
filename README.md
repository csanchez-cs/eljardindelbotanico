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

## Calendario de disponibilidad (integración iCal / Airbnb)

La web puede mostrar un calendario embebido con las fechas ocupadas de Airbnb. Son **tres pasos**:

**Paso 1 — Exportar el iCal de Airbnb**

1. Ve a **Airbnb → Anfitrión → Calendario**.
2. Haz clic en **Disponibilidad → Sincronizar calendarios**.
3. Copia el enlace **Exportar calendario** (termina en `.ics`).

**Paso 2 — Crear un Google Calendar público**

1. Entra en [calendar.google.com](https://calendar.google.com) con tu cuenta Google.
2. Crea un calendario nuevo (p.ej. "Disponibilidad Jardín del Botánico").
3. En **Configuración del calendario → Otros calendarios → Desde URL**, pega el enlace `.ics` de Airbnb.
4. En **Configuración del calendario → Integrar el calendario**, activa la visibilidad **Pública**.
5. Copia el código `src` del iframe que aparece en esa misma sección.

**Paso 3 — Pegar el src en CONFIG**

Abre `index.html`, busca `calendarioSrc:` y pega el src:

```js
calendarioSrc: "https://calendar.google.com/calendar/embed?src=XXXXX&ctz=Europe%2FMadrid",
```

Guarda el archivo. El calendario aparecerá automáticamente en la sección "Disponibilidad".

> **Actualización automática**: Airbnb y Google Calendar sincronizan cada pocas horas, así que el calendario se actualiza solo sin que tengas que hacer nada más.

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
