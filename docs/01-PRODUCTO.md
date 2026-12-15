# PRD — Credora Passport

## Visión y alcance
Problema: la actividad económica de trabajadores independientes que usan wallets puede ser difícil de presentar de manera comprensible a terceros. Producto: convertir transferencias on-chain en evidencia estructurada y voluntariamente compartible, sin asumir ingresos ni solvencia. Hipótesis de impacto, no afirmación validada con bancos. Categoría Impacto social. Usuarios: titular de wallet y receptor de reporte (analista simulado). No integración con bancos ni identidad legal verificada.

**Propuesta de valor:** «Tu actividad financiera, bajo tu control». Datos de origen, cálculo reproducible, prueba de control de wallet, acceso limitado al reporte. No crear nueva blockchain ni duplicar historial on-chain. No hacer scoring, ranking de personas, recomendación de crédito, perfilado de riesgo, KYC, AML, préstamos, transferencias, token, NFT, múltiples redes o monedas.

## Historias y aceptación
P0 = obligatorio; P1 = solo si P0 completos. IDs estables para commits, tests y evidencia.

| ID | Prioridad | Como... quiero... para... | Criterios de aceptación observables |
|---|---|---|---|
| US-01 | P0 | Visitante, explorar la propuesta y probarla sin instalar una wallet | Landing en español, CTA demo y conectar; alcance y aviso visibles; demo identificada siempre como sintética; errores claros |
| US-02 | P0 | Titular, conectar una wallet y demostrar control | EOA Ethereum; challenge de servidor de un solo uso; firma de mensaje, no transacción; verifica dominio, cadena, nonce, vencimiento y dirección; rechazo de firma inválida/replay; sesión real separada de demo |
| US-03 | P0 | Titular, consultar actividad USDC | Límite de periodo 90 días UTC, Ethereum mainnet, solo contrato USDC permitido; fuente real, paginación acotada, deduplicación, manejo de error y cobertura incompleta; nunca mostrar fixtures como datos reales |
| US-04 | P0 | Usuario, entender mis transferencias | Entradas, salidas, neto, recuentos, meses observados, gráficos, transacciones y periodo; muestra metodología, cobertura y limitaciones; cálculo exacto y determinista |
| US-05 | P0 | Titular o visitante demo, generar reporte reproducible | Snapshot JSON canónico, SHA-256 calculado servidor, fecha UTC, origen real/demo, metodología, referencias, guardado real DynamoDB; relectura coincide; si incompleto, etiqueta explícita |
| US-06 | P0 | Titular o visitante demo, compartir voluntariamente | Preview, consentimiento explícito, selección de vista agregada fija, token aleatorio de alcance único, expiración 24h como máximo, revocación; nunca enviar wallet completa o hashes de tx al receptor |
| US-07 | P0 | Analista simulado, abrir reporte compartido | Link/pegar token, vista agregada solo lectura, estado de integridad calculado, fuente, periodo y limitaciones; token inválido/expirado/revocado falla sin revelar existencia; sin decisión crediticia |
| US-08 | P0 | Titular, controlar mis accesos y salir | Ver/revocar enlaces propios, cerrar sesión; borrar reporte propio y sus enlaces, invalidación inmediata; sin escaneo público por wallet |
| US-09 | P0 | Jurado, comprobar infraestructura real | URL HTTPS pública, demo genera y recupera reporte DynamoDB vía Lambda/HTTP API; evidencia cloud sanitizada y README reproducible; estado demo no se confunde con datos reales |
| US-10 | P1 | Titular, descargar reporte agregado | JSON o impresión accesible; hash y advertencias; no incluir token ni dirección completa por defecto |
| US-11 | P1 | Usuario, entender indicadores en lenguaje natural | Texto determinista antes de IA; Bedrock solo si elegible y aprobado; no inferencias de crédito; salida validada, sin datos sensibles, fallback determinista |

## Reglas de producto
- Un activo, una red, periodo fijo 90 días, interfaz español. Entradas/salidas = transferencias observadas, no ingresos/gastos confirmados. Neto = entradas menos salidas, no balance ni patrimonio. Cero actividad no implica incapacidad. Las transferencias entre wallets propias no son identificables salvo autoenvío exacto. Los datos no cubren CEX, efectivo, otras redes, deudas, identidad ni obligaciones.
- Firma prueba control de la dirección en el momento del challenge, no identidad legal, titularidad de fondos o historial completo. Para EOA solamente; no afirmar soporte EIP-1271 sin implementarlo.
- Verificación del hash: integridad del snapshot servido respecto del hash almacenado, no notarización independiente ni certificación de exactitud financiera; no afirmar inmutabilidad de la base. Comparar hash publicado con copia local si exportación existe.
- Demo sintética con banner persistente, sin enlaces ficticios a exploradores reales, cálculos iguales a modo real; almacenamiento cloud real y compartir real. No exponer datos personales del participante en demo pública.

## Métricas de éxito del prototipo (metas, no resultados)
Flujo demo completo en menos de 2 minutos desde landing; al menos un reporte persistido y recuperado en AWS; pruebas de firma replay/consentimiento/revocación; uso real del proveedor comprobado si hay clave; cero secretos detectados; vídeo <5 min. No inventar usuarios, acuerdos, ahorro ni métricas sociales. Validación de impacto posterior con entrevistas y revisión legal/financiera.
