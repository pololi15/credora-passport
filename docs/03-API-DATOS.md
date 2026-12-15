# Contrato API, datos y metodología

## API v1 (prefijo /api)
JSON UTF-8, Zod en entrada y respuesta, `Cache-Control: no-store`, requestId aleatorio. Cookie opaca `__Host-credora` Secure HttpOnly SameSite=Strict Path=/ en HTTPS; modo local explícito usa cookie separada sin Secure solo en localhost. Todas las mutaciones verifican Origin exacto, salvo clientes de pruebas configurados con ese Origin; no CORS wildcard. Tokens no van en query, logs o analytics. Respuesta de error `{error:{code,message,requestId}}`; 400 validation, 401 auth, 403 origin, 404 inexistente/no autorizado, 409 conflicto, 429 límite, 502 proveedor, 503 indisponible. No devolver stack traces. Contratos versionados. IDs aleatorios opacos. Ejemplos no son respuestas observadas.

| Método y ruta | Entrada | Salida/efecto | Acceso |
|---|---|---|---|
| GET /api/health | — | status/version/modos, sin detalles sensibles | público |
| POST /api/demo/session | {} | sesión demo separada y cookie | público limitado |
| POST /api/auth/challenge | address | challengeId, message, expiresAt | público limitado |
| POST /api/auth/verify | challengeId, signature | sesión real y cookie | público limitado |
| GET /api/session | — | mode, address propia opcional, expiresAt | sesión |
| POST /api/logout | {} | invalida sesión/cookie | sesión |
| POST /api/activity/sync | {} | snapshotId, coverage, metrics, transfers acotadas | sesión |
| GET /api/activity/:snapshotId | — | snapshot propio y métricas | dueño |
| POST /api/reports | snapshotId | reportId, digest, createdAt | dueño |
| GET /api/reports | cursor opcional | lista limitada propia | dueño |
| GET /api/reports/:id | — | reporte propio y digest | dueño |
| DELETE /api/reports/:id | — | invalida reporte, enlaces inaccesibles | dueño |
| POST /api/reports/:id/shares | consent:true, ttlHours:1..24 | shareId, token una sola vez, expiresAt | dueño |
| GET /api/reports/:id/shares | — | ids, expiraciones y estados; jamás token | dueño |
| DELETE /api/reports/:id/shares/:shareId | — | revoca | dueño |
| POST /api/share/resolve | token | reporte agregado, digest, integrityStatus | token válido |

Semántica de `demo/session`: sesión efímera por visitante, propietario aleatorio sin dirección real. Real: ownerKey derivado de chainId/dirección normalizada; prueba de sesión permite acceso solo a sus reportes, nunca acceso por dirección enviada en body. Verificar modo y ownership en todas las consultas, índices y acciones. Sesión expira 2h; logout invalida en servidor. Respuestas reales nunca usan fixtures. No aceptar periodos arbitrarios en MVP.

## Modelo DynamoDB (tabla con PK, SK y TTL epoch segundos)
Patrón acceso por GetItem, Query o TransactWrite; evitar scans. IDs 128 bits o más, token sesión/share 256 bits CSPRNG, guardar hash SHA-256, no texto. Para duplicados y estados, ConditionExpression. Usar consistencia fuerte para revocación y sesión cuando aplique; TTL DynamoDB es limpieza eventual, verificar expiresAt explícitamente en cada lectura.

```mermaid
erDiagram
 OWNER ||--o{ SNAPSHOT : crea
 OWNER ||--o{ REPORT : posee
 OWNER ||--o{ SESSION : autoriza
 SNAPSHOT ||--o{ REPORT : origina
 REPORT ||--o{ SHARE : habilita
 CHALLENGE ||--o| SESSION : consume
```

| Entidad | PK | SK | Campos esenciales |
|---|---|---|---|
| Challenge | CHALLENGE#id | META | address, message, nonce, expiresAt, consumedAt, ttl |
| Session | SESSION#tokenHash | META | ownerKey, mode, expiresAt, ttl |
| Snapshot | OWNER#ownerKey | SNAP#id | mode, chainId, asset, coverage, metrics, boundedTransfers, ttl |
| Report | OWNER#ownerKey | REPORT#id | canonicalAggregate, digest, createdAt, expiresAt, ttl, mode |
| Share metadata | OWNER#ownerKey | SHARE#reportId#shareId | tokenHash, expiresAt, revokedAt, ttl |
| Share lookup | TOKEN#tokenHash | META | ownerKey, reportId, shareId, expiresAt, ttl |
| Rate limit | RATE#scope#bucket | META | count, expiresAt, ttl |

Creación de share: transacción metadata+lookup; resolución: consulta lookup, lectura consistente metadata y reporte, comprobar modo, expiración, revocación, hash y existencia. Revocación actualiza metadata y elimina lookup transaccionalmente; borrar reporte invalida todos sus shares incluso si limpieza secundaria es eventual. Limitar 3 shares activos/reporte, 5 reportes por sesión/ventana, 1 sync/min por owner, 5 sync/hora como punto de partida. Contadores atómicos con TTL. Cotas no son garantía absoluta de costo; ver AWS. Reporte real retenido máximo 7 días, demo máximo 24h; snapshot temporal máximo 2h; challenge 5 min; sesiones 2h. No persistir lista sin cota; 400 KB límite por item DynamoDB, objetivo <=200 KB comprobado por serialización. Si excede, limitar transferencias de detalle y marcar cobertura; nunca presentar cálculo parcial como completo. Guardar reporte agregado por defecto, no direcciones de contrapartes ni hashes tx en vista compartida. No almacenar firmas completas más allá de verificación.

## Fuente y algoritmo
- Ethereum mainnet chainId=1; USDC contrato oficial a verificar en fuente Circle/Etherscan antes de habilitar, esperado `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`, 6 decimales. No confiar en símbolo/decimales reportados por tokens arbitrarios. Viem normaliza direcciones; comparación lowercase.
- Etherscan API V2 `https://api.etherscan.io/v2/api`, chainid=1, module=account, action=tokentx, address, contractaddress, page, offset, sort=desc, apikey desde backend. Confirmar endpoint y plan actual. Implementar timeout total <=12s, llamadas secuenciales limitadas (ej. 2/s, hasta 3 páginas de 100), caché/rate limit; no extrapolar. Si proveedor devuelve logIndex estable usar chainId+hash+logIndex; si no, evitar colapsar transferencias iguales válidas: usar fuente con índice de evento o marcar deduplicación ambigua y cobertura incompleta, no afirmar exactitud. No tratar error/rate limit como lista vacía. Verificar respuestas sin imprimir URL con apikey. Reintentos limitados con backoff únicamente en fallos transitorios.
- Ventana UTC `[asOf - 90 días, asOf)`; capturar asOf servidor. Confirmaciones mínimas configuradas y documentadas (ej. 12) si dato disponible; si no, declarar incertidumbre. Paginación termina por respuesta menor a pageSize, antigüedad fuera de ventana o tope. `coverage` contiene status complete/partial, reason[], from, to, fetchedAt, observedCount, provider, pageCount y metodología. Si falla todo: error explícito; si truncado: parcial y aviso destacado. No inventar actividad para meses faltantes.
- Dirección destino igual a owner y origen distinto: entrada. Origen igual owner y destino distinto: salida. Origen y destino igual owner: self, excluir del neto y mostrar aparte. Omitir eventos ajenos, marcar filas inválidas. Distinguir mints/burns (zero address) si aparecen; no atribuirlos como ingreso laboral. No convertir moneda ni mezclar tokens. `value` decimal entero no negativo de tamaño limitado, parsear BigInt, sumar exacto y serializar string; UI formatea 6 decimales sin pasar por Number salvo gráfico con límites/indicador de aproximación. Agrupar por mes UTC; periodo parcial mes marcado; incluir meses sin eventos solo dentro de cobertura conocida. Conteos son eventos, no transacciones únicas; si mostrar tx únicas calcular por hash separado.

```text
entradas = sum(value de in)
salidas = sum(value de out)
neto = entradas - salidas
Ejemplo: 125000000 + 25000000 entradas y 40000000 salida = 150 USDC entradas, 40 salidas, 110 neto.
Autoenvío de 100 USDC no cambia esos totales.
```

`canonicalAggregate`: schemaVersion, methodologyVersion, mode, chainId, token contract y decimals, window UTC, fetchedAt, coverage, metrics (atomic strings), monthly buckets, createdAt. Reporte privado puede incluir snapshotId y datos propios fuera del agregado compartido; hash de exactamente los bytes UTF-8 del agregado canónico (RFC 8785 o serializador estable probado; no floats). SHA256 hex lowercase, digest externo al payload, recalcular en resolve. No incluir token ni PII; el hash no autentica al emisor de manera independiente. Ejemplo: `{schemaVersion:1,mode:"demo",metrics:{inAtomic:"150000000",outAtomic:"40000000",netAtomic:"110000000"}}` ilustrativo, no contrato completo. Definir esquemas compartidos y test golden para serialización. No usar BigInt directamente en JSON.
