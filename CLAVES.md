# Firmas desde varios dispositivos

Cada instalación genera su propio par con `--generar-claves`. Conserva firma.pem solo en el equipo. Comprueba los identificadores por un canal de confianza.

En `checkin/claves/<entorno>/publica.jwk.json` puedes conservar la JWK individual o publicar un conjunto JWKS. Para mantener los enlaces anteriores incluye también la clave pública actual.

```bash
jq -s '{keys: .}' publica-anterior.jwk.json publica-movil.jwk.json > conjunto.json
```

Revisa que no haya campos privados ni identificadores duplicados y sustituye el archivo del entorno por el conjunto. Prueba invitaciones de ambos equipos antes de distribuir enlaces. Para revocar un equipo retira su clave del conjunto y renueva las invitaciones afectadas. Revoca por separado los permisos de subida en Nextcloud.
