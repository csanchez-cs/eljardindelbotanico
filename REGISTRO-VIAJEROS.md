# Registro de viajeros con Nextcloud Forms

Guía para usar la página `https://eljardindelbotanico.es/checkin/` con los formularios de Nextcloud Forms del alojamiento. Todos los identificadores, usuarios y nombres de esta guía son **ficticios**.

> Esta guía es pública (todo lo que hay en el repositorio se publica en la web). No escribas aquí enlaces reales, usuarios, contraseñas ni datos de huéspedes.

---

## Cómo funciona

El titular de cada reserva recibe un enlace de nuestro dominio y lo comparte con sus acompañantes. Cada persona completa su propia ficha desde el móvil, sin cuenta de Nextcloud y sin instalar nada. Nadie ve las respuestas de los demás: solo la cuenta del alojamiento en Nextcloud.

Para cada reserva hay una **copia** del formulario en Nextcloud, con su propio enlace público. La web es la misma para todas las reservas: crear una reserva nueva **no** requiere tocar el código ni publicar nada en GitHub.

| Uso | Ejemplo ficticio |
|---|---|
| Enlace público de la copia (lo genera Forms) | `https://secloud.duckdns.org/apps/forms/s/DemoGrupoA7x9Pq2` |
| Lo que carga la página dentro (incrustación) | `https://secloud.duckdns.org/apps/forms/embed/DemoGrupoA7x9Pq2` |
| **Enlace que se envía al grupo** | `https://eljardindelbotanico.es/checkin/#DemoGrupoA7x9Pq2` |

La parte que va detrás de `#` es el **identificador público** de la copia: el último segmento del enlace público de Forms.

### Lo que hace la página

- Lee solo lo que va detrás de `#`. Acepta únicamente letras y números (de 16 a 64 caracteres), que es el formato de los enlaces aleatorios de Forms. Cualquier otra cosa (direcciones completas, barras, puntos, `%`, espacios, `?`…) se rechaza sin contactar con Nextcloud y se muestra: «Abre el enlace completo que te enviamos con la reserva. Si no lo encuentras, contacta con nosotros».
- Con un identificador válido carga un único formulario de `https://secloud.duckdns.org/apps/forms/embed/…`, ajusta su altura con los mensajes que envía Forms y, cuando Forms avisa de que se ha guardado una respuesta, muestra «Hemos recibido la ficha de una persona» y el botón «Registrar a otra persona» (que carga el formulario vacío otra vez).
- Si en 12 segundos el formulario no da señales, ofrece ayuda y un botón «Volver a cargar el formulario», avisando de que se perdería lo escrito. Nunca recarga sola.
- No usa cookies, almacenamiento del navegador, analítica, tipografías ni scripts de terceros. Lleva `noindex` para que los buscadores no la indexen y no envía la dirección de procedencia (`no-referrer`).

### Lo que la página **no** hace (límites importantes)

- **El enlace no es una contraseña.** Cualquiera que lo reciba puede enviar una ficha mientras la copia esté abierta. La web no puede saber quién creó el enlace ni a qué reserva corresponde. Por eso cada reserva tiene su copia, y hay que cerrarla y revocar el enlace al terminar.
- Lo que va tras `#` no se envía a GitHub Pages, pero sí queda visible en el navegador y viaja a Nextcloud dentro de la ruta del formulario. La página no muestra el enlace de Nextcloud, pero su dominio (DuckDNS) sigue viéndose en las herramientas del navegador.
- La página no puede saber si una copia está cerrada o caducada: lo indica el propio Nextcloud dentro del formulario.
- No envía nada a SES.HOSPEDAJES ni guarda datos: todo queda en Nextcloud.

### Archivos

| Archivo | Qué contiene |
|---|---|
| `checkin/index.html` | Página, textos, contacto de ayuda y política de seguridad (CSP) |
| `checkin/checkin.css` | Estilos (misma paleta que la portada; Georgia y fuentes del sistema) |
| `checkin/checkin.js` | Lógica y el bloque `AJUSTES` (servidor, rutas, formato, alturas) |

La página no está enlazada desde la portada, el menú, el sitemap ni las redes: se accede solo por invitación. `robots.txt` no se ha cambiado a propósito: si bloqueara `/checkin/`, los buscadores no podrían leer la etiqueta `noindex` y podrían listar la dirección igualmente.

---

## Configuración (solo si cambia el servidor)

Todo está en un único bloque al principio de `checkin/checkin.js`:

```js
var AJUSTES = Object.freeze({
  ORIGEN_NEXTCLOUD: "https://secloud.duckdns.org",
  PREFIJO_RUTA: "",
  RUTA_INCRUSTAR: "/apps/forms/embed/",
  ...
});
```

- **`ORIGEN_NEXTCLOUD`**: `https://` + dominio, sin barra final. Compáralo con el enlace público que genera Forms. Si Forms muestra otro dominio (por ejemplo `https://otro-nombre.duckdns.org/apps/forms/s/…`), cámbialo aquí **y también** en la línea `Content-Security-Policy` de `checkin/index.html` (`frame-src https://otro-nombre.duckdns.org`). Si solo cambias uno de los dos, el formulario no se cargará. No uses comodines (`*.duckdns.org`).
- **`PREFIJO_RUTA`**: déjalo en `""` si los enlaces de Forms son `…/apps/forms/s/…`. Pon `"/index.php"` si son `…/index.php/apps/forms/s/…`.
- **Contacto de ayuda**: el teléfono y el WhatsApp están escritos en `checkin/index.html` (bloque «¿Necesitas ayuda?»). Son los mismos que `CONFIG.telefono` y `CONFIG.whatsapp` de la portada: si cambian allí, cámbialos aquí también. El mensaje de WhatsApp es fijo («Hola, necesito ayuda con el registro de viajeros») y nunca incluye el enlace ni datos del huésped.

### Desplazamiento dentro del formulario

La página está pensada para que solo se desplace la página y nunca el formulario por dentro. Para eso hace el iframe tan alto como el formulario, usando la altura que comunica Forms (mensaje `resize-iframe`) más un margen de seguridad (`MARGEN_ALTURA`, 80 px). Forms mide solo hasta el final del formulario y no cuenta los márgenes inferiores de su propia página, así que sin ese margen el formulario se quedaría unos píxeles corto y se desplazaría por dentro, tapando el título. En cuanto llega ese mensaje, la página también quita la barra de desplazamiento propia del iframe (`scrolling="no"`), de modo que la rueda del ratón y el dedo mueven solo la página. Si el mensaje no llega nunca, el iframe conserva su desplazamiento para que el formulario siga siendo utilizable.

- Si con el servidor real todavía se desplaza por dentro, sube `MARGEN_ALTURA` en `checkin/checkin.js` (por ejemplo, a 120).
- Si el formulario se desplaza mucho por dentro y la altura no cambia nunca (se queda en unos 1100 px), la versión instalada de Forms no está enviando el mensaje de altura. Esto no se puede corregir desde la web, porque el formulario es de otro dominio. En ese caso habría que actualizar Forms.
- Opción del lado del servidor (no la hace la web): con la app *Custom CSS* de Nextcloud se puede quitar el desplazamiento interior de los formularios incrustados, tal como indica la documentación de Forms (clase `app-forms-embedded`).

---

## Preparación (una sola vez)

### 1. Cuenta del alojamiento en Nextcloud

1. Crea una cuenta **ordinaria** y exclusiva del alojamiento, **sin** permisos de administrador. El nombre es libre (aquí, `USUARIO_NUEVO`).
2. Entra con ella y comprueba que puede usar Forms y crear enlaces públicos de formularios.
3. La web nunca inicia sesión con esta cuenta ni guarda sus credenciales.

### 2. Plantilla privada

La plantilla se crea con el script `crear_formulario.py` (16 preguntas, admite varias fichas), que está en tu ordenador y **no** forma parte de la web. Desde un terminal de Linux, dentro de la carpeta donde guardaste el archivo:

```bash
python3 crear_formulario.py --normal --comprobar --url https://secloud.duckdns.org --usuario USUARIO_NUEVO
python3 crear_formulario.py --normal --url https://secloud.duckdns.org --usuario USUARIO_NUEVO
```

- Sustituye `USUARIO_NUEVO` por el usuario real. Cuando lo pida, escribe una **contraseña de aplicación** generada desde esa cuenta (Ajustes personales → Seguridad → Dispositivos y sesiones), no la contraseña principal.
- El primer comando solo comprueba que puede leer; el segundo crea la plantilla.
- No ejecutes estos comandos en GitHub Actions ni subas el script al repositorio.
- No reutilices la plantilla de otro usuario ni copies respuestas anteriores.

La plantilla debe quedar **privada y cerrada** (sin enlace público y sin aceptar respuestas): solo sirve para duplicarla.

### 3. Aviso de privacidad (antes de recoger datos reales)

La web no tiene todavía una política de privacidad publicada, y la página de registro no inventa una. El aviso debe estar en la **descripción del formulario** en Forms, para que se vea antes de enviar tanto dentro de la web como al abrir el formulario directamente. Antes de usar el formulario con huéspedes reales, sustituye en la plantilla todos los campos pendientes por los datos reales:

- Responsable del tratamiento (titular del alojamiento) y forma de contacto.
- Finalidad: registro documental de viajeros según el Real Decreto 933/2021 y su comunicación a las autoridades competentes.
- Base jurídica y destinatarios de los datos.
- Plazo de conservación que fije el titular conforme a la norma aplicable.
- Derechos de las personas y cómo ejercerlos, incluida la posibilidad de reclamar ante la AEPD.

Revisa que no quede ningún marcador sin rellenar (por ejemplo `[PENDIENTE]` o similares) antes de duplicar la plantilla. Si en el futuro se publica una política de privacidad en la web, se puede enlazar también desde `checkin/index.html`.

---

## Para cada reserva

1. **Duplica la plantilla** (menú del formulario → *Copiar* / *Duplicar*). La copia sale sin respuestas. Ponle un título con una referencia interna que no identifique a nadie, por ejemplo `Registro R-2027-014`, nunca el nombre del huésped.
2. **Configura la copia**: ábrela para aceptar respuestas, activa que se puedan enviar **varias respuestas** desde el mismo dispositivo (cada persona del grupo es una ficha) y pon una **fecha de caducidad** poco después de la salida.
3. **Crea el enlace público** en el panel *Compartir* de la copia (*Compartir enlace* / *Share link*). Forms genera un identificador aleatorio: no lo cambies por uno personalizado o fácil de adivinar.
4. **Habilita la incrustación** de ese enlace en el mismo panel (opción *Convertir en enlace incrustable* / *Convert to embeddable link*, o *Copiar código de inserción*). El enlace público solo debe permitir **rellenar e incrustar**: nada de ver resultados, editar el formulario ni compartirlo con otros usuarios o grupos.
5. **Saca el identificador.** El código de inserción de Forms se parece a esto (ejemplo ficticio):

   ```html
   <iframe src="https://secloud.duckdns.org/apps/forms/embed/DemoGrupoA7x9Pq2" width="750" height="900"></iframe>
   ```

   Copia solo el **último segmento** de la ruta, respetando mayúsculas y minúsculas: `DemoGrupoA7x9Pq2`. No uses el número interno del formulario ni el enlace de edición (`…/apps/forms/<código>/edit`).
6. **Forma el enlace para el grupo**:

   ```
   https://eljardindelbotanico.es/checkin/#DemoGrupoA7x9Pq2
   ```

7. **Pruébalo** en una ventana privada sin iniciar sesión en Nextcloud: debe verse el formulario dentro de la web y el aviso de privacidad. Si haces un envío de prueba con datos ficticios, bórralo después desde los resultados.
8. **Envía al titular solo el enlace de la web**, nunca el de Nextcloud. Plantilla de mensaje para Airbnb o Booking:

   > Hola, [nombre]: para cumplir con el registro de viajeros que exige la normativa (Real Decreto 933/2021), necesitamos una ficha por cada persona que se alojará, incluidos menores y bebés. Puedes completarla desde el móvil en este enlace y compartirlo solo con quienes viajan contigo:
   > https://eljardindelbotanico.es/checkin/#DemoGrupoA7x9Pq2
   > No hace falta enviar fotos del documento ni datos bancarios. Si tienes cualquier duda, escríbenos. ¡Gracias!

   Algunas plataformas cortan o modifican los enlaces. Si un huésped dice que ve «Abre el enlace completo…», reenvíale el enlace completo, incluida la parte tras `#`.

### Después de la estancia

1. Consulta las respuestas desde la cuenta del alojamiento (*Resultados* de la copia).
2. **Cierra** la copia para que no acepte más respuestas y **elimina el enlace público** en *Compartir*. Cerrar el formulario **no borra** las respuestas.
3. Aplica a las respuestas la política de conservación definida por el titular y bórralas cuando corresponda.

---

## Pruebas

### Automáticas (simuladas)

Se probó con un servidor local (`python3 -m http.server 8000`) y Playwright, **simulando** Nextcloud: todas las peticiones a `https://secloud.duckdns.org` se interceptaron y se respondieron con una página falsa; ninguna salió a la red real. Se comprobó:

- Sin fragmento, fragmento vacío, URL externa, caracteres codificados, ruta manipulada, barras, puntos, espacios, HTML, parámetros, segundo `#`, demasiado corto y demasiado largo: sin iframe y **cero** peticiones a Nextcloud.
- Identificador válido ficticio: un solo iframe, origen y ruta exactos, sin cabecera `Referer`, sin cookies, almacenamiento ni mensajes de consola.
- Cambio de reserva, atrás/adelante, recarga, `/checkin` sin barra final, «Registrar a otra persona» (formulario vacío) y temporizadores cancelados.
- Mensajes desde otro origen, otra ventana y otro iframe del mismo servidor, mensajes malformados, alturas desmesuradas o no válidas, éxito duplicado y ausencia de eventos: ninguno confirma un envío falso.
- 360, 390, 768 y 1440 px y zoom: sin desplazamiento horizontal, botones táctiles de al menos 44 px, foco visible y orden de tabulación lógico. Sin JavaScript se muestra el aviso y el contacto.
- La portada sigue cargando sin errores y no enlaza al registro.

El script de pruebas no está en el repositorio (se publicaría en la web).

### Manuales pendientes (con el servidor real)

Hazlas con una copia de prueba, un enlace incrustable real y **datos ficticios**:

- [ ] El formulario se ve dentro de `/checkin/` y la altura se ajusta (Android/Chrome, Firefox, Safari en iPhone y Mac).
- [ ] Con el ratón sobre el formulario, la rueda desplaza la página y no el formulario; el título del formulario no queda tapado (si no, ver «Desplazamiento dentro del formulario»).
- [ ] Se puede **enviar** desde el formulario incrustado en cada navegador. Safari bloquea las cookies de terceros: si el envío falla dentro de la web, la página no ofrece otra vía y habrá que enviar al huésped el enlace público de Forms (`…/apps/forms/s/…`) como alternativa.
- [ ] Tras enviar aparece «Hemos recibido la ficha de una persona» (si la versión instalada no avisa a la web, se ve al menos la confirmación del propio Forms).
- [ ] «Registrar a otra persona» y un segundo envío desde el mismo móvil funcionan.
- [ ] El aviso de privacidad se ve completo antes de enviar, dentro de la web y al abrir directamente el enlace público de Forms.
- [ ] Desde otra sesión sin la cuenta del alojamiento no se pueden ver los resultados.
- [ ] Con la copia **cerrada** y con el enlace **revocado**, la página muestra el mensaje de Nextcloud y la ayuda.
- [ ] El identificador que genera la versión instalada cumple el formato (solo letras y números, 16–64 caracteres).

---

## Desactivar o revertir

- **Desactivar sin tocar la web**: cierra las copias y revoca sus enlaces en Nextcloud; la página mostrará el mensaje de Nextcloud.
- **Quitar la página**: borra la carpeta `checkin/` y este archivo, y deshaz el cambio en `README.md` (o revierte el commit con `git revert`). No hay que tocar `index.html`, `sitemap.xml`, `robots.txt` ni `CNAME`.
