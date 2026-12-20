# Registro de viajeros (`/checkin/`)

Guía técnica de la página `https://eljardindelbotanico.es/checkin/`, que recoge la ficha de cada viajero con un formulario propio, genera un PDF y un JSON en el navegador y los deposita en la carpeta de subida (File Drop) de Nextcloud de cada reserva.

> **Configuración de producción.** La subida está habilitada en `checkin/js/config.js`. El estado del servidor se comprueba por separado. Usa datos ficticios para ensayar y trata cada invitación como una credencial.

La creación de invitaciones, la apertura y cierre de las carpetas, la revisión de fichas y la generación del XML para SES.HOSPEDAJES los hace el gestor del propietario, **fuera de esta web**.

---

## Contrato de intercambio

| Etapa | Formato y comprobación |
|---|---|
| Gestor → navegador | [Invitación v2](#formato-v2). La web verifica entorno, clave, vigencia y firma antes de abrir la ficha. |
| Navegador → Nextcloud | [PDF y JSON v1](#lo-que-se-entrega-por-cada-viajero) con el mismo identificador. El [esquema](checkin/esquema/ficha-v1.schema.json) define campos, tipos y límites. |
| Nextcloud → gestor | El gestor comprueba reserva, versión de invitación, fechas, identificador y huella del PDF. Una pareja incompleta o incoherente queda en revisión. |
| Gestor → XML | El gestor comprueba el grupo y valida el parte con los XSD locales antes de la carga manual en SES. |

El identificador de reserva se comparte entre los viajeros. Cada envío tiene su propio identificador. La confirmación del depósito solo acredita que se recibieron los archivos. La validación del grupo y la aceptación en SES son pasos posteriores.

Al cambiar el contrato, revisa el esquema, las reglas de ambos programas y la prueba cruzada del gestor. Mantén las versiones independientes y documenta cualquier incompatibilidad antes de publicar.

## Cómo funciona

1. El gestor entrega explícitamente al operador el enlace firmado de la reserva. El operador comparte el enlace completo con el grupo por un canal privado.
2. El navegador verifica la invitación con la clave pública local. Si el entorno admite la recogida, muestra las fechas y ofrece el aviso de protección de datos al pie de cada paso.
3. Cada persona completa su ficha en cuatro pasos: identidad, domicilio y contacto, revisión y firma.
4. Al enviar, el navegador genera un PDF A4 y un JSON con un identificador aleatorio (`submissionId`) y los sube a Nextcloud: primero `<submissionId>.pdf` y después `<submissionId>.json`.
5. Solo cuando el servidor confirma la creación de los dos archivos (`201 Created`) aparece «Hemos recibido la ficha de una persona» y el botón «Registrar a otra persona», que deja la ficha en blanco.

Varias personas pueden usar el mismo enlace a la vez en distintos móviles. La web no cuenta huéspedes, no comparte nada entre pestañas y no cierra el enlace tras un envío.

Los enlaces antiguos de Nextcloud Forms (`/checkin/#Identificador`) **ya no funcionan**: se tratan como cualquier enlace no válido. La web no toca los formularios ni las respuestas que haya en Nextcloud Forms.

---

## Invitaciones firmadas

**El enlace es legible y permite depositar archivos.** La firma protege la integridad. Cualquiera que reciba una copia puede decodificar el contenido, leer la identidad del responsable y usar el token mientras el depósito lo acepte. El fragmento no viaja al servidor estático. La URL válida se puede copiar y puede quedar en el historial del navegador. Compártela solo con los viajeros de la reserva. Al recargar se vuelve a verificar y se abre una ficha vacía. Evita acortadores, servicios de análisis, trazas, capturas, informes de error y registros de URL. El servidor de depósito y su proxy deben ocultar el token de la ruta en sus registros.

### Versiones independientes

| Valor | Qué identifica |
|---|---|
| Prefijo de URL y entero `v` | Protocolo de la invitación, 2 para las nuevas y 1 para las antiguas |
| `invitationVersion` | Contador de emisiones de esa reserva, entero seguro de 1 a 9007199254740991 |
| `schemaVersion` | Contrato de la ficha JSON, sigue en 1 |
| Versión del registro local | Formato privado del gestor externo, independiente de la web y sin cambios |
| `privacyVersion` | Versión del texto mostrado, de 1 a 64 puntos de código, idéntica en PDF y JSON |

### Formato v2

- La ruta es `/checkin/#v2.S.F`. El máximo de **2048 caracteres** abarca el prefijo, los dos puntos separadores y ambos segmentos, sin contar `#`. Solo se analiza el fragmento.
- `S` codifica JSON compacto en UTF-8 sin BOM, con claves ordenadas en ambos niveles y Unicode literal salvo los escapes obligatorios de JSON. El gestor Python debe usar `json.dumps(datos, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")`. Ambos segmentos usan base64url canónico sin relleno.
- `F` es ES256 (ECDSA P-256 con SHA-256), 64 bytes `r || s` sobre los bytes exactos de `v2.S`. Se verifica el segmento recibido. La comprobación de forma canónica detecta también claves repetidas y escapes innecesarios.
- La raíz admite exclusivamente `v` (entero 2), `kid` (24 hexadecimales minúsculos), `env` (`pruebas` o `produccion`), `reservationId` (32 hexadecimales minúsculos), `invitationVersion`, `entrada` y `salida` (fechas civiles reales en orden creciente), `expiresAt` (instante ISO con desplazamiento o Z), `uploadToken` (8–128 caracteres de `[A-Za-z0-9_-]`) y `privacidad`. Todos son obligatorios.
- El origen exacto fija la JWK local y el servidor. El `kid` debe coincidir con la clave y el entorno firmado con el configurado. No se presentan datos antes de validar la firma, los campos, el entorno y la vigencia. Se controla la caducidad también durante la sesión y antes de cada archivo. Retirar el permiso en Nextcloud sigue siendo necesario para invalidar el depósito.

El objeto `privacidad` contiene exactamente cinco cadenas. No admite DNI, NIF, domicilio, datos de huéspedes, objetos anidados ni otros campos.

| Campo | Puntos de código Unicode | Contenido |
|---|---:|---|
| `responsable` | 1–160 | Nombre del responsable |
| `contacto` | 3–254 | Correo de atención con una sola @, parte local y dominio no vacíos, punto interior en el dominio y sin espacios |
| `alojamiento` | 1–120 | Nombre del alojamiento |
| `registro_turistico` | 1–48 | Registro turístico |
| `regimen` | fijo | `no_profesional` |

El gestor debe rechazar los caracteres prohibidos, normalizar a NFC y recortar los extremos antes de firmar. Ambos extremos exigen la forma normalizada y recortada. Se rechazan controles C0/C1, saltos y separadores de línea o párrafo, controles bidireccionales, sustitutos aislados y los signos `<` y `>`. Hay que comprobar además la longitud final codificada, incluso con campos individuales válidos.

### Compatibilidad v1

Se conserva `v1.S.F` firmado sobre `v1.S` con las nueve claves originales, `v` igual a 1 y sin `privacidad`. La representación JSON heredada sigue siendo válida. El prefijo debe coincidir con el entero interior. Un fallo de v2 termina la verificación. Nunca se reintenta como v1 ni se completa una invitación antigua con una identidad actual. En producción, v1 requiere pedir una invitación nueva. Los ensayos de v1 se mantienen en el entorno de pruebas.

## Entornos y clave pública

El entorno lo decide el **origen exacto** de la página, en `checkin/js/config.js`:

| Origen | Entorno | Subida real | Demostración |
|---|---|---|---|
| `https://eljardindelbotanico.es` | `produccion` | sí (`subidaReal: true`) | no |
| `http://localhost:8000`, `http://127.0.0.1:8000` | `pruebas` | sí (en las pruebas automáticas se simula) | sí |
| Otro origen estable de pruebas | requiere alta explícita en configuración y CORS | según configuración | según configuración |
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
- La JWK pública de producción ya está en la rama del formulario. No la sustituyas para ensayar. Los vectores públicos de ensayo y las claves efímeras pertenecen exclusivamente a las pruebas.

## Comprobar la subida en producción

Antes de distribuir nuevas invitaciones tras un cambio de servidor, dominio o claves, comprueba los siguientes puntos.

1. Contrasta la clave pública del entorno con la generada por el gestor.
2. Revisa la identidad de la estancia, la versión y los textos del aviso.
3. Comprueba CORS y permisos con un depósito de ensayo y datos ficticios.
4. Confirma la recepción de ambos archivos y su validación por el gestor.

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

## Municipio de residencia

El selector depende del país de residencia habitual, con independencia de la nacionalidad. Para España se introducen primero las cinco cifras del código postal. Las dos primeras permiten filtrar por provincia. No se verifica la correspondencia exacta entre el código postal completo y el municipio. El buscador acepta mayúsculas, nombres sin tildes y denominaciones alternativas. Se debe elegir un municipio, aunque la dirección corresponda a una pedanía.

El navegador usa la [relación del INE a 1 de enero de 2026](https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177031&idp=1254734710990), adaptada a pares de código y nombre en `checkin/js/catalogo-ine.js` ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). No consulta servicios externos. Al actualizar, mantener los mismos códigos y nombres que en el TSV del gestor y comprobar la resolución de cada denominación.

La ficha v1 conserva sus campos. Para nombres múltiples se envía la primera denominación, con el artículo delante, en `viajero.municipio`. El gestor resuelve el código INE con ese nombre y la provincia. Para domicilios fuera de España, la localidad se escribe libremente y se conservan los códigos postales internacionales y la opción sin código postal.

## Lo que se entrega por cada viajero

Dos archivos con el mismo identificador aleatorio (16 bytes de `crypto.getRandomValues`, 32 hex). Nunca llevan nombres, DNI ni referencias de cliente en el nombre.

- **`<submissionId>.pdf`**: A4, 1–8 páginas, ≤ 5 MiB, sin cifrar, sin acciones, JavaScript ni adjuntos. Incluye alojamiento, identificación del parte en cada página, fechas, datos revisados, firma (desde 14 años) o constancia del adulto que aporta los datos (menores de 14), y fecha y hora del dispositivo con zona horaria. Tipografía DejaVu Sans (alfabeto latino extendido: tildes, ñ, ç, ł, ø, ’…).
- **`<submissionId>.json`**: ≤ 32 KiB, contrato cerrado validado con el esquema [`checkin/esquema/ficha-v1.schema.json`](checkin/esquema/ficha-v1.schema.json). Lleva `pdf.sha256` (SHA-256 de los bytes exactos del PDF). No incluye la imagen de la firma.

Ambos se derivan de una misma copia congelada de los datos. En los reintentos se envían los mismos bytes con el mismo identificador.

- `signatureStatus`: `signed` desde los 14 años; `adult_reported` antes.
- `issues` vale `[]` o `["SIN_CP"]`. Solo una dirección extranjera admite código postal vacío. La ficha queda en revisión hasta que se verifique un dato real. La corrección local conserva los originales. Si no existe código, consulta el procedimiento con SES.
- Una ficha sin uno de los dos archivos queda incompleta. Si cambian los archivos, el gestor vuelve a evaluar la ficha.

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

Edad a la entrada de 0 a 125 años. El contacto del viajero admite hasta 250 caracteres. El contacto del responsable en la invitación tiene su propio límite. Estas reglas describen el programa. Las cuestiones normativas pendientes requieren revisión independiente.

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

- Sin analítica, CDN, tipografías externas, cookies, `localStorage`, `sessionStorage` ni IndexedDB. Sin registros en consola. Tras recibir la ficha se borran los datos del viajero y sus archivos. La invitación permanece en la barra de direcciones para registrar a otra persona. Al cambiar de enlace, fallar la verificación, caducar o salir se vacían la sesión y los nodos visibles y ocultos. Las respuestas antiguas se descartan.
- `noindex,nofollow,noarchive`, `no-referrer` y una CSP sin scripts ni estilos en línea: `connect-src` solo permite el propio sitio y `https://secloud.duckdns.org`; `frame-src 'none'`.
- La página no funciona dentro de marcos de otros sitios (comprobación en `app.js`). En GitHub Pages no se pueden enviar cabeceras propias; en Netlify se envían `X-Frame-Options: DENY` y `frame-ancestors 'none'` solo para `/checkin/`.
- Ninguna respuesta del viajero llega al alojamiento estático: solo viaja por `PUT` a Nextcloud.

### Aviso de privacidad (`checkin/js/privacidad.js`)

La identidad validada se copia a un aviso inmutable de la sesión. El desplegable «Protección de datos» se encuentra debajo de la navegación en los cuatro pasos. Se abre con teclado o ratón y empieza cerrado en cada ficha. Dentro están la identidad, el contacto, el alojamiento, el registro turístico y el texto íntegro del aviso. Los valores se insertan como texto, sin crear enlaces ni interpretar HTML.

La ficha y el PDF reciben únicamente los campos de reserva necesarios y la versión de texto del aviso. La identidad firmada queda fuera de los documentos, del XML y de las peticiones de subida. El token solo se usa en la ruta WebDAV. La plantilla compartida `AVISO` no contiene la identidad.

**Revisión del aviso.** La plantilla incluye un texto de conservación. Su presencia no acredita que el contenido haya sido revisado jurídicamente. Si falta un texto, la identidad o una versión válida, la web bloquea la recogida en producción.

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

## Pruebas

Desde la raíz, con Node 22 o posterior y `pdftotext` de Poppler disponible, ejecuta la suite local.

```bash
cd _desarrollo
npm ci
npx playwright install chromium
npm run test:unit
npm run test:e2e
npm run build
```

La [guía de pruebas](./_desarrollo/pruebas/README.md) explica el vector Python de reloj fijo, la red simulada en Playwright y el procedimiento independiente para ensayar con una invitación nueva del gestor actualizado y su JWK de ensayo. La construcción local prepara `_publicacion/` y comprueba las rutas. Estos pasos no despliegan el sitio ni demuestran que un servidor real acepte las fichas.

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
| `checkin/js/privacidad.js` | Aviso de privacidad configurable |
| `checkin/js/selector-pais.js`, `paises.js` | Selector de país con buscador (ISO 3166-1 alfa-3) |
| `checkin/esquema/ficha-v1.schema.json` | JSON Schema del contrato |
| `checkin/vendor/` | jsPDF y tipografía DejaVu, con licencias |
| `checkin/claves/<entorno>/publica.jwk.json` | JWK pública local por entorno, con la de producción ya presente |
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

## Comprobar la compatibilidad

En `_desarrollo`, ejecuta `npm ci` y `npm run test:unit` con Node 24. La prueba de contrato verifica una invitación v2 de ensayo y construye una ficha v1. El número de reemisión es independiente de las versiones del protocolo y del esquema.

El módulo estático `checkin/js/catalogo-ine.js` se genera desde el TSV del gestor. No edites municipios a mano en esta copia. Para renovar la edición INE, regenera el módulo desde el gestor y revisa la fecha, los códigos y el recuento en ambos proyectos. La edición de 2026 contiene 8.132 municipios. El formulario funciona sin acceder al gestor.

## Registro en español e inglés

El formulario usa el inglés cuando el idioma principal del navegador es inglés. En los demás casos usa español. El selector ES/EN vuelve a mostrar los textos sin recargar la página ni modificar el fragmento de la invitación. La elección no se guarda en el dispositivo.

Para probarlo en local abre `/checkin/?lang=en#demo` o `/checkin/?lang=es#demo`. El PDF sigue en español. Los códigos de país, documento, parentesco y firma del JSON se mantienen. El gestor puede preparar invitaciones y recordatorios con `--idioma en`.

Al cambiar una etiqueta, un mensaje de validación o el aviso de privacidad, actualiza su entrada en `checkin/js/ingles.js`. Si falta una traducción se muestra el original español. Revisa las dos versiones del aviso antes de cambiar su versión. Los nombres de países en ambos idiomas se regeneran con el comando habitual `npm run vendor` desde `_desarrollo`.
