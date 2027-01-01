# Pruebas del formulario HTML de viajeros

Trabaja con datos ficticios. El enlace contiene información legible y una credencial de depósito. Evita trazas, capturas, vídeos, historiales de terminal, registros de rutas WebDAV y servicios externos de decodificación. No pegues invitaciones en incidencias ni en la revisión de código.

## Suite automática

Usa Node 22 o posterior, Python 3 para los servidores locales y `pdftotext` de Poppler en el PATH para comprobar el texto del PDF. Desde la raíz del repositorio ejecuta lo siguiente.

```bash
cd _desarrollo
npm ci
npx playwright install chromium
npm run test:unit
npm run test:e2e
npm run build
```

Para otro motor instala su navegador con Playwright y elige, por ejemplo, `NAVEGADORES=firefox npm run test:e2e`. La prueba de firma de Firefox emula la pantalla táctil y la densidad sin `isMobile`. Para ejecutar solo las pruebas de navegador del nuevo protocolo usa `npm run test:e2e -- invitacion-v2.spec.mjs`.

Playwright utiliza el origen de pruebas `http://localhost:8000`, una vista previa sin configurar en el puerto 8001 y la construcción local en el 8002. Deja esos puertos libres. La JWK se sirve por interceptación local y Web Crypto ejecuta el verificador de la web. Nextcloud se simula en memoria y se bloquean los demás destinos externos. Las pruebas de producción interceptan también la página y, para aislar cada bloqueo, la configuración o los textos en memoria. Ninguna modifica los archivos de claves ni la configuración publicada.

| Comprobación | Resultado esperado |
|---|---|
| Vector del gestor Python en `recursos/invitacion-v2.json` | Con reloj `2027-01-07T12:00:00Z` y entorno `pruebas`, la firma es válida y los campos coinciden con `datos`. Se quita solo el primer `#` antes de llamar al analizador. Cambiar el correo manteniendo F invalida la firma. |
| Firmas de ensayo generadas en memoria | Se rechazan prefijos contradictorios, tipos y campos incorrectos, duplicados, Unicode no permitido, JSON no canónico y tamaños fuera de límite. Cada firma se verifica independientemente. |
| Navegador | El aviso está plegado al pie de cada paso. Se prueban teclado, 320 px, inyección de HTML, reservas sucesivas, respuestas tardías, caducidad, bloqueo de producción, rechazo de invitaciones v1 y demo. |
| Pareja depositada en memoria | Solo se envía tras la acción del usuario. La versión visible coincide con el texto extraído del PDF y con `privacyVersion` del JSON. El esquema v1 y el SHA-256 se verifican. La identidad del aviso queda fuera de ambos documentos. |
| Publicación | La vista previa devuelve 404 para el vector, la guía y la clave de pruebas. Se inspecciona el contenido de todos los archivos de `_publicacion/` para detectar copias del material de ensayo. |

La prueba del vector verifica la interoperabilidad con una firma ya generada. El vector no incluye una clave privada y su token es ficticio. El recorrido en Playwright verifica el formulario y los archivos con red simulada. La creación de una invitación nueva en el gestor, CORS, los permisos del depósito y la importación real requieren un ensayo independiente.

## Ensayo independiente con el gestor actualizado

1. Prepara una copia local aislada. Para evitar servir el repositorio completo puedes construir primero con `npm run build` y trabajar en `_publicacion/`. No despliegues esa copia. Usa únicamente textos simulados, incluida la conservación, y una versión de aviso de ensayo de 1–64 caracteres en la copia temporal de `checkin/js/privacidad.js`. Conserva los bloqueos en el código fuente.
2. En el gestor actualizado selecciona `pruebas` y una reserva ficticia vigente. Configura únicamente un responsable ficticio, un correo reservado para ensayos, el alojamiento y el registro turístico ficticios y `regimen` igual a `no_profesional`. Usa un depósito de ensayo autorizado, separado de los operativos. Comprueba con el operador que la base de Nextcloud configurada corresponde al servicio de ensayo antes de enviar.
3. Genera una invitación **nueva** con el gestor. El operador recibe el enlace completo por el mecanismo explícito del gestor. Comprueba que se emitió v2 y que el contador pertenece a esa reserva. Mantén la clave privada en el gestor. Copia solo la JWK pública de ese entorno, con su `kid` y uso de verificación, a `_publicacion/checkin/claves/pruebas/publica.jwk.json`. No sustituyas la JWK de producción ni uses la del vector.
4. Desde la raíz sirve la copia con `python3 -m http.server 8000 --bind 127.0.0.1 --directory _publicacion`. En una ventana privada sin sesión de Nextcloud abre el enlace sobre `http://localhost:8000/checkin/` conservando íntegro su fragmento. El origen debe estar permitido en CORS para un envío real de ensayo.
5. Comprueba que la URL conserva el fragmento y que el aviso comienza cerrado. Ábrelo con el teclado y verifica los datos del responsable y la versión. Copia el enlace en otra pestaña y recarga la primera. Ambas deben mostrar la misma reserva con los campos vacíos y el aviso cerrado. Comprueba que el depósito sigue vacío.
6. Solo con autorización para ese depósito de ensayo, completa y envía una ficha ficticia. Comprueba la recepción del PDF y después del JSON con el mismo identificador, la coincidencia del hash y de la versión de texto, la ausencia de la identidad del aviso y la importación de la pareja en el gestor. Contrasta los permisos y el preflight con [la guía técnica](../../REGISTRO-VIAJEROS.md).
7. Retira el enlace de ensayo, elimina los archivos sintéticos conforme al procedimiento del ensayo, detén el servidor y reconstruye con `npm run build` para regenerar una copia limpia. Comprueba que Git no incluye la JWK de ensayo, invitaciones generadas, documentos ni cambios en producción.

## Comprobaciones de traducción y de las fichas

`npx playwright test --config pruebas/playwright.config.mjs traducciones registro-ingles` ejecuta las comprobaciones específicas.

- `traducciones.spec.mjs` compara el HTML de ambas páginas y sus atributos accesibles con los diccionarios. En el registro incluye el aviso, los parentescos, las llamadas literales a `t` y los mensajes de validación entre comillas dobles que terminan en punto. Señala claves vacías o sin referencia literal. Revisa manualmente los textos compuestos en tiempo de ejecución y la calidad de las traducciones.
- `registro-ingles.spec.mjs` extrae con `pdftotext` las filas de dos PDF ficticios, uno de adulto y otro de menor. Las contrasta con el JSON de cada envío simulado. Los PDF se mantienen en español. Esta comprobación se limita a las pruebas.
