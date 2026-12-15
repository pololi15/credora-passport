# Registro de decisiones

Las decisiones iniciales están en docs/02-ARQUITECTURA.md y docs/05-AWS-COSTOS.md. No son evidencias de ejecución ni aprobaciones de gasto.

| ID | Estado | Decisión | Motivo |
|---|---|---|---|
| ADR-001 | propuesta inicial | AWS same-origin static + Lambda | Reducir cuentas y configuraciones; revisar runtime y elegibilidad |
| ADR-002 | propuesta inicial | tabla DynamoDB única | Simplicidad y accesos explícitos |
| ADR-003 | propuesta inicial | USDC, Ethereum, 90 días | Cálculo exacto y acotado |
| ADR-004 | propuesta inicial | SIWE EOA, cookie y share token hash | Consentimiento, control y seguridad |
| ADR-005 | propuesta inicial | Demo sintética aislada, persistencia AWS real | Jurado sin wallet; no falsear fuente |
| ADR-006 | propuesta inicial | Hash agregado, sin notarización | Integridad reproducible, no scoring |
| ADR-007 | propuesta inicial | Bedrock fuera de P0 | Reducir costos, permisos y riesgo de plazo |

## Plantilla de nueva decisión
Fecha UTC, ADR, contexto, opciones, elección, consecuencias/riesgos, autorización si requerida, evidencia y estado. Nunca guardar secretos.

15/12/2026 04:10 UTC. Se adopta el adaptador en memoria exclusivamente para desarrollo local y pruebas. El artefacto Lambda usa DynamoDB obligatoriamente. Se mantiene Bedrock fuera del alcance y se utiliza el correo noreply de GitHub para los commits de esta carpeta.
