# Estado vivo — actualizar durante ejecución

Estado inicial: solo especificaciones. No se ha creado código, ejecutado pruebas, creado recursos AWS ni publicado demo desde este paquete.

| Campo | Valor inicial |
|---|---|
| Fase | 0 pendiente |
| Último SHA | pendiente |
| Fecha UTC real de ejecución | pendiente |
| Cuenta/plan AWS autorizado | no comprobado |
| GitHub propietario/repo | pendiente |
| Etherscan | pendiente |
| URL demo | pendiente |
| Pruebas | no ejecutadas |
| Video/formulario | no realizados |

## Próximo paso
Preflight y lectura de especificaciones; registrar accesos bloqueantes y comenzar bootstrap. No solicitar revisión rutinaria.

## Registro por fase (añadir entradas reales)
- Fecha UTC / fase / SHA:
- Cambios realizados:
- Comandos y resultados observados:
- Evidencia sanitizada:
- Historias/test IDs completados:
- Bloqueos y alternativa:
- Siguiente paso:

## 15/12/2026 04:10 UTC · preflight
Directorio dedicado con las 15 especificaciones, sin código ni historial previo. Git 2.56.1, Node 26.15.0, npm 12.2.3, Docker y gh disponibles. aws y sam ausentes del PATH. GitHub autenticado como pololi15. Quedaban 109 minutos según el reglamento resumido en docs/09. El DOCX original no está en el directorio. Pendientes identidad AWS temporal, región, plan elegible y disponibilidad del parámetro Etherscan. Desarrollo local en paralelo.

04:13 UTC · Motor USDC y contratos compartidos. Vitest detectó una conversión BigInt de un valor decimal malformado durante la validación de filas. Corregida con validaciones secuenciales. Se probaron sumas, precisión, límites UTC, autoenvíos, eventos sin índice, paginación y fallos externos.

04:18 UTC · Backend y persistencia. Commit base de API 8cf578a. Segunda revisión detectó dos casos de concurrencia y cobertura que se reforzaron antes de la entrega. La suite comprueba reemplazos de sesión simultáneos y paginación desordenada. En Lambda emulada, 15 peticiones con instancias frías y DynamoDB Local verificaron la ruta completa. Las dos plantillas SAM pasaron validate --lint. La llamada STS produjo NoCredentials. Faltan URL y persistencia cloud.

## 15/12/2026 04:31 UTC · recuperación y publicación

Se preservó el trabajo que había quedado en el directorio. Interfaz y consentimientos en f3b52a1, reintento del proveedor en 6010935 y controles de despliegue en f6371b6. Desde una instalación con Node 24 y npm ci pasaron 14 pruebas de dominio, 26 de integración y 10 de navegador. Dos plantillas validadas, build SAM y 15 peticiones al artefacto con DynamoDB Local. [Matriz de resultados](evidence/VALIDACION.md).

GitHub confirmó el push de main y el SHA f6371b63ba4d8602b0165d93a696ba8182c1f6b3; la página del [repositorio público](https://github.com/pololi15/credora-passport) respondió 200 sin autenticar. STS devolvió NoCredentials y el navegador abrió las páginas de ingreso de AWS y Etherscan. Se pidió al titular la autenticación y la verificación del plan, sin datos de acceso en el repositorio. Grabación local autorizada; pendiente publicación por el participante.

04:34 UTC · Entrega local y CI. El workflow público de aplicación y el de documentación finalizaron con éxito. La grabación automatizada local quedó en `entrega/credora-passport.mp4` con voz artificial y subtítulos en español. FFprobe midió 207,700 s. SHA-256: `60e54d1443e1af7f787b9636c58ad209822d62aeb7039980eaf613ce3d749b94`. La sesión de desarrollo sirve la demo en loopback. Quedan pendientes la autenticación personal, verificación de plan y permiso de despliegue, la lectura de Etherscan, las URLs públicas de demo y video y el envío del formulario.

04:47 UTC · Proveedor real. El tablero de Etherscan mostró Free API Plan. Se creó la clave del proyecto y se usó únicamente en memoria para ejecutar el smoke de wallet y el del proveedor. La primera sonda contra el contrato emisor no completó la comprobación de actividad no vacía. Se cambió al pool público USDC/WETH de Uniswap V3. Ambas verificaciones pasaron. La consola AWS identificó la sesión como root y STS local seguía sin credenciales. Pendientes perfil temporal distinto de root, región autorizada y verificación de Billing. Sin recursos AWS creados.

05:19 UTC · STS confirmó la identidad IAM temporal del proyecto. Free Tier respondió AccessDeniedException a GetAccountPlanState y CloudFormation respondió AccessDenied a DescribeStacks para el stack de artefactos en us-east-1. Se pidió al titular comprobar plan, vigencia y saldo, y confirmar región y rol. Cero recursos de aplicación aprovisionados.

05:33 UTC · El participante autorizó us-east-1. STS volvió a confirmar la identidad IAM y GetAccountPlanState devolvió AccessDeniedException. Se preparó una política de lectura para consultar el plan y los dos stacks. El titular debe asignarla desde una identidad con permisos de IAM. No se ejecutaron operaciones de aprovisionamiento.
