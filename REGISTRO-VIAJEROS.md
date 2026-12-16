# Registro de viajeros (`/checkin/`)

Guía técnica de la página `https://eljardindelbotanico.es/checkin/`, que recoge la ficha de cada viajero con un formulario propio, genera un PDF y un JSON en el navegador y los deposita en la carpeta de subida (File Drop) de Nextcloud de cada reserva.

> **Esta guía es pública**: todo lo que hay en el repositorio se publica en la web. No escribas aquí enlaces reales, tokens, claves privadas, contraseñas ni datos de huéspedes. Todos los ejemplos son ficticios.

La creación de invitaciones, la apertura y cierre de las carpetas, la revisión de fichas y la generación del XML para SES.HOSPEDAJES los hace el gestor del propietario, **fuera de esta web**.

---

## Cómo funciona

1. El propietario entrega al grupo un enlace firmado: `https://eljardindelbotanico.es/checkin/#v1.<datos>.<firma>`. La misma página sirve para todas las reservas.
2. La página verifica la firma **en el navegador**, con la clave pública del propio sitio, y muestra las fechas de la estancia y «Una ficha por viajero».
3. Cada persona completa su ficha en cuatro pasos: identidad, domicilio y contacto, revisión y firma.
4. Al enviar, el navegador genera un PDF A4 y un JSON con un identificador aleatorio (`submissionId`) y los sube a Nextcloud: primero `<submissionId>.pdf` y después `<submissionId>.json`.
5. Solo cuando el servidor confirma la creación de los dos archivos (`201 Created`) aparece «Hemos recibido la ficha de una persona» y el botón «Registrar a otra persona», que deja la ficha en blanco.

Varias personas pueden usar el mismo enlace a la vez en distintos móviles. La web no cuenta huéspedes, no comparte nada entre pestañas y no cierra el enlace tras un envío.

Los enlaces antiguos de Nextcloud Forms (`/checkin/#Identificador`) **ya no funcionan**: se tratan como cualquier enlace no válido. La web no toca los formularios ni las respuestas que haya en Nextcloud Forms.

---

## La invitación v1 (lo que comprueba la web)

- Lee solo lo que va detrás de `#` (nunca la consulta `?` ni el servidor). Formato exacto `v1.S.F`, máximo 2048 caracteres, base64url sin relleno y canónico.
- `F` son 64 bytes (r‖s). Firma ECDSA P-256 con SHA-256 sobre los bytes de `v1.` + `S` tal como viene en el enlace.
- La clave pública se carga **solo** de `/checkin/claves/<entorno>/publica.jwk.json` del propio sitio, según el entorno configurado. El `kid` de la invitación debe coincidir con el de esa clave.
- Campos de `S` (exactamente estos): `v` = 1, `kid` (24 hex), `reservationId` (32 hex), `invitationVersion` (entero ≥ 1), `env` (`pruebas` o `produccion`, igual al del sitio), `entrada` < `salida` (fechas reales), `expiresAt` (con hora y desplazamiento) y `uploadToken` (8–128 caracteres `[A-Za-z0-9_-]`).
- La caducidad se comprueba al abrir y antes de enviar. Aunque la firma sea correcta, Nextcloud puede haber retirado el permiso: la web lo detecta al subir (401/403/404).
- Sin enlace o con un formato no admitido se muestra: «Abre el enlace completo de tu reserva. Si no funciona, solicita uno nuevo al alojamiento». Estos errores no hacen ninguna petición, ni siquiera de la clave.
- El token nunca se muestra, no se escribe en consola y no entra en el PDF ni en el JSON.

## Entornos y clave pública

El entorno lo decide el **origen exacto** de la página, en `checkin/js/config.js`:

| Origen | Entorno | Subida real | Demostración |
|---|---|---|---|
| `https://eljardindelbotanico.es` | `produccion` | **desactivada** (`subidaReal: false`) hasta completar las comprobaciones | no |
| `http://localhost:8000`, `http://127.0.0.1:8000` | `pruebas` | sí (en las pruebas automáticas se simula) | sí |
| Origen de pruebas estable (pendiente, ver abajo) | `pruebas` | sí | sí |
| Cualquier otro (vistas previas de Netlify, otro puerto…) | ninguno | no | sí, solo la demostración |

**Dónde colocar la clave pública** (solo la parte pública, la que proporciona el gestor):

```
checkin/claves/produccion/publica.jwk.json   ← producción
checkin/claves/pruebas/publica.jwk.json      ← pruebas
```

Formato (ejemplo ficticio):

```json
{"crv":"P-256","ext":true,"key_ops":["verify"],"kid":"0123456789abcdef01234567","kty":"EC","x":"…","y":"…"}
```

- La web rechaza cualquier clave con parte privada (`d`), de otra curva o con `key_ops` distinto de `["verify"]`.
- **Mientras falte el archivo**, las invitaciones válidas muestran «El registro en línea no está disponible» (fallo seguro).
- Al rotar la clave, sustituye el archivo; las invitaciones firmadas con la anterior dejarán de valer.
- No subas nunca la clave privada ni claves de pruebas automáticas: las pruebas generan claves efímeras en cada ejecución.

## Activar la subida real en producción

Hasta que se cumpla todo, la página de producción no recoge fichas:

1. [ ] Clave pública de producción en `checkin/claves/produccion/publica.jwk.json`.
2. [ ] Aviso de privacidad completo en `checkin/js/privacidad.js` (sin campos `null`; ver «Privacidad»). En producción la página no recoge fichas si falta alguno.
3. [ ] CORS configurado en el servidor y comprobado **desde un navegador** con una carpeta de ensayo (ver «Nextcloud»).
4. [ ] Pruebas manuales con el servidor real superadas (lista al final).
5. [ ] Cambiar `subidaReal: false` → `true` en la entrada de producción de `checkin/js/config.js`.

Si cambia el servidor de Nextcloud, cambia `baseNextcloud` en `config.js` **y** `connect-src` en la CSP de `checkin/index.html`.

---

## Nextcloud: lo que necesita la web

| Elemento | Valor |
|---|---|
| Versión | Nextcloud 29 o posterior (ruta WebDAV pública `/public.php/dav/files/{token}`) |
| Recurso | Un enlace público de carpeta **solo de subida** (File Drop) por reserva, sin contraseña |
| Petición | `PUT {BASE}/public.php/dav/files/{uploadToken}/{submissionId}.pdf` y luego `…/{submissionId}.json` |
| Cabeceras que envía | `Content-Type` (`application/pdf` / `application/json`), `X-Requested-With: XMLHttpRequest`, `If-None-Match: *` |
| Sin | cookies, `Authorization`, `Referer`, redirecciones |
| Éxito | `201 Created` en los dos archivos |

La web **solo hace PUT**: nunca lista la carpeta (PROPFIND), ni lee, borra o mueve archivos, ni usa la API OCS.

### CORS (a configurar en el servidor; la web no lo cambia)

Nextcloud no envía cabeceras CORS en `public.php/dav` por defecto, y sin ellas el navegador bloquea la subida aunque `curl` funcione. Hay que añadirlas (normalmente en el proxy inverso) **solo** para la ruta `/public.php/dav/files/`:

| Cabecera / regla | Valor |
|---|---|
| Orígenes permitidos | `https://eljardindelbotanico.es` y, aparte, el origen de pruebas estable. Sin comodines (`*`, `*.netlify.app`) |
| `Access-Control-Allow-Methods` | `PUT, OPTIONS` |
| `Access-Control-Allow-Headers` | `Content-Type, If-None-Match, X-Requested-With` |
| `Access-Control-Allow-Credentials` | no enviar |
| Preflight `OPTIONS` | responder `204` **sin** pedir autenticación, con las cabeceras anteriores y `Vary: Origin` |
| `Access-Control-Max-Age` | opcional (por ejemplo 600) |

La web no puede comprobar CORS desde aquí: hay que verificarlo en un navegador con una carpeta de ensayo (lista de pruebas manuales).

### Comprobación de permisos del propietario (carpeta de ensayo)

Hazlo con una carpeta de ensayo y datos ficticios, desde una ventana privada **sin sesión** en Nextcloud:

- [ ] El enlace público de la carpeta está en modo «solo subida» (File Drop): al abrirlo no se ven los archivos.
- [ ] Un `PUT` de un archivo nuevo devuelve `201`.
- [ ] Repetir el mismo `PUT` con `If-None-Match: *` devuelve `412` y no sobrescribe el archivo.
- [ ] `PROPFIND`, `GET` y `DELETE` sobre la carpeta o un archivo subido se rechazan.
- [ ] Al retirar el enlace, el `PUT` devuelve `401`, `403` o `404`.
- [ ] Sin la cabecera `X-Requested-With`, Nextcloud rechaza el `PUT` con 401 (así lo documenta Nextcloud, salvo que esté activado el uso compartido federado saliente); la web siempre la envía.
- [ ] El preflight `OPTIONS` desde `https://eljardindelbotanico.es` recibe las cabeceras CORS; desde otro origen, no.

---

## Lo que se entrega por cada viajero

Dos archivos con el mismo identificador aleatorio (16 bytes de `crypto.getRandomValues`, 32 hex). Nunca llevan nombres, DNI ni referencias de cliente en el nombre.

- **`<submissionId>.pdf`**: A4, 1–8 páginas, ≤ 5 MiB, sin cifrar, sin acciones, JavaScript ni adjuntos. Incluye alojamiento, identificación del parte en cada página, fechas, datos revisados, firma (desde 14 años) o constancia del adulto que aporta los datos (menores de 14), y fecha y hora del dispositivo con zona horaria. Tipografía DejaVu Sans (alfabeto latino extendido: tildes, ñ, ç, ł, ø, ’…).
- **`<submissionId>.json`**: ≤ 32 KiB, contrato cerrado validado con el esquema [`checkin/esquema/ficha-v1.schema.json`](checkin/esquema/ficha-v1.schema.json). Lleva `pdf.sha256` (SHA-256 de los bytes exactos del PDF). No incluye la imagen de la firma.

Ambos se derivan de una misma copia congelada de los datos. En los reintentos se envían los mismos bytes con el mismo identificador.

- `signatureStatus`: `signed` desde los 14 años; `adult_reported` antes.
- `issues`: `[]`, o `["SIN_CP"]` si el domicilio está en el extranjero y no tiene código postal. **Esa ficha no está lista para SES**: el propietario debe revisarla (el generador actual de XML exige código postal). La web no inventa códigos.
- El PDF sin su JSON significa ficha incompleta: revísala; el JSON es la marca de ficha completa.

### Qué demuestra (y qué no) cada dato

- `createdAt` es la hora **del dispositivo**; la recepción la registra el servidor (fecha del archivo en Nextcloud).
- El SHA-256 solo permite comprobar que el PDF no ha cambiado respecto al JSON. **No** acredita la identidad, no es un sello de tiempo certificado ni una firma electrónica cualificada.
- La identidad se comprueba **al llegar**, cotejando el documento original con la ficha (sin fotocopiarlo).

### Estados del envío

| Situación | Qué ve el viajero | Qué hace la web |
|---|---|---|
| 201 en PDF y JSON | «Hemos recibido la ficha de una persona» | Borra datos, firma y archivos de la memoria |
| 201 con `Content-Type: text/html` (o XHTML) y cuerpo **vacío** (Nextcloud con Apache) | Igual que el anterior | Lee como mucho el primer byte del cuerpo; si está vacío, cuenta como 201 |
| 201 con una página HTML real (inicio de sesión, error) o con error al leer el cuerpo | «No hemos podido confirmar el envío» | Incierto: no sube el JSON |
| Red cortada, tiempo agotado, cancelación, 5xx, 2xx inesperado o HTML | «No hemos podido confirmar el envío» + «Volver a intentarlo» | Conserva en memoria los mismos bytes e ID; reintenta solo lo que falte |
| 412 tras un intento incierto | «No hemos podido confirmar la recepción» + referencia de 8 caracteres | No lo da por recibido; queda pendiente de revisión |
| 412 en el primer intento | Pide contactar con la referencia | No reintenta ni sobrescribe |
| 401/403/404 | «Este enlace ya no admite fichas» | Permite reintentar si se restaura el permiso |
| 507 / 413 / 423 / 429 | Mensaje sin detalles técnicos | Permite reintentar |

---

## Reglas de la ficha

Las reglas siguen el contrato del gestor actual (**requisitos del programa**). Lo marcado como «pendiente de contrastar» debe revisarse con el [Real Decreto 933/2021](https://www.boe.es/eli/es/rd/2021/10/26/933/con), la [Orden INT/1922/2003](https://www.boe.es/buscar/act.php?id=BOE-A-2003-13865), la [nota de la AEPD](https://www.aepd.es/guias/nota-aepd-registro-hospedajes.pdf) y el régimen del alojamiento antes del uso real (desde este entorno no se pudo acceder a esos textos).

| Regla | Origen |
|---|---|
| Nombre y primer apellido obligatorios, máximo 50 caracteres, alfabeto latino | Programa |
| Segundo apellido obligatorio con DNI español | Programa (gestor) |
| Edad en años cumplidos el día de entrada, con fechas civiles (29/02 → 1 de marzo) | Programa |
| Menor de 14: sin documento posible, sin firma, datos aportados por un adulto | Programa; pendiente de contrastar |
| Desde 14 años: documento y firma individual | Programa; pendiente de contrastar |
| Menores de 18: adulto responsable y parentesco (PM, HJ, AB, NI, HR, TI, SB, TU, OT) | Programa; pendiente de contrastar la lista y el sentido de la relación con el esquema oficial |
| Número de soporte (9 caracteres) con DNI y NIE | Programa (gestor) |
| Código postal obligatorio; en España 5 cifras con provincia 01–52 | Programa (gestor de XML) |
| Un contacto: teléfono o correo | Programa; pendiente de contrastar qué exige la norma |
| Sin fotos del documento, datos bancarios, tarjetas ni datos del contrato | Decisión del proyecto |

Decisiones abiertas para el propietario:

- Un adulto responsable de varios menores con relaciones distintas solo puede indicar una; la web le pide «Otra relación» en ese caso.
- Con DNI sin segundo apellido la web no deja continuar y ofrece ayuda (no inventa apellidos).
- Los nombres admiten solo alfabeto latino (como los documentos de viaje), para que el PDF los muestre bien.

---

## Privacidad

- Sin analítica, CDN, tipografías externas, cookies, `localStorage`, `sessionStorage` ni IndexedDB. Sin registros en consola. Todo el estado vive en memoria y se borra tras cada envío, al cambiar de enlace y al salir de la página (Atrás o recargar no muestran datos anteriores).
- `noindex,nofollow,noarchive`, `no-referrer` y una CSP sin scripts ni estilos en línea: `connect-src` solo permite el propio sitio y `https://secloud.duckdns.org`; `frame-src 'none'`.
- La página no funciona dentro de marcos de otros sitios (comprobación en `app.js`). En GitHub Pages no se pueden enviar cabeceras propias; en Netlify se envían `X-Frame-Options: DENY` y `frame-ancestors 'none'` solo para `/checkin/`.
- Ninguna respuesta del viajero llega al alojamiento estático: solo viaja por `PUT` a Nextcloud.

### Aviso de privacidad (`checkin/js/privacidad.js`)

Se muestra en el paso de revisión, separado de la firma. **No se pide consentimiento** para el registro legal. Los campos en `null` están pendientes y se ven como «[Pendiente de confirmar por el titular]»:

- [ ] **Responsable** (titular del alojamiento, NIF) — pendiente.
- [ ] **Contacto** para consultas y derechos — pendiente.
- [ ] **Conservación**: plazo que fije el titular conforme a la norma — pendiente.
- [ ] Revisar las propuestas de **finalidad**, **base jurídica**, **destinatarios** y **derechos**.
- [ ] Cambiar `version` en cada modificación (se guarda en cada ficha como `privacyVersion`).

Procedimiento del propietario: acceso restringido a la cuenta de Nextcloud, retirada del enlace al terminar cada estancia, revisión de cada envío (y de las fichas con `SIN_CP` o sin JSON) y eliminación según los plazos aplicables.

---

## Demostración y vista previa

### Demostración

En cualquier origen que no sea producción, `/checkin/#demo` abre una prueba rotulada «Prueba con datos ficticios. No se enviará ninguna ficha», con un botón para rellenar datos ficticios. Genera el PDF y el JSON en el navegador para revisarlos y **nunca** contacta con Nextcloud ni muestra un mensaje de recepción. En producción, `#demo` es un enlace no válido.

### Vista previa en Netlify

`netlify.toml` construye `_publicacion/` con `_desarrollo/scripts/construir-publicacion.mjs`, que copia solo lo público (`index.html`, `imagenes/`, `checkin/`, `robots.txt`, `sitemap.xml`), comprueba que no hay claves privadas ni pruebas, verifica las rutas absolutas de `/checkin/` y escribe `_headers` (noindex en todo lo que no sea producción y cabeceras anti-incrustación en `/checkin/`). No cambia el dominio, el DNS ni GitHub Pages.

Para activarla (requiere una cuenta de Netlify; no se ha hecho desde aquí):

1. En Netlify: *Add new project → Import from Git* → este repositorio. La configuración se lee de `netlify.toml`.
2. **No** añadas el dominio propio. Deja las *Deploy Previews* activadas para pull requests.
3. *Forms → Form detection*: déjalo **desactivado** (el formulario no lleva el atributo `netlify`, así que no se procesaría, pero así se evita cualquier captura).
4. Opcional: *Visibility / Password protection* para que las vistas previas no sean públicas.
5. Las vistas previas (`deploy-preview-N--sitio.netlify.app`) solo ofrecen la demostración y rechazan cualquier invitación.
6. Para probar la subida real hace falta un **origen de pruebas estable** (por ejemplo un *branch deploy* fijo `https://pruebas--sitio.netlify.app`): añádelo en `config.js` (entrada comentada) y en CORS. No uses comodines para las vistas previas.

### Probar una subida sintética autorizada

1. Pide al gestor una invitación del entorno `pruebas` para una carpeta de ensayo, y la clave pública de pruebas.
2. Coloca la clave en `checkin/claves/pruebas/publica.jwk.json` (en tu copia local o en la rama del origen de pruebas).
3. Sirve el repositorio (`python3 -m http.server 8000` en la raíz) o usa el origen de pruebas estable; el origen debe estar autorizado en CORS.
4. Abre `http://localhost:8000/checkin/#v1.…` y envía una ficha con **datos ficticios**.
5. Comprueba en Nextcloud la pareja de archivos y el hash: `sha256sum <id>.pdf` debe coincidir con `pdf.sha256` del JSON.

---

## Pruebas

```bash
cd _desarrollo
npm install                 # dependencias de desarrollo (no se publican)
npm run test:unit           # Node: invitación, reglas, contrato JSON, PDF, subida
npm run test:e2e            # Playwright (Chromium); NAVEGADORES=chromium,firefox,webkit para más
```

Las pruebas de navegador sirven el repositorio en `localhost:8000` (pruebas), `localhost:8001` (vista previa) y `_publicacion/` en `localhost:8002`. **Nextcloud está simulado** con interceptación local (Playwright `route`): ninguna petición sale a la red. Cubren el vector de invitación del gestor (válido y con cada carácter alterado), caducidad, entorno, `kid`, cambio de enlace a mitad de proceso y respuestas tardías, edades límite (14 y 18, víspera, día siguiente, 29 de febrero), la familia ficticia (adulta, niño de 13 sin documento, joven de 16), DNI/NIE/pasaporte, códigos postales y `SIN_CP`, firma con rotación y edición posterior, PDF y JSON contra el esquema y el hash, doble clic, cortes entre archivos, 412, permiso revocado, HTML de inicio de sesión, cancelación, dos reservas y dos personas a la vez, red/consola/almacenamiento/historial, 320–1440 px, teclado, zoom, demostración, publicación de Netlify y regresión de la portada.

Limitaciones: se han ejecutado en Chromium y Firefox (escritorio y emulación de móvil), **no** en dispositivos físicos ni en WebKit. Playwright no admite `isMobile` en Firefox: allí la prueba de firma emula pantalla táctil y densidad sin `isMobile`. El script `pdftotext` (poppler) se usa si está instalado.

### Pruebas manuales pendientes con el servidor real (datos ficticios)

- [ ] Preflight y `PUT` desde el navegador al File Drop de ensayo, desde el origen de pruebas y desde producción.
- [ ] `If-None-Match: *` devuelve `412` en la instancia real.
- [ ] Respuesta real de un enlace retirado (401/403/404) y de una carpeta llena.
- [ ] Android/Chrome, iPhone/Safari y Firefox: rellenar, girar el móvil, firmar y enviar.
- [ ] El PDF se abre bien en el visor del propietario y el gestor acepta la pareja.
- [ ] Varias personas del mismo grupo envían a la vez.

---

## Archivos

| Archivo | Qué contiene |
|---|---|
| `checkin/index.html` | Página, textos, contacto de ayuda y CSP |
| `checkin/checkin.css` | Estilos (paleta de la portada; Georgia y fuentes del sistema) |
| `checkin/js/config.js` | Entornos por origen, servidor de Nextcloud, subida real y demostración |
| `checkin/js/invitacion.js` | Lectura y verificación de la invitación v1 |
| `checkin/js/reglas.js` | Normalización, edades y validación |
| `checkin/js/ficha.js` | JSON del contrato, identificador y hash |
| `checkin/js/pdf.js` | PDF con jsPDF |
| `checkin/js/firma.js` | Lienzo de firma propio |
| `checkin/js/envio.js` | Subida PUT y estados |
| `checkin/js/privacidad.js` | Aviso de privacidad configurable |
| `checkin/js/selector-pais.js`, `paises.js` | Selector de país con buscador (ISO 3166-1 alfa-3) |
| `checkin/esquema/ficha-v1.schema.json` | JSON Schema del contrato |
| `checkin/vendor/` | jsPDF y tipografía DejaVu, con licencias |
| `checkin/claves/<entorno>/publica.jwk.json` | Clave pública (la aporta el propietario; no está en el repositorio) |
| `netlify.toml`, `_desarrollo/` | Vista previa, utilidades y pruebas (Jekyll no publica las carpetas que empiezan por `_`) |

### Recursos de terceros

| Recurso | Versión | Licencia |
|---|---|---|
| [jsPDF](https://github.com/parallax/jsPDF) (`checkin/vendor/jspdf/`) | 4.2.1 | MIT |
| [DejaVu Sans](https://dejavu-fonts.github.io/) recortada al alfabeto latino (`checkin/vendor/dejavu/`) | 2.37 | Bitstream Vera / dominio público |
| Catálogo de países de [i18n-iso-countries](https://github.com/michaelwittig/node-i18n-iso-countries) (`checkin/js/paises.js`) | 7.14.0 | MIT |

Para actualizarlos: cambia la versión en `_desarrollo/package.json`, `npm install` y `npm run vendor`. La tipografía se recorta con fontTools:

```bash
pyftsubset DejaVuSans.ttf --unicodes="U+0020-007E,U+00A0-024F,U+0300-036F,U+1E00-1EFF,U+2010-2027,U+2030-203A,U+20AC,U+2116" --layout-features='' --no-hinting --output-file=DejaVuSans-latin.ttf
```

---

## Desactivar o revertir

- **Detener la recogida**: deja `subidaReal: false` en `config.js` o retira la clave pública; la página mostrará «no disponible». Retirar el enlace File Drop en Nextcloud también bloquea los envíos de esa reserva.
- **Quitar la página**: revierte el commit con `git revert`. No hay que tocar `index.html`, `sitemap.xml`, `robots.txt` ni `CNAME`.
