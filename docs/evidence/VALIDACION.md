# Validación del recorrido de Credora Passport

El 15/12/2026 entre 04:28 y 04:31 UTC se verificó en Linux el [código de aplicación f6371b6](https://github.com/pololi15/credora-passport/commit/f6371b63ba4d8602b0165d93a696ba8182c1f6b3). El navegador usó el servidor local en memoria. El artefacto Lambda usó DynamoDB Local en una prueba independiente.

| Comprobación | Resultado observado |
|---|---|
| Instalación reproducible | Node 24.24.0, npm 11.21.3, `npm ci` terminó con código 0. |
| `npm run check` | Código 0 en lint, formato, TypeScript, dominio/proveedor (14 aprobadas), integración API/HTTP (26 aprobadas) y build. Vite avisó sobre directivas de lucide-react; el bundle se abrió en Chromium. |
| `npm run test:e2e` | 10 aprobadas, 0 fallidas, 0 omitidas. Chromium, escritorio 1440 × 960 y móvil 360 × 800. |
| Accesibilidad | axe verificó inicio, panel, reporte y formulario del receptor en ambos tamaños. Cero infracciones detectadas por las reglas seleccionadas de WCAG 2/2.1 A y AA. También se probó navegación por teclado. |
| `npm run test:coverage` | 148 de 153 líneas de actividad cubiertas (96,73 %). |
| Dependencias y secretos | `npm audit --audit-level=high` informó 0 vulnerabilidades. Gitleaks revisó historial e índice antes de publicar. |
| AWS SAM | `sam validate --lint` pasó en ambas plantillas y `sam build` empaquetó para nodejs24.x/arm64. |
| Persistencia | `npm run test:dynamo-local` verificó dos instancias independientes sobre una tabla efímera. `node scripts/smoke-lambda-local.mjs --sam` completó 15 solicitudes a las 04:31:22 UTC con nuevas instancias del módulo. Ambas pruebas terminaron con código 0. |

## Trazabilidad

| Prueba | Historia | Evidencia y ambiente |
|---|---|---|
| T01 | US-01 | Playwright abrió la demo sin extensión y comprobó el aviso de datos sintéticos. |
| T02–T03 | US-02 | Integración con EOA efímera, firma válida, dominio, cadena, firmante, nonce, vencimiento y consumo concurrente. Playwright completó la firma en navegador. |
| T04 | US-03 | Proveedor controlado en pruebas de paginación, límite de páginas, timeout, reintento y fallos de Etherscan. |
| T05–T06 | US-04 | Pruebas de unidades atómicas, valores grandes, autoenvíos, filtros, extremos UTC y meses vacíos o parciales. El panel sintético muestra gráfico y tabla. |
| T07 | US-05 | Digest canónico y relectura del reporte en una segunda instancia. |
| T08 | US-06 | Consentimiento obligatorio, duración de 1 a 24 horas y cuota concurrente de tres enlaces. |
| T09 | US-07 | Receptor en un contexto de Chromium independiente, agregado sin detalle de eventos y digest verificado. |
| T10–T11 | US-07/08 | Revocación, borrado, expiración con filas todavía presentes, aislamiento entre titulares y modos, reemplazo de sesión y salida. |
| T12 | US-09 | Pendiente en AWS. El smoke emulado ejercitó el bundle SAM y DynamoDB Local. |
| T13 | US-03/09 | Verificación en vivo con API local y Etherscan V2 Free el 15/12 a las 04:47 UTC. Wallet efímera firmada: 0 eventos y cobertura completa. Pool público USDC/WETH: 291 eventos observados en tres páginas, cobertura parcial. Ambos comandos terminaron con código 0. Falta la misma comprobación desde Lambda en AWS. |
| T14 | US-01/04/07 | Teclado, errores, flujo de consentimiento y repetición en ambos tamaños. [Ocho capturas de la demo](screens/). |
| T15 | Transversal | Verificación de origen, tamaño de cuerpo, rutas de archivos, límites por sesión y revisión de secretos. |

La URL HTTPS de la demo y la verificación de cuenta, región y persistencia en AWS siguen pendientes. La [ficha de entrega](../SUBMISSION.md) registra los enlaces públicos y el estado del video.

GitHub Actions completó la instalación desde el lockfile, el chequeo completo, la auditoría y las pruebas de navegador en Ubuntu para el mismo SHA. [Ejecución aprobada](https://github.com/pololi15/credora-passport/actions/runs/49463689004).
