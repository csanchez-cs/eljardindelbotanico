# Registro de viajeros (`/checkin/`)

Guía técnica de la página `https://eljardindelbotanico.es/checkin/`, que recoge la ficha de cada viajero con un formulario propio, genera un PDF y un JSON en el navegador y los deposita en la carpeta de subida (File Drop) de Nextcloud de cada reserva.

> **Trata el repositorio como público.** No guardes en Git enlaces reales, tokens operativos, claves privadas, contraseñas ni datos personales. Los recursos de ensayo de `_desarrollo/` están excluidos de la publicación.

La creación de invitaciones, la apertura y cierre de las carpetas, la revisión de fichas y la generación del XML para SES.HOSPEDAJES los hace el gestor del propietario, **fuera de esta web**.

---

## Cómo funciona

1. El gestor entrega explícitamente al operador el enlace firmado de la reserva. El operador lo comparte por un canal privado solo con su grupo. La ruta es `/checkin/#v2.S.F`.
2. El navegador verifica la invitación con la clave pública local. Si el registro está habilitado, aparecen las fechas y el aviso de privacidad de esa estancia antes del primer campo.
3. Cada persona completa su ficha en cuatro pasos: identidad, domicilio y contacto, revisión y firma.
4. Al enviar, el navegador genera un PDF A4 y un JSON con un identificador aleatorio (`submissionId`) y los sube a Nextcloud: primero `<submissionId>.pdf` y después `<submissionId>.json`.
5. Solo cuando el servidor confirma la creación de los dos archivos (`201 Created`) aparece «Hemos recibido la ficha de una persona» y el botón «Registrar a otra persona», que deja la ficha en blanco.

Varias personas pueden usar el mismo enlace a la vez en distintos móviles. La web no cuenta huéspedes, no comparte nada entre pestañas y no cierra el enlace tras un envío.

Los enlaces antiguos de Nextcloud Forms (`/checkin/#Identificador`) **ya no funcionan**: se tratan como cualquier enlace no válido. La web no toca los formularios ni las respuestas que haya en Nextcloud Forms.

---

## Invitaciones v2 y compatibilidad v1

**El enlace es legible y permite depositar archivos.** La firma garantiza integridad y procedencia. Cualquiera que reciba una copia puede decodificar la identidad y el token, incluso después de caducar. El permiso efectivo de depósito depende de Nextcloud. Retira allí los enlaces comprometidos. Entrega el enlace al operador de forma deliberada, sin incluirlo en trazas, métricas, errores, capturas, tickets ni canales públicos. Evita registrar las rutas WebDAV con el token en servidores y proxies.

### Versiones independientes

| Dato | Qué significa |
|---|---|
| Prefijo y entero `v` | Formato de invitación, `v2` con `2` o `v1` con `1` |
| `invitationVersion` | Contador propio de cada reserva, entero entre 1 y 9007199254740991. Se conserva en la ficha |
| `schemaVersion` | Contrato cerrado de la ficha JSON, sigue en 1 |
| Versión del registro local | Formato interno del gestor externo. La web no lo lee ni lo modifica |
| `privacyVersion` | Versión del texto informado, de 1 a 64 caracteres, compartida por el aviso, el PDF y el JSON |

### Formato firmado

El analizador recibe el fragmento **sin** `#`, con un máximo de **2048 caracteres** contando prefijo, puntos, datos y firma. No se toma de la consulta. En v2 se retira de la entrada actual del historial con `replaceState` antes de pedir la clave. Para volver a entrar tras recargar, abre otra vez la invitación original. Esta limpieza no puede borrar copias en mensajería, portapapeles o historiales externos.

- `S` codifica en base64url canónico sin relleno el JSON compacto UTF-8 sin BOM. En v2 las claves se ordenan en los dos niveles y solo se escapa lo que exige JSON. En Python se usa `json.dumps(datos, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")`.
- `F` es la firma ES256 (ECDSA P-256 y SHA-256) de los bytes exactos de `v2.S`, en formato `r || s` de 64 bytes, con 32 por entero sin signo en orden de byte mayor primero. Se codifica en base64url canónico sin relleno. La comprobación de forma canónica es independiente de la verificación sobre el segmento original recibido.
- La raíz v2 tiene exactamente `v`, `kid` (24 hex minúsculas), `env` (`pruebas` o `produccion`), `reservationId` (32 hex minúsculas), `invitationVersion`, `entrada` y `salida` (fechas civiles reales AAAA-MM-DD de 1900 a 2999 en orden estricto), `expiresAt` (instante ISO con hora y zona), `uploadToken` (8–128 caracteres `[A-Za-z0-9_-]`) y `privacidad`. Se rechazan duplicados, ausencias, claves adicionales, tipos incorrectos y anidamientos inesperados.
- El origen exacto fija el entorno, el servidor y la ruta local de la JWK. Se exige el mismo `kid`, firma válida, campos válidos, entorno coincidente y plazo vigente. Se comprueba de nuevo el plazo al terminar la verificación y antes de cada PUT, también en reintentos. Un fallo de v2 es definitivo.
- Las invitaciones v1 mantienen sus nueve campos originales, sin `privacidad`, y la firma de `v1.S` sobre el segmento original. Admiten su serialización anterior. No se completan con la identidad actual. En producción se solicita otra invitación. El ensayo local v1 conserva la recarga y la demostración funciona aparte.

### Único objeto anidado de v2

| Campo de `privacidad` | Valor admitido |
|---|---|
| `responsable` | Nombre, 1–160 puntos de código Unicode |
| `contacto` | Correo de atención, 3–254 puntos de código, una sola `@`, parte local y dominio no vacíos, punto interior del dominio y sin espacios |
| `alojamiento` | Nombre del alojamiento, 1–120 puntos de código |
| `registro_turistico` | Inscripción turística, 1–48 puntos de código |
| `regimen` | Exactamente `no_profesional` |

Las cinco cadenas son obligatorias. El emisor Python debe normalizarlas a NFC y recortar los extremos antes de firmar. La web exige esa forma, sin corregir lo recibido. Se rechazan controles C0 y C1, saltos y separadores de línea o párrafo, controles bidireccionales, sustitutos aislados y los signos `<` y `>`. El emisor debe comprobar además el tamaño del fragmento codificado completo, ya que respetar los límites individuales puede resultar insuficiente. No incluyas DNI, NIF, domicilio, huéspedes ni campos libres. Estos datos nunca determinan destinos de red, claves o enlaces.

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
- Nunca subas claves privadas. Los vectores públicos ficticios se usan únicamente en las pruebas junto con claves efímeras generadas en memoria.

## Activar la subida real en producción

Hasta que se cumpla todo, la página de producción no recoge fichas:

1. [ ] Comprobar con el gestor que la clave pública ya presente en `checkin/claves/produccion/publica.jwk.json` corresponde al emisor autorizado.
2. [ ] Confirmar la emisión de v2 con identidad y completar la revisión jurídica de la plantilla, incluida la conservación. En producción el aviso de cada sesión debe estar completo.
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

Ambos proceden de una misma copia congelada. De la invitación solo se pasan a los generadores el identificador de reserva, el contador y las fechas. El PDF sigue usando el establecimiento de la configuración pública. De la información de privacidad se incorpora únicamente `privacyVersion`. No se añade la identidad firmada a los documentos, al XML ni a las peticiones de subida. El token solo se usa en la ruta WebDAV. En los reintentos se envían los mismos bytes con el mismo identificador.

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

- Sin analítica, CDN, tipografías externas, cookies, `localStorage`, `sessionStorage` ni IndexedDB. Sin registros en consola. Los datos del viajero se borran tras cada envío confirmado. La sesión solo permanece en memoria para registrar a otra persona. Al cambiar de enlace, fallar la verificación, caducar o salir se descartan el aviso, los datos, los documentos y las respuestas pendientes. Si ya salió un PUT, comprueba los posibles archivos incompletos en el depósito.
- `noindex,nofollow,noarchive`, `no-referrer` y una CSP sin scripts ni estilos en línea: `connect-src` solo permite el propio sitio y `https://secloud.duckdns.org`; `frame-src 'none'`.
- La página no funciona dentro de marcos de otros sitios (comprobación en `app.js`). En GitHub Pages no se pueden enviar cabeceras propias; en Netlify se envían `X-Frame-Options: DENY` y `frame-ancestors 'none'` solo para `/checkin/`.
- Ninguna respuesta del viajero llega al alojamiento estático: solo viaja por `PUT` a Nextcloud.

### Aviso de privacidad (`checkin/js/privacidad.js`)

El navegador combina la plantilla pública `AVISO` con los cuatro datos visibles de la invitación v2 verificada. El aviso inmutable de la sesión aparece antes del primer campo y vuelve a estar disponible en la revisión. El correo se presenta como texto. El detalle se abre con teclado o pantalla táctil. **No se pide consentimiento adicional.** Los ensayos v1 y la demo indican que falta identidad.

**El texto sigue en borrador.** Antes de recoger datos en producción corresponde al titular completar estas tareas.

- [ ] Revisar específicamente la referencia a la obligación de **registro documental para hospedaje no profesional** y distinguirla de las obligaciones de comunicación.
- [ ] Definir y aprobar el texto de **conservación**, hoy `null`. No se ha supuesto ningún plazo.
- [ ] Revisar con asesoramiento jurídico la finalidad, la base jurídica, los destinatarios y los derechos.
- [ ] Actualizar la versión de la plantilla con cada cambio de texto y confirmar que el aviso completo se muestra antes de pedir datos.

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

### Probar con el gestor actualizado

Sigue la [guía de pruebas](./_desarrollo/pruebas/README.md) para comprobar en local una invitación v2 de ensayo, su JWK y el depósito simulado. La entrega del enlace real y las operaciones del gestor quedan fuera de esta web. Las comprobaciones con un depósito de ensayo real requieren autorización y permanecen pendientes.

---

## Pruebas

Con Node 22 o superior, Python 3 con `cryptography`, Chromium de Playwright y `pdftotext` de Poppler disponibles, ejecuta desde la raíz

```bash
cd _desarrollo
npm ci
npx playwright install chromium
npm run test:unit
npm run test:e2e
npm run build
```

El [procedimiento detallado](./_desarrollo/pruebas/README.md) explica el vector de Python, la emisión efímera, el reloj fijo y el aislamiento de la red. Playwright prueba con respuestas locales de JWK y Nextcloud y mantiene la verificación Web Crypto del navegador. La construcción y sus pruebas comprueban que los recursos de ensayo quedan fuera de la publicación. Estas pruebas no acreditan CORS, permisos, compatibilidad del gestor operativo ni el funcionamiento en dispositivos físicos.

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
| `checkin/js/invitacion.js` | Lectura y verificación de invitaciones v1 y v2 |
| `checkin/js/reglas.js` | Normalización, edades y validación |
| `checkin/js/ficha.js` | JSON del contrato, identificador y hash |
| `checkin/js/pdf.js` | PDF con jsPDF |
| `checkin/js/firma.js` | Lienzo de firma propio |
| `checkin/js/envio.js` | Subida PUT y estados |
| `checkin/js/privacidad.js` | Plantilla pública y aviso por sesión |
| `checkin/js/selector-pais.js`, `paises.js` | Selector de país con buscador (ISO 3166-1 alfa-3) |
| `checkin/esquema/ficha-v1.schema.json` | JSON Schema del contrato |
| `checkin/vendor/` | jsPDF y tipografía DejaVu, con licencias |
| `checkin/claves/<entorno>/publica.jwk.json` | Clave pública del entorno proporcionada por el propietario |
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
