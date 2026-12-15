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
