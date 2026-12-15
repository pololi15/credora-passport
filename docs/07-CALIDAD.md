# Calidad y Definition of Done

## Principios y estándares
Clean Code: nombres expresivos, funciones enfocadas, errores explícitos, comentarios sobre por qué, no código muerto. SOLID: separar dominio y adaptadores, sustituir proveedor/repo en tests, interfaces pequeñas y no depender del SDK en cálculos. KISS/YAGNI: un servicio deployable, un token, una tabla; evitar microservicios y abstracciones vacías. DRY para reglas y esquemas, no fusionar responsabilidades distintas. Testing de comportamiento, no snapshots frágiles de todo UI. Revisión de código basada en riesgo, accesibilidad, seguridad y coste. ADR para decisiones relevantes, comentarios solo donde agregan valor.

## Comandos contractuales (crear scripts reales)
- `npm ci`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, `npm run build`, `npm run check` (agrega verificaciones rápidas), `npm run smoke:cloud` (URL por env, no secretos).
- Vitest y Playwright, CI GitHub Actions con permisos contents:read, versiones pin/lockfile y mínimo privilegio. Runner gratuito solo si elegible; si no, ejecutar localmente y documentar CI no ejecutada. Ningún deploy automático de PR, no secretos en logs, no depender de servicios pagados. Integración local con DynamoDB Local si disponible sin pagar, o repo de test claramente identificado. Al menos smoke de persistencia con DynamoDB real. No sustituir AWS real por mock en demo. E2E local usa fixture/test wallet efímera; demo cloud con datos sintéticos y persistencia real.

## Matriz mínima de trazabilidad
| ID test | US | Prueba | Resultado esperado |
|---|---|---|---|
| T01 | 01 | Landing y demo sin extensión | Navega y etiqueta demo |
| T02 | 02 | Firma EOA válida, otro dominio/cadena/address | Solo válida crea sesión |
| T03 | 02 | Nonce vencido, doble consumo concurrente | Rechazo, solo una sesión gana |
| T04 | 03 | Paginación, filtro USDC, timeout/error, límite | No fixtures; partial o error explícito |
| T05 | 04 | BigInt, self, zero, múltiples logs, bordes de fecha | Totales exactos; cobertura correcta |
| T06 | 04 | Sin actividad, gráfico y cifras grandes | Estado vacío correcto, sin pérdida de precisión dominio |
| T07 | 05 | Canonicalización/hash, crear y recuperar reporte | Digest estable, cambia al alterar datos |
| T08 | 06 | Consentimiento false/ausente, TTL, token | Rechazo; válido solo con consentimiento |
| T09 | 07 | Abrir en navegador nuevo sin cookies | Vista agregada, no PII, digest válido |
| T10 | 07/08 | Expiración, revocación, borrado | 404 genérico, incluso con item TTL aún presente |
| T11 | 08 | IDOR cross-owner/cross-mode/logout | Sin acceso, sesión invalidada |
| T12 | 09 | Cloud smoke: health, demo sync/report/retrieve | Backend AWS real y lectura después de otra invocación |
| T13 | 03/09 | Proveedor real con wallet efímera sin fondos o fixture pública autorizada solo para smoke proveedor | Respuesta real, diferenciada de synthetic; sin gas |
| T14 | 01/04/07 | Navegador móvil y desktop, teclado, errores | Flujo usable y estados correctos |
| T15 | todas | Origin, payload, traversal, rate limit, secretos | Rechazos y sin fugas |

Si Etherscan no permite logIndex estable, marcar cobertura parcial y demostrar caso ambiguo; no reclamar precisión completa. Para smoke live sin firma humana, generar EOA efímera en memoria del script y firmar challenge, puede producir cero eventos; adicionalmente comprobar consulta real de transferencia no vacía usando dirección pública de contrato/servicio permitida en test interno, sin persistirla ni mostrarla como propiedad del usuario. No imprimir claves. No hacer transacciones. Si no hay credencial, informar T13 bloqueado.

## Evidencias
Crear `docs/evidence/` con resumen sanitizado JSON/Markdown: timestamp UTC, SHA, ambiente local/cloud, comando, exit code, conteos reales passed/failed/skipped, resultados de smoke, URLs públicas sin token, capturas demo sintética. No commitear logs completos que puedan contener secrets. Guardar reports de Playwright localmente si contienen datos privados; solo evidencia sanitizada pública. Cobertura objetivo >=80% líneas en dominio puro si se logra, no inventar porcentaje; priorizar escenarios críticos. Registrar skips justificados como pendientes si P0. Ejecutar pruebas de nuevo tras correcciones. Revisar `git diff --check`, estado limpio, commit remoto y build asociado.

## DoD: puerta de cierre
- [ ] US-01 a US-09 comprobadas; P1 opcional identificado. T01-T15 observados o bloqueo real documentado; ninguna P0 marcada terminada por mock o skip.
- [ ] Local build, lint, typecheck, unit/integration/e2e ejecutados; sin errores no resueltos críticos. CI verificada o limitación declarada; no cobertura inventada.
- [ ] AWS IaC validada y desplegada en cuenta/región autorizadas sin gasto real comprobable por plan; credenciales nunca en repo; configuración y permisos revisados.
- [ ] URL HTTPS abierta desde contexto limpio; flujo landing -> demo -> snapshot -> report -> share -> verify -> revoke -> deny en AWS; lectura consistente/persistencia real comprobada, no solo health.
- [ ] Modo real firma y proveedor Etherscan probado en ambiente desplegado; datos sintéticos siempre etiquetados. Si falta clave, no declarar completitud total.
- [ ] UI responsive, accesible, advertencias, errores y no promesas crediticias. Sin score ni decisión bancaria. Seguridad negativa probada.
- [ ] Repo público original autorizado, README, diagramas, licencias/dependencias y commits reales, SHA remoto verificado, video/guion y checklist concurso preparados.
- [ ] Estado final, riesgos, limitaciones y pasos humanos documentados. No inventar video publicado ni formulario enviado. No depender de revisión rutinaria del usuario.
