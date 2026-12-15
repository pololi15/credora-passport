# Fuentes y decisiones derivadas

## Fuente primaria proporcionada
`reglas.aws.cero.docx`, Reglamento de Participación Hackathon AWS desde Cero, actualización 13/12/2026. §3 calendario; §4-6 elegibilidad/registro/contribución; §7 originalidad, AWS y entregables; §9 evaluación; §13 integridad del concurso; §17 contacto. El material del usuario es la autoridad para requisitos del concurso. Los diseños, tiempos, stack, nombre, métricas y límites del prototipo son decisiones de planificación, no exigencias del docente/organizador ni pruebas de implementación. El reglamento no exige usar Bedrock ni una cantidad mínima específica de servicios más allá de AWS; sugiere al menos un servicio. No afirmar permiso IA explícito, verificar si duda por Discord/contacto oficial. Contacto reglamento: ayuda@codigofacilito.com.

## Referencias oficiales para comprobar antes de ejecutar
Consultadas durante planificación: AWS Billing Free Tier/planes y Budgets (riesgo de cargos y retraso de avisos), OpenAI guías de planes/AGENTS, Vercel condiciones Hobby (motivo de evitar dependencia). Las demás referencias son puntos de verificación para Codex, no confirmación de precios, cuotas ni compatibilidad de la cuenta del usuario.

- AWS Free Tier: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html
- AWS planes: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html
- AWS Budgets: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
- AWS precios: https://aws.amazon.com/pricing/ y https://aws.amazon.com/free/
- AWS SAM: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html
- Lambda: https://docs.aws.amazon.com/lambda/latest/dg/welcome.html
- HTTP API: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api.html
- DynamoDB TTL: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
- SSM SecureString: https://docs.aws.amazon.com/systems-manager/latest/userguide/sysman-paramstore-about.html
- Etherscan API: https://docs.etherscan.io/ (confirmar V2, tokentx, plan gratuito, paginación, logIndex y límites)
- Circle USDC contracts: https://developers.circle.com/stablecoins/usdc-contract-addresses
- EIP-4361 SIWE: https://eips.ethereum.org/EIPS/eip-4361
- RFC 8785 JSON canonicalization: https://www.rfc-editor.org/rfc/rfc8785
- Codex: https://developers.openai.com/codex/ ; https://developers.openai.com/cookbook/articles/codex_exec_plans
- Vercel Hobby: https://vercel.com/docs/plans/hobby y https://vercel.com/docs/limits/fair-use-guidelines
- Conventional Commits: https://www.conventionalcommits.org/en/v1.0.0/
- OWASP API Security: https://owasp.org/www-project-api-security/

No copiar texto extenso de fuentes. Registrar versiones y consultas relevantes en ADR, sin acceso a datos privados. Si reglas externas cambiaron, priorizar fuente oficial vigente y documentar impacto; no comprar servicios para salvar una incompatibilidad.
