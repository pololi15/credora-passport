# Operación de la demo en AWS

La plantilla sirve la aplicación React y la API por un único dominio HTTPS de API Gateway. La Lambda obtiene el origen autorizado de la salida de CloudFormation. Una sesión demo recorre el mismo backend y la misma tabla que una sesión real, con propietario, datos y permisos independientes. El servidor de desarrollo escucha en `127.0.0.1:4173` y conserva su estado en memoria hasta que se detiene.

## Cuenta, permisos y facturación

La autorización económica es de USD 0 reales. Antes de aprovisionar, el titular identifica la cuenta y región autorizadas, comprueba en Billing la vigencia y saldo del plan Free, y revisa que los servicios y características utilizados estén habilitados en esa región. AWS cierra el plan Free al concluir su plazo o agotarse los créditos. Algunas acciones de la cuenta pueden convertirlo a Paid. Un presupuesto emite avisos con demora. El despliegue requiere un plan Free activo, crédito suficiente y continuidad prevista durante la evaluación. [Planes AWS](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) · [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

Utiliza una identidad temporal de despliegue con MFA y permisos acotados para gestionar los dos stacks de este proyecto. Necesita gestionar los recursos enumerados abajo, pasar el rol **solo** a Lambda, subir artefactos al bucket dedicado y leer el estado de Free Tier. El rol de ejecución generado solo tiene operaciones de DynamoDB sobre la tabla creada y escritura sobre su grupo de logs. Con `EnableProvider=true` se agrega `ssm:GetParameter` sobre el nombre exacto del parámetro. La clave administrada por AWS para SSM debe permitir el descifrado en la cuenta. Consulta en una terminal privada el estado del plan sin imprimir el ID. [AWS CLI Free Tier](https://docs.aws.amazon.com/cli/latest/reference/freetier/get-account-plan-state.html)

```bash
aws freetier get-account-plan-state --region us-east-1 \
  --query '{plan:accountPlanType,estado:accountPlanStatus,vence:accountPlanExpirationDate,saldo:accountPlanRemainingCredits}'
```

| Recurso previsto | Configuración y forma de consumo |
| --- | --- |
| API Gateway HTTP API | Una ruta por defecto, 5 peticiones/s y ráfaga de 12 solicitudes en el stage. Contabiliza las solicitudes y salida de datos de la web y de la API. |
| Lambda | Node.js 24, ARM64, 256 MB, timeout de 20 s, dos ejecuciones concurrentes reservadas. Duración facturable y número de peticiones dependen de uso real. |
| DynamoDB | Tabla con PK, SK, TTL y capacidad fija de 5 RCU y 5 WCU. Las lecturas consistentes y transacciones consumen capacidad. La vigencia se comprueba en cada operación. Se puede alcanzar la capacidad en ráfagas. |
| CloudWatch Logs | Retención de tres días, sin cuerpos ni direcciones en el código de la aplicación. Logs del runtime para diagnóstico. Sin métricas detalladas del stage. |
| IAM y CloudFormation | Un rol de ejecución y un permiso de invocación restringido a la API. Tags `Project=CredoraPassport` y `Environment=hackathon` en ambos stacks. |
| S3 | Bucket privado exclusivo de empaquetado, SSE-S3, propiedad del bucket, bloqueo de acceso público y expiración de objetos bajo `builds/` a los 30 días. |
| SSM y Etherscan | Opcionales para la ruta de datos reales. Parámetro Standard SecureString con clave administrada, leído al sincronizar y cacheado durante cinco minutos por entorno Lambda. Etherscan es un servicio externo. |

**Escenario de planificación, siete días.** Con 100 visitas y 20 solicitudes por visita se esperan 2 000 invocaciones. Si duran en promedio 0,25 s a 0,25 GB, sumarían 125 GB-s. La tabla provisionada durante 168 horas consumiría 840 RCU-h y 840 WCU-h de capacidad asignada. Suponiendo 0,5 MB transferidos por visita, el tráfico de respuesta sería de aproximadamente 50 MB. A esto se añaden almacenamiento y solicitudes del bucket, escrituras de logs y llamadas SSM/KMS. El uso efectivo y la aplicación de créditos deben verificarse en Billing. [Precios Lambda](https://aws.amazon.com/lambda/pricing/) · [Precios DynamoDB](https://aws.amazon.com/dynamodb/pricing/) · [Catálogo regional](https://aws.amazon.com/pricing/)

Si el servicio disponible para esa cuenta lo permite en forma gratuita, configura un aviso de Free Tier y un presupuesto informativo sin acciones para el correo autorizado. Comprueba su estado en Billing. Para reservar dos ejecuciones de Lambda, AWS debe permitir conservar la capacidad sin reservar requerida por la cuenta. Si esa cuota lo impide, documenta el límite observado y usa `RESERVED_CONCURRENCY=0` para omitir la reserva. Los controles de API Gateway, almacenamiento y operaciones por sesión siguen activos. [Concurrencia reservada](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html)

## Empaquetado y despliegue

Requiere Bash, jq, Git, Node.js 24+, npm, AWS CLI v2 y SAM CLI. En este entorno las herramientas descargadas localmente están en `.tools/aws-cli/aws/dist` y `.tools/sam-cli/dist`. Se pueden añadir al PATH del proceso. Las configuraciones de cuenta, sesión y región pertenecen a la terminal privada de despliegue.

```bash
npm ci
npm run check
sam validate --lint --template-file infrastructure/artifacts.yaml --region "$AWS_REGION"
sam validate --lint --template-file infrastructure/template.yaml --region "$AWS_REGION"
sam build --template-file infrastructure/template.yaml
```

La web se compila antes que el backend. El empaquetador copia los recursos públicos aprobados y escribe un manifiesto de rutas. La Lambda abre archivos por ese manifiesto y devuelve los bytes a API Gateway con `isBase64Encoded`. El formato 2.0 devuelve las cookies por separado. [Integración Lambda para HTTP API](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-lambda.html) · [Runtimes Lambda](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html)

1. Activa la sesión personal autorizada mediante el mecanismo local de MFA o SSO. Define `AWS_REGION`, el perfil si corresponde y `CREDORA_ACCOUNT_ID` en esa terminal. El script compara STS con el ID y descarta al usuario root. Evita compartir identificadores y transcripciones con credenciales.
2. Tras confirmar compatibilidad de recursos, plan y permiso IAM, establece `CREDORA_SERVICES_CONFIRMED=yes`. Si la lectura de Free Tier está denegada, verifica por consola que el plan Free está activo, su vigencia y su saldo, y establece `CREDORA_FREE_PLAN_CONFIRMED=console` únicamente después de esa verificación. Un resultado explícito de plan Paid o inactivo bloquea el script.
3. Para usar Etherscan, crea por consola el parámetro Standard SecureString `/credora/hackathon/etherscan-api-key` con una clave gratuita autorizada. Define `ENABLE_PROVIDER=true`. Por defecto la ruta real indica indisponibilidad al sincronizar y la demo funciona sin secreto.
4. Ejecuta los comandos siguientes en orden. `bootstrap` crea el stack `credora-hackathon-artifacts`. `preview` recompila, sube los artefactos y prepara un conjunto de cambios para el stack `credora-hackathon`. Revisa especialmente el rol, las operaciones Delete/Replace y los límites. `apply` ejecuta el conjunto revisado en la cuenta y región elegidas.

```bash
scripts/deploy.sh bootstrap
scripts/deploy.sh preview
scripts/deploy.sh apply
```

Guarda la salida pública HTTPS en `PUBLIC_ORIGIN` de la terminal. El smoke solicita el bundle JavaScript, crea una sesión demo, genera y vuelve a leer actividad y reporte, resuelve el enlace desde un cliente sin cookies, revoca, comprueba denegación, borra el reporte y sale. Devuelve el conteo al finalizar. Evita guardar o imprimir cookies y tokens.

```bash
npm run smoke:cloud
```

Valida además la URL en un navegador limpio, revisa el estado del stack e identifica su tabla y su función desde CloudFormation. Registra el SHA, fecha y resultados sanitizados en la evidencia de entrega. Valida el modo real mediante el smoke de firma y proveedor descrito en el README.

Para probar el artefacto sin crear un recurso en AWS, inicia DynamoDB Local en loopback, ejecuta el build y usa la prueba siguiente. Crea y elimina su propia tabla aleatoria. Cada solicitud carga una instancia fría del módulo Lambda con un evento de formato 2.0. La opción `--sam` selecciona el artefacto copiado por `sam build`. [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html)

```bash
LOCAL_DYNAMO_URL=http://127.0.0.1:8000 node scripts/smoke-lambda-local.mjs
```

## Retirada

Mantén la URL durante la evaluación si siguen vigentes el permiso de cuenta y el plan. Después de confirmar la retirada, revisa las etiquetas y los recursos de `credora-hackathon` y `credora-hackathon-artifacts` en la cuenta y región aprobadas. La eliminación destruye sesiones, actividad y reportes de la tabla. El script exige el mismo ID de cuenta y comprueba propiedad por etiqueta antes de actuar. Elimina primero el stack de aplicación, después el prefijo de builds de su bucket exclusivo y finalmente el stack del bucket.

```bash
scripts/cleanup.sh --delete-credora-hackathon
```

Verifica ambos stacks retirados y revisa el grupo de logs, la tabla, Lambda, HTTP API, rol y bucket en la región. El parámetro SSM y los avisos creados personalmente requieren revisión aparte. Elimina el parámetro solo con autorización de su titular. Verifica el consumo y los créditos después de la actualización de Billing y registra el costo observado en el cierre.
