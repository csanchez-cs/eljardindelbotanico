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

## Calendario de disponibilidad

La sección «Disponibilidad» muestra un calendario mensual de solo lectura con los días libres y ocupados, alimentado por el calendario iCal de Airbnb. **La URL privada del iCal nunca se publica**: un workflow de GitHub Actions la lee del secreto `AIRBNB_ICAL_URL`, descarga el calendario, se queda únicamente con las fechas de inicio y fin de cada reserva o bloqueo (sin nombres, códigos de reserva ni ningún otro dato) y publica el archivo `datos/disponibilidad.json` junto con el resto de la web.

### Configuración del calendario de disponibilidad

**1. Copiar la URL de exportación iCal desde Airbnb**

1. Entra en Airbnb como anfitrión y abre **Calendario**.
2. En **Disponibilidad** (o **Conectar calendarios**, según la versión de Airbnb), busca **Sincronizar calendarios → Exportar calendario**.
3. Copia el enlace que termina en `.ics`. Ese enlace contiene un código privado: **no lo pegues en ningún archivo del repositorio** ni lo compartas.

**2. Crear el secreto `AIRBNB_ICAL_URL` en GitHub**

1. Abre el repositorio en GitHub y entra en **Settings**.
2. En el menú lateral: **Secrets and variables → Actions**.
3. Pulsa **New repository secret**.
4. Name: `AIRBNB_ICAL_URL` (exactamente así) · Secret: la URL copiada de Airbnb.
5. Pulsa **Add secret**.

**3. Activar GitHub Pages con GitHub Actions (solo la primera vez)**

1. En el repositorio: **Settings → Pages**.
2. En **Build and deployment → Source**, elige **GitHub Actions**.

**4. Ejecutar el workflow manualmente**

1. Ve a la pestaña **Actions** del repositorio.
2. Elige el workflow **«Desplegar web y disponibilidad»** en la lista de la izquierda.
3. Pulsa **Run workflow → Run workflow** (rama `main`).

**Frecuencia de actualización**

- El workflow se ejecuta solo **cada 30 minutos**, además de en cada push a `main` y cuando lo lances a mano.
- La sincronización **no es instantánea**: Airbnb tarda un rato en reflejar los cambios en su iCal y GitHub puede retrasar unos minutos las ejecuciones programadas. Cuenta con un desfase de hasta ~1 hora.
- Si Airbnb no responde en una ejecución, se conserva la última disponibilidad válida (el workflow lo indica con un *warning*).
- GitHub desactiva las ejecuciones programadas si el repositorio pasa ~60 días sin actividad; se reactivan con un clic desde la pestaña Actions.

**Probar en local sin publicar la URL privada**

- Con datos ficticios: `cp datos/disponibilidad.ejemplo.json datos/disponibilidad.json`. El archivo de ejemplo contiene **fechas de prueba** y la copia está en `.gitignore`, así que nunca se sube al repositorio.
- Con datos reales, pasando la URL solo como variable de entorno (no queda en ningún archivo): `AIRBNB_ICAL_URL="https://…ics?…" node scripts/generar-disponibilidad.mjs`
- Arranca un servidor local con `python3 -m http.server` y abre `http://localhost:8000`. (Si abres `index.html` con doble clic todo funciona menos el calendario, porque el navegador no permite leer el JSON desde `file://`.)
- Tests del análisis de fechas: `node --test scripts/generar-disponibilidad.test.mjs`

**Qué consume la web**

El frontend lee `datos/disponibilidad.json`: una lista de rangos `{ "start", "end" }` donde `end` es **exclusivo**, igual que en iCalendar (es el día de salida, que vuelve a estar disponible). Ese archivo no está en el repositorio: lo genera el workflow en cada despliegue.

---

## Publicar en internet (gratis)

### Opción A — Netlify (más fácil)

1. Ve a [netlify.com](https://netlify.com) y crea una cuenta gratuita.
2. Arrastra la carpeta completa (con `index.html` y la carpeta `fotos/`) a la zona de despliegue.
3. En segundos obtendrás una URL pública. Puedes conectar tu propio dominio.

### Opción B — GitHub Pages (recomendada: incluye el calendario de disponibilidad)

1. Sube este repositorio a GitHub.
2. Ve a **Settings → Pages → Source** y elige **GitHub Actions**.
3. Configura el secreto `AIRBNB_ICAL_URL` y lanza el workflow (ver la sección [Configuración del calendario de disponibilidad](#configuración-del-calendario-de-disponibilidad)).
4. La web estará disponible en `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

> Las opciones A y C publican la web, pero **sin** el calendario de disponibilidad: el archivo de fechas lo genera el workflow de GitHub Actions.

### Opción C — Cualquier hosting

Sube la carpeta completa (el `index.html` + la carpeta `fotos/`) por FTP a tu hosting. No se necesita base de datos ni lenguaje de servidor.

---

## Estructura del proyecto

```
eljardindelbotanico/
├── index.html                          # Toda la web (HTML + CSS + JS en un solo archivo)
├── README.md                           # Esta guía
├── imagenes/                           # Fotos de la web
├── datos/
│   └── disponibilidad.ejemplo.json     # Datos FICTICIOS para probar en local
│                                       # (datos/disponibilidad.json lo genera GitHub Actions)
├── scripts/
│   ├── generar-disponibilidad.mjs      # Descarga el iCal de Airbnb y genera el JSON
│   └── generar-disponibilidad.test.mjs # Tests del análisis de fechas
└── .github/workflows/despliegue.yml    # Publica la web + disponibilidad cada 30 min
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
