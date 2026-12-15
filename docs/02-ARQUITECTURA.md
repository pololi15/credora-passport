# Arquitectura y ADR

## Decisión base (ADR-001)
Monorepo npm workspaces, React + Vite + TS, Tailwind y componentes accesibles (shadcn/ui si aporta), Recharts o gráficos ligeros, viem y siwe compatibles, Zod, AWS SDK v3, Node LTS disponible en Lambda (verificar runtime vigente), AWS SAM, Vitest, Playwright, GitHub Actions. Sin NestJS, contenedores, VPC, RDS, blockchain propia o proveedores de pago.

Para reducir cuentas y costos, **frontend estático empaquetado con Lambda y servido por HTTP API del mismo origen** en la demo. Es una adaptación al diseño Vercel anterior: evita las restricciones de uso no comercial de Hobby y un segundo proveedor. No es arquitectura óptima de alto tráfico. Si el tamaño/latencia/compatibilidad impiden esta opción, registrar ADR y evaluar AWS Amplify Hosting elegible o alojamiento estático gratuito permitido (sin activar un plan pago; Vercel Hobby solo si términos aplicables permiten este uso). Mantener API AWS obligatoria. No servir archivos arbitrarios desde disco.

```mermaid
flowchart LR
  U[Visitante / titular] -->|HTTPS| G[API Gateway HTTP API]
  A[Analista simulado] -->|HTTPS| G
  U <-->|Firma local SIWE| W[Wallet EOA]
  subgraph AWS[Cuenta AWS autorizada]
    G --> L[Lambda TypeScript]
    L --> F[React build empaquetado]
    L --> D[(DynamoDB)]
    L --> S[SSM SecureString si modo real]
    L --> C[CloudWatch logs mínimos]
  end
  L -->|HTTPS solo lectura| E[Etherscan V2]
  E --> B[Ethereum mainnet USDC]
  I[AWS SAM / CloudFormation] -. aprovisiona .-> AWS
```

Etherscan es un índice externo; su respuesta no equivale a verificación de un nodo propio. SSM solo para secreto del proveedor. S3 puede ser requerido por SAM para artefactos, no es almacenamiento funcional del producto. CloudWatch observabilidad. No añadir servicios por sumar puntos. Todos los recursos con tags de proyecto/entorno.

## Secuencias
```mermaid
sequenceDiagram
 participant U as Navegador
 participant W as Wallet
 participant L as Lambda
 participant D as DynamoDB
 participant E as Etherscan
 U->>L: POST /api/auth/challenge (address)
 L->>D: guardar nonce y vencimiento
 L-->>U: mensaje SIWE exacto
 U->>W: firmar mensaje (sin gas)
 W-->>U: firma
 U->>L: POST /api/auth/verify
 L->>L: verificar firma y campos esperados
 L->>D: consumir nonce atómicamente y crear sesión
 L-->>U: cookie segura
 U->>L: POST /api/activity/sync
 L->>E: consultar ERC20 USDC paginado y acotado
 E-->>L: transferencias o error explícito
 L->>L: normalizar, deduplicar, calcular
 L->>D: snapshot temporal
 L-->>U: actividad agregada y cobertura
 U->>L: POST /api/reports (snapshotId)
 L->>D: guardar reporte inmutable por API
 L-->>U: reportId + hash
```

```mermaid
sequenceDiagram
 participant U as Titular/demo
 participant L as Lambda
 participant D as DynamoDB
 participant A as Analista simulado
 U->>L: POST /api/reports/id/shares (consent)
 L->>D: guardar hash de token y expiración
 L-->>U: enlace con token en fragmento
 U-->>A: compartir voluntariamente
 A->>L: POST /api/share/resolve (token)
 L->>D: buscar hash; verificar reporte y vigencia
 L-->>A: snapshot agregado + integridad
 U->>L: DELETE /api/reports/id/shares/shareId
 L->>D: revocar acceso
 A->>L: POST /api/share/resolve
 L-->>A: 404 genérico
```

## Estructura objetivo
```text
apps/web/src/{app,features,components,lib}
apps/api/src/{domain,application,infrastructure,handlers}
packages/shared/src/{contracts,constants}
infrastructure/template.yaml
scripts/{build,deploy,smoke,cleanup,check-secrets}.*
tests/{integration,e2e,fixtures}
docs/{architecture,adr,evidence}/
.github/workflows/ci.yml
AGENTS.md PLANS.md README.md SECURITY.md .env.example .gitignore
```

API handler valida rutas/métodos, tamaño y tipos; llama casos de uso; errores tipados convertidos en HTTP. Dominio no depende de AWS ni React. Infra implementa `TransferProvider`, `PassportRepository`, `SessionRepository`, reloj/aleatoriedad inyectables cuando favorezca tests. Evitar clases ceremoniales. Frontend usa `/api` relativo, cliente tipado, estados y cancelación. Vite proxy local. API Gateway `$default` stage, rutas `/api/{proxy+}` y estáticas controladas; comprobar content-type, `isBase64Encoded` en recursos binarios, límites de payload, gzip si procede, fallback SPA solo para GET de rutas conocidas; API desconocida devuelve JSON 404. Assets hashed, cache largos solo para assets, no-store para HTML sensible/API. No directorios listables. Mantener bundle pequeño, sin recursos externos obligatorios.

## ADR iniciales
- 002: DynamoDB tabla única por simplicidad; accesos por clave, no scans en producción.
- 003: USDC Ethereum solo; unidades enteras; 90 días; no conversión fiat ni scoring.
- 004: firma SIWE EOA, cookie opaca y tokens compartidos hash; sin smart contracts.
- 005: fixtures sintéticas aisladas; AWS real también en demo, proveedor real sin fallback silencioso.
- 006: hash del snapshot no prueba on-chain ni firma institucional; no claims excesivos.
- 007: sin Bedrock P0; no dependencia IA dentro del producto. Añadir solo tras DoD P0 y control de costo.
