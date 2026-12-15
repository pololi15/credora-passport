# AWS: infraestructura, permisos y costo cero

## Regla absoluta de autorización
USD 0 de gasto real, no confundir crédito promocional con dinero pagado. AWS Free account plan para clientes nuevos elegibles no genera cargos hasta upgrade y termina por créditos agotados o plazo; acceso a servicios limitado. Confirmar plan real, saldo, región y elegibilidad por consola oficial si no hay API fiable. `aws sts get-caller-identity` no prueba gratuidad. Si cuenta Paid, organización que cambie plan, plan desconocido, crédito insuficiente o feature no elegible: bloquear despliegue sin autorización explícita. No actualizar plan ni usar prueba de pago. Budgets son alertas con retraso, no hard cap. No afirmar cero factura en cuenta Paid. Registrar evidencia sin IDs sensibles, no screenshots con credenciales.

## Recursos previstos
| Recurso | Función | Control inicial / riesgo |
|---|---|---|
| Lambda | API y static assets | 256 MB inicial, timeout 15-20s compatible con API, concurrencia reservada 2 si cuota lo admite; si no, documentar y reducir tráfico |
| API Gateway HTTP API | HTTPS same-origin | rate/burst por stage (ej. 2 RPS/5 burst API; ajustar rutas estáticas para UX), endpoint default, sin dominio personalizado |
| DynamoDB | sessions/snapshots/reports/shares | tabla única, provisionado 5 RCU/5 WCU sin autoscaling inicial si elegible y suficiente; si on-demand solo tras comprobar cobertura; TTL, no PITR/backups extras |
| CloudWatch | logs | retención 3 días, logs compactos, sin payload, no tracing/metrics pagadas extras |
| SSM Parameter Store | clave Etherscan | estándar SecureString con clave administrada AWS si elegible, sin Advanced, sin KMS custom |
| S3/CloudFormation | artefactos SAM/IaC | bucket privado, cifrado SSE-S3, no exposición pública, no replicación; limpiar artefactos propios cuando no necesarios |
| AWS Budgets | aviso | un budget sin acciones, si gratuito; correo usuario autorizado, no SNS adicional salvo necesidad |

Verificar los precios regionales y límites actuales antes de crear. Ejemplo de escenario, no cotización: 100 sesiones demo, 10-20 peticiones API por sesión, unos miles de solicitudes static; 50 sync de proveedor acotados, 7 días de uso, pocos MB. Estimar requests, GB-s Lambda (requests * duración s * memoria GB), lecturas/escrituras por item, storage, logs y salida de datos; considerar S3 artefactos y SSM. Registrar estimación, supuestos, free eligibility y margen; no confundir números con medición real. No usar EC2, NAT, VPC, RDS, EKS, WAF de pago, provisioned concurrency, Bedrock o dominios de pago. Evitar public API sin throttling y acceso anónimo ilimitado al proveedor real. Evitar test de carga en AWS.

## Preflight seguro y accesos
1. `aws --version`, `sam --version`, `gh --version`, `node --version`, `npm --version`, `codex --version`; usar runtime AWS soportado; no sudo/global install sin permiso.
2. Preferir perfil dedicado AWS con credenciales temporales/SSO/MFA, p.ej. `aws configure sso --profile credora` y `aws sso login --profile credora` solo si la cuenta usa IAM Identity Center. Alternativa: perfil temporal por mecanismo autorizado. No pedir root ni llave permanente. Exportar `AWS_PROFILE=credora` y `AWS_REGION=us-east-1` únicamente tras verificar región disponible y autorizada.
3. `aws sts get-caller-identity --profile credora` y confirmar cuenta con usuario; no publicar account ID completo. Revisar free plan/credits y permisos; solicitar acceso acotado para CloudFormation, Lambda, HTTP API, DynamoDB, logs, S3 artefactos, IAM role/passrole restringido y SSM exacto. Si necesita creación de roles, mostrar recursos y políticas antes de pedir autorización. No AdministratorAccess como solución por defecto. Rol runtime distinto: solo tabla exacta, log group exacto, parámetro exacto (y decrypt necesario acotado); sin IAM mutation, S3 list-all, billing ni acceso a otras tablas.
4. Clave Etherscan gratuita: usuario crea e ingresa por consola SSM SecureString estándar con nombre `/credora/hackathon/etherscan-api-key` en la región seleccionada, o script local que lea de tty sin eco y llame SDK sin imprimir valor. Codex no debe solicitar valor por chat, usarlo como argumento CLI registrado o guardarlo en SAM config. Lambda recibe solo nombre del parámetro, obtiene clave en runtime con cache limitada y nunca la retorna. Modo demo no requiere parámetro; live muestra no disponible si no configurado.
5. Autenticar GitHub `gh auth login` o SSH, verificar usuario y repositorio nuevo; sin push a org no autorizada. Sin secrets en GitHub Actions (CI local/runner gratuito elegible); despliegue manual reproducible desde terminal, OIDC solo P1 si permitido.

## Infraestructura como código y despliegue
Crear `infrastructure/template.yaml`, scripts build/deploy/smoke/cleanup y `.env.example` solo nombres placeholders. Empaquetar Vite dist dentro de Lambda artifact mediante script portable; `sam build` con esbuild o build Makefile comprobado. Verificar empaquetado assets y handler. CloudFormation crea Lambda, rol limitado, API routes/integration y stage, tabla TTL, log group y outputs. No salida secrets. Config `samconfig.toml` sin valores confidenciales. Stack nombre `credora-hackathon`, región y stage únicos. Usar change set preview; revisar recursos/costos y no ejecutar cambios inesperados. Comandos ilustrativos, ajustar a `sam deploy --help` y scripts implementados:

```bash
aws sts get-caller-identity --profile credora
npm ci
npm run check
npm run build
sam validate --lint --template-file infrastructure/template.yaml
sam build --template-file infrastructure/template.yaml
sam deploy --guided --profile credora --region us-east-1
# siguientes despliegues, desde directorio/config correctos:
sam build --template-file infrastructure/template.yaml
sam deploy --profile credora --region us-east-1
```

`--guided` puede crear bucket SAM y pedir IAM capability; no aceptar sin confirmar cuenta y recursos. No ejecutar ejemplos literalmente si config/artefacto no corresponde. Usar `--no-execute-changeset` cuando corresponda, verificar changeset antes de ejecutar. Ajustar la sesión SIWE a dominio exacto de URL HTTPS AWS (variable de configuración derivada de output, segunda actualización si necesaria). Probar `/api/health` y navegador público, reportes y persistencia. Registrar stack status, región, nombres sanitizados, fecha UTC, build SHA y logs mínimos. AWS real debe estar en ruta crítica, no solo icono en README.

## FinOps y ciclo de vida
Activar alertas Free Tier y AWS Budget sin acciones (si gratuito); umbral informativo bajo, p.ej. USD 1 de consumo bruto y aviso de forecast, distinguir créditos aplicados. Nunca garantizar corte inmediato. Throttling, concurrency, límites internos, TTL, sin cron, sin recursos activos innecesarios. Validar errores 429 con pruebas locales, no bombardear endpoint. Si plan/creditos se degradan, deshabilitar ruta real o despliegue conforme autorización, avisar. Mantener demo accesible durante evaluación si plan permite, fecha de revisión acordada después del 17/12/2026 y de cualquier evaluación adicional. No destruir antes de evaluación ni automáticamente. Preparar cleanup scoped por stack con confirmación del usuario (`sam delete` solo stack propio, verificar bucket/SSM/logs/tabla residual, no eliminar buckets compartidos). Revisar facturación posterior; la eliminación no borra costos ya devengados.
