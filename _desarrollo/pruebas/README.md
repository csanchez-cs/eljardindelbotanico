# Pruebas del registro de viajeros

Trabaja con huéspedes ficticios, textos de ensayo, una JWK pública de pruebas y red simulada. El enlace contiene información legible y un permiso de depósito. Evita pasarlo por argumentos del intérprete, consola, métricas, capturas, grabaciones, informes de errores o Git. No actives las trazas de Playwright. La única invitación v2 guardada aquí es el vector sintético con token inoperante de [recursos/invitacion-v2.json](recursos/invitacion-v2.json).

## Preparación

Usa Node 22 o superior, npm, Python 3 con `cryptography` y Poppler (`pdftotext` en la ruta de ejecutables). Si creas un entorno virtual Python, hazlo fuera del árbol publicado y actívalo antes de ejecutar npm. La prueba de regresión de la portada necesita una referencia local `main` u `origin/main` solo para comparar archivos.

Desde la raíz del repositorio ejecuta

```bash
cd _desarrollo
npm ci
npx playwright install chromium firefox
npm run test:unit
npm run test:e2e
NAVEGADORES=chromium,firefox npm run test:e2e
npm run build
```

El comando sin `NAVEGADORES` usa Chromium. Para repetir solo las pruebas v2 del navegador ejecuta `npm run test:e2e -- invitacion-v2.spec.mjs`. Los servidores locales sirven la copia de trabajo en los puertos 8000 (pruebas) y 8001 (origen sin configurar), y el resultado de la construcción en 8002. Deja esos puertos libres. El servidor de pruebas se limita a la interfaz local. La construcción reemplaza `_publicacion/` y no despliega nada.

## Qué se comprueba

1. **Vector de Python.** Con el reloj fijo en `2027-01-07T12:00:00Z` y el entorno `pruebas`, Node quita el primer `#`, verifica ES256 con Web Crypto y compara el resultado con `datos`. Cambiar solo el correo y conservar la firma falla. Las pruebas firman casos límite y estructuras inválidas con claves efímeras para distinguir errores de firma y de formato.
2. **Emisor sintético.** La prueba de Node invoca `emisor_v2.py` mediante tuberías en memoria. Usa exclusivamente la reserva ficticia, normaliza y recorta los campos, comprueba los límites y genera una clave de un solo uso. Web Crypto verifica el resultado. No hay que comparar firmas nuevas entre sí. El gestor del propietario se mantiene fuera de este repositorio.
3. **Navegador.** Playwright intercepta la JWK del origen exacto y los PUT a Nextcloud. El navegador ejecuta el verificador de la web. El recorrido completo usa una plantilla simulada y comprueba la identidad antes de escribir, teclado, pantalla estrecha, revisión, firma, ambos documentos, SHA-256 y esquema de ficha v1. `pdftotext` lee el PDF en memoria para contrastar la versión del aviso con el JSON y descartar datos del responsable.
4. **Aislamiento.** Se prueban las reservas sucesivas, un contacto alterado, HTML firmado, cambio de enlace durante la carga de la JWK, preparación del PDF y subida, y caducidad antes y durante el envío. El dominio de producción se simula sirviendo archivos locales. Las variaciones de configuración viven en las respuestas interceptadas. El archivo publicado mantiene `subidaReal: false`. También se conservan los ensayos v1 y la demo sin depósito.
5. **Publicación.** Las pruebas consultan los recursos públicos, esperan 404 para el vector, el emisor y la clave de pruebas, y buscan marcas del vector en todos los archivos de `_publicacion/`. Jekyll excluye `_desarrollo/`. No copies material de ensayo a `checkin/` ni a la portada.

## Comprobar una invitación del gestor actualizado

Esta comprobación requiere acceso al gestor externo. No reutilices la clave pública del vector con otra invitación.

1. En el gestor elige `pruebas` y una reserva ficticia vigente, con los cinco campos definidos en [el protocolo](../../REGISTRO-VIAJEROS.md#único-objeto-anidado-de-v2). Usa una identidad y un depósito de ensayo. Solicita que el gestor entregue de forma explícita el enlace v2 al operador y exporte por separado la JWK **pública** de ese entorno. Comprueba el `kid` por un canal de confianza. Mantén la privada en el gestor.
2. En un directorio temporal fuera de Git y de cualquier raíz web, construye una copia con `npm run build` desde `_desarrollo/` y copia allí solo el contenido de `_publicacion/`. En esa copia coloca la JWK pública en `checkin/claves/pruebas/publica.jwk.json`. Usa textos exclusivamente simulados en la plantilla local, una versión de ensayo y una conservación rotulada como simulada sin fijar plazos. Mantén intactos el origen y la configuración de producción.
3. Sirve esa copia con `python3 -m http.server 8000 --bind 127.0.0.1` desde el directorio temporal. Usa un perfil desechable, sin sincronización, con las conexiones externas bloqueadas. Abre en privado `http://localhost:8000/checkin/` con el fragmento original completo del gestor. Usa la fecha de validez de esa invitación. El reloj fijo de enero de 2027 corresponde al vector guardado.
4. Verifica las fechas, el aviso previo y en la revisión, y la desaparición del fragmento. Al recargar se debe solicitar el enlace otra vez. Prueba otra estancia ficticia en la misma pestaña y comprueba que no quedan datos de la anterior. **Detente antes de enviar en el navegador manual**. El origen local de pruebas permite PUT reales si tiene acceso a la red. Para comprobar los archivos sin red, usa el recorrido automatizado con Nextcloud simulado descrito arriba.
5. Cierra el perfil, retira la copia temporal y revoca el depósito de ensayo desde el gestor. No lleves la invitación, la JWK ni los documentos al repositorio.

La verificación del vector y el recorrido simulado no prueban una integración de extremo a extremo con el gestor y Nextcloud. La [lista de comprobaciones con servidor real](../../REGISTRO-VIAJEROS.md#pruebas-manuales-pendientes-con-el-servidor-real-datos-ficticios) queda para un ensayo autorizado independiente. Siguen pendientes la conservación y la revisión jurídica de la obligación de registro documental en hospedaje no profesional.
