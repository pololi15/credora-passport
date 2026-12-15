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

ADR-008 · 15/12/2026. Fuentes verificadas: [contrato USDC Ethereum de Circle](https://developers.circle.com/stablecoins/usdc-contract-addresses), [consulta ERC-20 por dirección](https://docs.etherscan.io/api-reference/endpoint/tokentx), [Ethereum mainnet disponible en Free Tier](https://docs.etherscan.io/supported-chains). El proveedor puede omitir logIndex. Se conservan los eventos sin índice y se informa cobertura parcial. Tope de 300 eventos, 12 confirmaciones, timeout de lectura total de 12 s. El dato sintético se genera en función del instante de corte y sigue el mismo cálculo.

ADR-009 · 15/12/2026. Se validaron SAM CLI 1.175.0 y el artefacto para Node 24.24.0. La ruta estática usa un manifiesto de build. Los scripts verifican propiedad del stack, región, identidad y modalidad antes de crear recursos. Se adoptan 5 RCU/WCU provisionadas, 256 MB y dos ejecuciones reservadas si la cuota lo admite. La operación en la cuenta del participante requiere validación independiente.

ADR-010 · 15/12/2026. Tres posiciones de enlace con escritura condicional por reporte impiden superar el límite activo bajo concurrencia. Una posición revocada o vencida puede reutilizarse y reemplaza su entrada anterior. La rotación de sesiones usa un marcador de 30 segundos para resolver carreras. Las incidencias del servidor registran únicamente estado HTTP e identificador aleatorio. La prueba local de almacenamiento usa DynamoDB Local descargado de la distribución oficial de AWS.
