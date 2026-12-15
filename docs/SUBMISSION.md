# Ficha de entrega · Credora Passport

**Categoría** Impacto social. **Enfoque secundario** Inteligencia de datos. **Descripción** Pasaporte de actividad USDC en Ethereum con control de wallet, agregación explicable y acceso temporal revocable. El jurado puede recorrer la demo sintética sin una wallet.

| Requisito | Estado y evidencia |
|---|---|
| Originalidad e integrantes | Directorio inicial con especificaciones, historial Git iniciado el 15/12 UTC (14/12 UTC−6). Desarrollo asistido por Codex. El participante debe confirmar los nombres y su registro. |
| Aplicación y metodología | Implementadas y probadas localmente. [Inicio y reproducción](../README.md), [capturas](evidence/screens/), [arquitectura](02-ARQUITECTURA.md). |
| AWS real · US-09 | STS verificó la identidad temporal de despliegue. AWS denegó la lectura del plan y la consulta de los stacks. El participante autorizó us-east-1. Quedan pendientes la verificación del plan Free, el saldo y los permisos de aprovisionamiento. La Lambda empaquetada funciona con DynamoDB Local. Pendientes despliegue, persistencia real y URL HTTPS. |
| Repositorio GitHub y CI | [Repositorio público](https://github.com/pololi15/credora-passport), verificado sin sesión el 15/12 a las 04:31 UTC. SHA remoto de la aplicación: f6371b63ba4d8602b0165d93a696ba8182c1f6b3. [CI aprobada en GitHub Actions](https://github.com/pololi15/credora-passport/actions/runs/49463689004). |
| Consulta real · US-03 | Etherscan V2 Free verificado el 15/12 a las 04:47 UTC desde el backend local. Firma EOA efímera y consulta al pool USDC/WETH con 291 eventos, cobertura parcial. El parámetro SSM y la verificación desplegada siguen pendientes. |
| Demo en video | [MP4 de la demo](../entrega/credora-passport.mp4) de **3:27,7**, 1280 × 784, con voz artificial y subtítulos en español. Muestra la demo local y la revocación en un contexto independiente. [Descarga pública](https://raw.githubusercontent.com/pololi15/credora-passport/main/entrega/credora-passport.mp4) · [Guion sincronizado](GUION.md). Formulario pendiente. |
| Costo y recursos | Recursos AWS creados en esta ejecución: **0**. El trabajo local no aprovisionó recursos ni generó consumo AWS del proyecto. Factura de la cuenta, créditos y alertas sin verificar. [Dimensionamiento, despliegue y retirada](AWS-RUNBOOK.md). |
| Plazo y entrega | Según el reglamento resumido por el participante: 15/12/2026 05:59 UTC (01:59 Bolivia). La convocatoria pública confirma los días del hackathon. El DOCX original no estaba en la carpeta. [Convocatoria](https://codigofacilito.com/aws) · [Fuentes](09-FUENTES.md). |

## Checklist del participante

- [x] Propuesta, categoría, alcance social y metodología identificados.
- [x] README, diagramas, comandos de prueba, capturas y guion preparados.
- [ ] Confirmar integrantes, inscripción y condiciones del equipo.
- [ ] Verificar AWS real, plan y región, URL HTTPS y flujo en ventana privada.
- [x] Publicar el repositorio y verificar el SHA de la aplicación local en el remoto.
- [x] Generar y verificar el MP4 inferior a cinco minutos.
- [ ] Enviar el formulario oficial con el repositorio y la URL del video.

Los resultados por criterio de aceptación están en la [matriz de pruebas](evidence/VALIDACION.md). Las funciones P1 de exportación y Bedrock quedaron fuera del MVP.
