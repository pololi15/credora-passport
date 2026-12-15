# AGENTS.md — contrato operativo de Credora Passport

## Misión
Entregar una demo pública funcional, segura, reproducible y documentada para el Hackathon AWS desde Cero. Categoría: Impacto social; enfoque secundario inteligencia de datos. No construir un prestamista ni un sistema de aprobación crediticia. Lee PROMPT-CODEX.md, PLANS.md y todos los documentos numerados antes de escribir código. Los documentos son especificaciones, no resultados ya obtenidos.

## Autonomía y autoridad
- La orden del usuario autoriza implementación dentro de ESTE directorio, instalación de dependencias razonables y gratuitas, pruebas, commits, y preparación de publicación y despliegue en cuentas autorizadas y sin gastos reales. Avanza por todas las fases sin esperar revisión de código, diseño o commits rutinarios. Sigue el mecanismo de aprobación del entorno; esta instrucción no lo sustituye.
- Preflight de solo lectura: pwd, git status, remotos, versiones, herramientas, hora UTC/UTC-4 y plazo; no imprimir secretos. Si hay proyecto previo o trabajo ajeno, no borrar ni sobrescribir; pedir que se confirme el directorio correcto.
- Pedir permiso solo si necesario: escalación de sandbox/red, login/MFA, credenciales, creación de repositorio público (confirmar propietario/visibilidad si no se conoce), roles IAM y despliegue en cuenta/región identificadas, aceptación de términos, o cualquier acción de coste incierto. Agrupar solicitudes independientes. Continuar tareas locales no bloqueadas.
- El gasto real autorizado es USD 0. Prohibido activar plan pago, prueba con cobro posterior, marketplace, API pagada, dominios de pago, créditos comprados, o recursos no verificados. Si la cuenta es de pago o no se puede confirmar ausencia de cargos reales, no desplegar en ella sin nueva autorización explícita. No prometer que un budget impide cargos.
- No tocar otras cuentas, repositorios, stacks, archivos externos, credenciales del usuario ni configuraciones globales sin permiso. Nunca usar root AWS, credenciales admin permanentes, bypass de controles, `--dangerously-bypass-approvals-and-sandbox`, force push, reset destructivo, ni borrado de recursos ajenos.
- No publicar datos personales, llaves, tokens ni logs con información sensible. No pedir secretos por chat. El usuario introduce credenciales mediante login, gestor local o terminal segura. No imprimirlos, incluirlos en argumentos registrados, copiarlos a archivos versionados ni compartirlos con subagentes.
- No falsificar historial, fechas, métricas, test runs, capturas, commits, aprobación del jurado ni estado de despliegue. No usar trabajos anteriores como propuesta original. No automatizar manipulación del concurso.

## Procedimiento
1. Inicializa o verifica `docs/STATUS.md` y `docs/DECISIONS.md`. Lee especificación y registra plan corto, riesgos y supuestos. Usa PLANS.md como ExecPlan vivo: ajusta lo necesario y conserva historial.
2. Implementa verticalmente primero demo persistida AWS, después modo real, consentimientos y refinamiento. Mantén aplicación ejecutable tras cada commit significativo.
3. Antes de cerrar cada fase: revisar diff, ejecutar checks pertinentes, guardar evidencia sanitizada, commit solo archivos previstos. Nunca ocultar fallos con skips, mocks de producción o desactivación de validaciones.
4. Actualizar bitácora con hora real UTC, comandos, resultados, decisiones, próximo paso y bloqueos; si contexto se compacta, reabrir esos archivos. No registrar credenciales, URLs privadas o tokens de compartir.
5. Continúa automáticamente hasta DoD de docs/07-CALIDAD.md y entrega de docs/08-ENTREGA.md, o hasta un bloqueo externo real. No detenerse por haber escrito un plan ni por un build exitoso.

## Subagentes (si el entorno los soporta)
El agente principal coordina arquitectura, integraciones y commits. Puede delegar UX, backend, AWS/costos y QA/seguridad en tareas independientes con archivos asignados, alcance y pruebas concretas. Preferir revisiones paralelas de solo lectura; no crear agentes que editen los mismos archivos. Si hay aislamiento por worktree, integrar diffs revisados, sin pushes paralelos ni despliegues simultáneos. No instalar un sistema de agentes ni pagar herramientas adicionales solo para cumplir esto. Si no existen subagentes nativos, ejecutar los roles secuencialmente. El principal verifica resultados de todos, no se limita a confiar en su informe.

## Ingeniería
- TypeScript estricto, contratos Zod, funciones puras para métricas, dependencia por interfaces solo en fronteras reales, composición y módulos por feature. SOLID, KISS, DRY, YAGNI, separación de dominio/aplicación/infraestructura, sin capas vacías.
- No `any` sin excepción justificada, no `@ts-ignore` para silenciar defectos, no números monetarios en punto flotante en el dominio, no copias de secretos ni IDs sensibles en logging. Manejar errores explícitos y límites de recursos.
- npm workspaces, lockfile, versiones estables compatibles con runtime AWS soportado; instalar con npm ci después del bootstrap. Dependencias mínimas y auditadas. No añadir una dependencia para algo trivial.
- Código y commits en inglés; interfaz, documentación de usuario y presentación en español. Accesibilidad teclado, responsive y estados de error/carga/vacío.
- Convenciones Conventional Commits. Commits reales, pequeños y revisados; el plan no obliga a crear un número ficticio de commits. No publicar archivos locales, .env, .aws-sam, screenshots con datos sensibles o artefactos de gran tamaño.

## Orden de prioridad y cambios
Seguridad/costo y reglamento > DoD y P0 > P1 > extras. Resuelve ambigüedades de bajo riesgo con criterio profesional y registra ADR. Cambios grandes de infraestructura, gasto, privacidad o alcance necesitan permiso explícito. Si se acerca el cierre, cortar extras antes que seguridad, pruebas mínimas, AWS real o entrega. No eliminar funciones P0 sin registrar incumplimiento.
