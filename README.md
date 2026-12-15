# Credora Passport

Una trabajadora independiente que cobra en USDC puede compartir un resumen de su actividad sin entregar todo el historial de su billetera. Credora Passport reúne 90 días de transferencias en Ethereum y permite al titular elegir quién consulta el reporte y cuándo vence el acceso. La categoría del proyecto es **Impacto social**. La utilidad para titulares y receptores sigue pendiente de validación con usuarios.

**[Ver o descargar el video de la demo (3 min 28 s)](https://raw.githubusercontent.com/pololi15/credora-passport/main/entrega/credora-passport.mp4)** · [Guion sincronizado](docs/GUION.md) · [Resultados de las pruebas](docs/evidence/VALIDACION.md)

En el minuto **1:17** el titular autoriza compartir los totales durante seis horas. En **1:33** el receptor abre el reporte en otra sesión. En **1:47** el titular revoca el enlace y en **1:57** el receptor vuelve a consultarlo. La grabación usa datos sintéticos, narración artificial y subtítulos en español.

### Qué se puede probar hoy

| Recorrido | Estado verificado |
|---|---|
| Demo sin wallet | Funciona localmente. Permite crear, compartir, verificar, revocar y borrar un reporte. |
| Consulta real | El backend local verificó una firma Ethereum y consultó Etherscan V2. Una prueba sobre un pool público observó 291 eventos USDC en tres páginas y marcó la cobertura como parcial. |
| Infraestructura AWS | Las plantillas SAM y el artefacto Lambda se validaron localmente. La prueba con DynamoDB Local completó 15 solicitudes. El despliegue público en AWS está pendiente. |

![Inicio de Credora Passport en español](docs/evidence/screens/desktop-inicio.png)

## Ejecutar

Requisitos de desarrollo: Node.js 24 LTS, npm, Git y Chromium para las pruebas de navegador. En una terminal:

```bash
git clone https://github.com/pololi15/credora-passport.git
cd credora-passport
npm ci
npm run build
npm start
```

Abre **http://127.0.0.1:4173**. Elige **Probar demo**, abre el panel y genera un reporte. Para comprobar el control de acceso, autoriza la vista agregada, crea un enlace, ábrelo en otra sesión de navegador, revócalo desde el reporte original y vuelve a verificarlo. El servidor de desarrollo escucha en loopback. Sus datos duran hasta que termine el proceso.

Para el modo real local, configura `ETHERSCAN_API_KEY` en el entorno del proceso mediante un gestor seguro. Usa el plan gratuito de Etherscan y una wallet EOA en Ethereum mainnet. La firma de inicio de sesión se realiza en la wallet y no consume gas. En AWS el backend lee la clave de SSM. La demo sintética funciona independientemente del proveedor.

## Cómo interpretar el reporte

- **Entradas y salidas** suman eventos USDC del contrato autorizado. **Neto** es su diferencia durante la ventana. Un autoenvío exacto se cuenta aparte. El cálculo opera con enteros y conserva seis decimales.
- La ventana UTC incluye el límite inicial y excluye el final. La consulta tiene un máximo de tres páginas de cien eventos. Se descartan transferencias con menos de doce confirmaciones. Se informa si faltan confirmaciones, índices estables o páginas. Los periodos parciales quedan marcados.
- Una entrada puede ser un reembolso, una emisión o un traslado entre cuentas propias. Las cifras no establecen sueldo, patrimonio ni capacidad de pago. El efectivo, los exchanges y las demás redes quedan fuera de la consulta.
- La firma acredita control puntual de una dirección. El reporte agregado lleva fuente, periodo, cobertura y una huella SHA-256. Al abrirlo, el servidor recalcula esa huella. Esto permite detectar cambios respecto del valor almacenado. No constituye una certificación externa.
- El receptor ve totales y meses. Los tokens viajan en el fragmento del enlace y el servidor almacena su hash. Un enlace vence en un máximo de 24 horas. Revocarlo impide lecturas futuras. El receptor puede conservar una copia ya obtenida.

## Arquitectura

```mermaid
flowchart LR
    U[Navegador / wallet EOA] --> G[API Gateway HTTP API]
    R[Receptor con enlace] --> G
    G --> L[Lambda · React estático y API]
    L --> D[(DynamoDB · sesiones, actividad y reportes)]
    L --> S[SSM · clave del proveedor]
    L --> E[Etherscan V2 · Ethereum USDC]
    L --> C[CloudWatch Logs]
```

AWS SAM describe una única función y una tabla. La API y la web se sirven desde el mismo origen. En Lambda el adaptador usa DynamoDB tanto para el modo sintético como para el real. Los recursos de despliegue y sus límites se describen en el [runbook AWS](docs/AWS-RUNBOOK.md). La ejecución del diagrama en una cuenta real requiere los controles de plan, región, identidad y costo del proyecto. Los flujos completos se encuentran en la [especificación de arquitectura](docs/02-ARQUITECTURA.md).

## Verificar

```bash
npm run check
npx playwright install chromium
npm run test:e2e
npm audit --audit-level=high
npm run check:secrets
```

`check` ejecuta lint, formato, TypeScript, pruebas unitarias, pruebas de integración y build. El escaneo de secretos requiere Gitleaks. Con DynamoDB Local en loopback (puerto predeterminado 18937) ejecuta `npm run test:dynamo-local`. Crea una tabla efímera para probar dos instancias del backend y la elimina al terminar. Para una identidad EOA efímera, `npm run smoke:wallet` hace el recorrido de firma y consulta real usando el origen de `PUBLIC_ORIGIN` o el servidor local. Este último smoke requiere Etherscan configurado. Con una clave gratuita en el entorno, `npm run smoke:provider` comprueba actividad no vacía usando el pool público USDC/WETH de Uniswap V3 en Ethereum, sin persistir un reporte.

Pasaron 14 pruebas de dominio y proveedor, 26 de integración y 10 de navegador en escritorio y móvil. La cobertura de líneas del paquete de actividad fue del 96,73 %. [Matriz y ambientes](docs/evidence/VALIDACION.md) · [GitHub Actions](https://github.com/pololi15/credora-passport/actions/workflows/ci.yml).

## Proyecto y entrega

| Componente | Ubicación |
|---|---|
| Web React y Vite | [apps/web](apps/web) |
| API, sesiones, reportes y adaptadores | [apps/api](apps/api) |
| Contratos Zod | [packages/shared](packages/shared) |
| Cálculo de actividad y proveedor | [packages/activity](packages/activity) |
| Infraestructura y operaciones | [Plantillas SAM](infrastructure) · [Permisos de despliegue](infrastructure/permisos/LEEME.md) · [scripts](scripts) |
| Privacidad y retención | [SECURITY.md](SECURITY.md) |
| Reglas, historias y calidad | [producto](docs/01-PRODUCTO.md) · [Definition of Done](docs/07-CALIDAD.md) |
| Presentación | [guion](docs/GUION.md) · [ficha de entrega](docs/SUBMISSION.md) |

Trabajo desarrollado en este repositorio a partir de las especificaciones del participante, con asistencia de Codex. La ficha de entrega identifica los datos de equipo pendientes de confirmación. Las licencias de terceros figuran en sus paquetes npm y en los avisos incluidos por las herramientas de build. El propietario conserva la decisión sobre la licencia del proyecto.
