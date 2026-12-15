# Seguridad, privacidad y amenazas

Prototipo educativo; no se declara conformidad bancaria, certificación ni identidad legal. No procesar datos de terceros sin autorización ni realizar decisiones de elegibilidad. La vista institucional solo demuestra evidencia agregada. No pedir correo, nombre, cédula, documento, claves privadas ni seed phrase. Wallets son pseudónimas, no anónimas. Incluso hashes/metadata pueden permitir correlación. Prohibido publicar información real en capturas, fixtures o repo.

| Amenaza | Control verificable |
|---|---|
| Suplantación de wallet | Mensaje SIWE generado servidor, dominio/URI exactos, chainId 1, nonce CSPRNG alfanumérico, issuedAt/expiration, challengeId y dirección exactos; recuperar firmante EOA, nonce consumido condicionalmente en transacción junto a sesión |
| Replay, carrera de firmas | Nonce único con vencimiento 5 min; solo una verificación puede ganar; invalidar sesión previa del navegador al reemplazarla |
| IDOR/BOLA | ownerKey deriva de sesión, no de parámetros; comprobar dueño, mode y vigencia en todo acceso; no listar por wallet pública |
| CSRF / XSS | SameSite Strict + Origin exacto en mutaciones; cookies HttpOnly; React escape, sin innerHTML; CSP self, frame-ancestors none, no inline script salvo nonce si necesario, Referrer-Policy no-referrer, nosniff, permisos mínimos |
| Token robado o enumeración | Token aleatorio 256 bits, hash en BD, fragmento URL, POST resolve, no logging, expiración 24h máx., revocación, respuesta 404 uniforme; recordar que receptor puede copiar |
| Manipulación de métricas | Backend fuente única, BigInt, esquema y token allowlist, hash canónico, tests, cobertura parcial explícita; no confiar en métricas enviadas cliente |
| Abuso y costo | API throttle, concurrency, request body <=16KB salvo necesidad documentada, rate limit global y por owner/IP pseudonimizado, cuotas, paginación, timeout, TTL, no consultas on-chain sin sesión |
| Exfiltración de credenciales | SSM estándar SecureString, IAM mínimo, no tokens en URL logs, .gitignore, secret scan antes de push, revisar git history; rotar si hubo exposición |
| Dependencias vulnerables | lockfile, npm audit y revisión de hallazgos, actualizar/fijar sin romper; bloquear crítico/alto explotable, documentar restantes; no audit fix --force a ciegas |
| SSRF y path traversal | host de proveedor fijo, no URL aportada por usuario; static allowlist manifest y rutas conocidas, normalizar/validar path y evitar fs fuera de build |
| Datos retenidos excesivos | TTL más verificación explícita; borrar reporte propio y revocar; no logs de payload ni IP en claro; no copiar historial completo; documentar retención y derechos del receptor |
| Confusión demo/real | banner permanente, namespaces y fixtures separadas, no login simulado en modo real, no accesos reales desde sesión demo |

## Diagrama de fronteras
```mermaid
flowchart LR
 subgraph Client[No confiable]
  B[Navegador]
  W[Wallet]
 end
 B -->|HTTPS, inputs validados| API[API Gateway / Lambda]
 W -->|Firma, nunca clave| B
 subgraph Trusted[Backend autorizado]
  API --> D[(DynamoDB privado)]
  API --> K[SSM clave proveedor]
 end
 API -->|Lectura HTTPS, host fijo| E[Proveedor externo no confiable]
 R[Receptor no autenticado] -->|Token temporal| API
```

## Revisiones y respuesta a incidentes
- Tests negativos para firma de otra dirección/dominio/chain, nonce vencido/replay concurrente, acceso cross-owner y cross-mode, expiración incluso con item TTL presente, revocación, DELETE, schema inválido, provider error, no secreto en bundle, no path traversal.
- Inspeccionar dependencias, configuración IAM, CORS, CSP, stage logs y output SAM; escanear secretos en working tree y cambios/historial antes de publicar, sin imprimir coincidencias completas. Usar herramientas locales gratuitas disponibles; no inventar escaneo.
- Si clave se filtró: detener publicación, revocar/rotar, eliminar del historial bajo aprobación, documentar incidente sin secreto. Si vulnerabilidad grave: no publicar la ruta afectada; corregir y repetir tests. No presentar demo insegura como lista.
