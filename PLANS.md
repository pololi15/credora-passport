# ExecPlan vivo — del directorio vacío a la demo

**Objetivo:** entregar una demo funcional y evidencia pública antes del cierre oficial; ejecutar y actualizar este plan, no dejarlo como propuesta. Las horas son un presupuesto orientativo, no estimación garantizada. A fecha 14/12/2026 el plazo de cierre es 15/12/2026 05:59 UTC / 01:59 Bolivia. Recalcular con reloj real. Reservar 60-90 min finales para evidencia, video y formulario. Si plazo insuficiente, reducir P1 y estética; no fingir P0. Mantener progreso en docs/STATUS.md y decisiones en docs/DECISIONS.md.

## Fases y commits sugeridos
Los títulos son orientativos, no crear commits vacíos. Agrupar o dividir según trabajo real; después de cada paso relevante ejecutar checks y `git diff --check`. El SHA lo produce Git, no se inventa. Usar main en repo nuevo, ramas cortas solo si facilitan integración; no force push ni reescritura. Primer commit incluye docs y setup original. Los commits llevan body si necesario (US IDs y evidencia breve, sin secrets).

| Fase / presupuesto | Alcance | Commit sugerido | Gate |
|---|---|---|---|
| 0 / 20 min | preflight, riesgos, repo, herramientas, accesos agrupados, docs | `chore: bootstrap project specifications and workspace` | raíz correcta, estado registrado |
| 1 / 45 min | monorepo, TS, lint, Vite, handler local, contratos, demo fixtures | `chore: configure typed monorepo and checks` | npm ci/build/typecheck |
| 2 / 60 min | cálculo y almacenamiento/repo, auth demo, dashboard mínimo, reporte | `feat: implement demo passport vertical slice` | US01/04/05 local, unit/integration |
| 3 / 60 min | SAM, DynamoDB real, HTTP API, bundle web, costo y smoke inicial | `feat: deploy serverless AWS passport infrastructure` | plan seguro confirmado, cloud smoke |
| 4 / 60 min | SIWE, sesiones, Etherscan, paginación y cobertura | `feat: verify wallet ownership and sync USDC activity` | T02-06/T13, real sin fallback |
| 5 / 55 min | compartir, verificar, revoke/delete, consent UI | `feat: enable consent-based passport verification` | T07-11 cloud y local |
| 6 / 45 min | frontend refinado, mobile, errores, accesibilidad | `feat: polish responsive financial evidence experience` | T01/T14 |
| 7 / 60 min | amenazas, negativos, CI, regressions, ajustes costo | `test: cover security boundaries and end-to-end flows` / `ci: enforce quality gates` | DoD técnica |
| 8 / 60-90 min | README, diagramas actualizados, evidencia, video, URL, push, smoke final | `docs: prepare reproducible hackathon submission` | DoD entrega y handoff |

Si acceso AWS bloqueado, ejecutar 4/5/6 en local antes de 3, sin considerar demo pública cumplida. Si falta Etherscan, terminar demo real en AWS y marcar US03 y T13 bloqueados. Si Bedrock es elegible y sobra tiempo después de P0, P1 con ADR y autorización. Ningún extra antes de DoD técnica.

## Coordinación y checkpoints
- Agente principal: controla contrato API/shared, stack, integración, Git, pruebas y despliegues. No delegar credenciales.
- Subagente backend: `apps/api` dominio/use cases y tests, interfaces acordadas; subagente UI: `apps/web` y E2E con contratos congelados; subagente infra: `infrastructure`, scripts y preflight de solo lectura sin deploy; subagente QA: lectura y pruebas/bugs, sin editar áreas de otros. Principal integra y hace un solo deploy a la vez. Si no hay herramientas de subagentes, ejecutar roles secuencialmente.
- Por fase: leer status, diseñar cambios mínimos, red/green/refactor donde razonable, ejecutar verificación, corregir, revisar diff/secretos, commit, actualizar status. No pedir al usuario revisar cada commit. Si error recurrente, aislar hipótesis y reproducir; no repetir comandos costosos ciegamente.
- Checkpoint 1: demo vertical con datos sintéticos y lógica exacta. Checkpoint 2: AWS público funcional. Checkpoint 3: real+share con seguridad. Checkpoint 4: calidad/entrega. Continuar sin esperar aprobación rutinaria.

## Recuperación y bloqueo
Guardar hora UTC real, fase, SHA y próximo paso, bloqueos externos y workaround honesto. Tras reinicio o compactación leer AGENTS, PLANS, STATUS, DECISIONS, `git status`, `git log -5`, ejecutar check relevante. Si falta una credencial o permiso, pedirlo con motivo exacto y pasos seguros; proseguir localmente. No escribir estado DONE sin evidencia. No lanzar tareas en background que requieran supervisión indefinida. Si cierre pasó, informar que ya no se puede asegurar elegibilidad y no falsear fechas.

## Ejecución iniciada · 15/12 04:10 UTC
Con 109 minutos hasta el cierre se paralelizan API, web y empaquetado SAM. El agente principal integra contratos, cálculo, proveedor y pruebas. Se prepara la publicación mientras llega la confirmación de accesos. Conservar el tiempo restante para evidencia y entrega.

## Reanudación · 15/12 04:31 UTC
Recuperadas las fases 5–8. Interfaz, consentimiento, verificación, pruebas y empaquetado están en main. El participante autorizó publicar en pololi15/credora-passport y producir una grabación local automatizada con voz sintética. Próximas puertas externas: identidad temporal y plan AWS elegible, Etherscan gratuito, recorrido público y formulario.
