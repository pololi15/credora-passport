# Credora Passport — paquete maestro para Codex

**Versión 1.0 | 14 de diciembre de 2026 | Hackathon AWS desde Cero**

Este paquete contiene especificaciones y órdenes de trabajo, no una aplicación ya implementada. Extraer su contenido en un directorio nuevo y exclusivo. No usar un repositorio existente de Aethelyn ni reutilizar código previamente publicado como proyecto del concurso.

## Arranque

1. Extraer el ZIP en una carpeta vacía llamada `credora-passport`. `AGENTS.md`, `PROMPT-CODEX.md`, `PLANS.md` y `docs/` deben quedar directamente en la raíz.
2. Abrir una terminal en esa carpeta. Ejecutar `pwd`, `ls -la`, `codex --version`, `codex --help`. Si Codex no está instalado, seguir su instalación oficial; no introducir una API de pago para sustituir el acceso existente.
3. Ejecutar `codex` e iniciar sesión con la cuenta autorizada si hace falta. Pegar íntegramente `PROMPT-CODEX.md`. Alternativamente, si la versión instalada acepta un prompt posicional, `codex "$(cat PROMPT-CODEX.md)"`.
4. Mantener la sesión disponible para aprobaciones del entorno, autenticación o bloqueos. No usar flags que deshabiliten sandbox o aprobaciones. Codex debe trabajar sin consultas rutinarias; el usuario conserva control de los accesos.
5. Si se interrumpe: abrir Codex en el mismo directorio y pegar: «Lee AGENTS.md, PLANS.md, docs/STATUS.md y docs/DECISIONS.md; inspecciona git y retoma el primer criterio pendiente con evidencia. No repitas trabajo completado. Continúa hasta la definición de terminado».

## Mapa documental

| Archivo | Autoridad sobre |
|---|---|
| AGENTS.md | Conducta, autonomía, límites, ingeniería y permisos |
| PROMPT-CODEX.md | Orden de ejecución de extremo a extremo |
| PLANS.md | Secuencia, commits, controles y recuperación |
| docs/01-PRODUCTO.md | PRD, historias de usuario y alcance |
| docs/02-ARQUITECTURA.md | Diseño, diagramas, ADR y estructura |
| docs/03-API-DATOS.md | Contrato, persistencia, cálculo y trazabilidad |
| docs/04-UX.md | Diseño y flujos de demostración |
| docs/05-AWS-COSTOS.md | Infraestructura, accesos, presupuesto y despliegue |
| docs/06-SEGURIDAD.md | Modelo de amenazas, privacidad y seguridad |
| docs/07-CALIDAD.md | Pruebas, CI, clean code y aceptación |
| docs/08-ENTREGA.md | Evidencias, README, vídeo y entrega |
| docs/09-FUENTES.md | Reglamento y referencias técnicas |
| docs/STATUS.md / DECISIONS.md | Bitácora viva, inicialmente sin ejecución |

## Accesos que probablemente necesitarás

| Acceso | Qué hacer personalmente |
|---|---|
| Codex | Login con tu cuenta habilitada; no comprar créditos/API sin decidirlo |
| AWS | Verificar plan, región y créditos, iniciar sesión con identidad dedicada y MFA, autorizar permisos acotados |
| GitHub | Autenticar `gh auth login` o SSH y autorizar publicación de este repositorio nuevo |
| Etherscan | Crear una clave del plan gratuito; introducirla mediante un canal local seguro, nunca en el chat ni Git |
| Wallet | Opcional: firmar un mensaje de prueba con una wallet propia sin fondos; no entregar semilla ni clave privada |

El modo demo debe funcionar sin extensión de wallet ni datos personales; el modo real usa Ethereum mainnet solo lectura. Los datos sintéticos nunca se hacen pasar por reales. La verificación de una wallet real puede requerir tu firma; Codex puede probar automáticamente una wallet efímera sin fondos, generada para pruebas, sin enviarla a blockchain.

No se garantiza gasto cero en una cuenta AWS de pago. La política del paquete bloquea despliegue si no se comprueba una modalidad sin cargos reales; no hay autorización implícita para contratar servicios. El usuario debe confirmar el plan/creditos por consola si CLI no lo demuestra. La entrega al concurso y grabación pueden requerir intervención humana; Codex prepara guion, evidencia y paquete, no suplanta participantes ni declara una entrega inexistente.
