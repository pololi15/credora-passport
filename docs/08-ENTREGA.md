# Entrega del hackathon y narrativa

Fuente: reglamento adjunto, actualizado 13/12/2026, §§3,7,9,13. Cierre 14/12 23:59 UTC-6; 15/12 01:59 Bolivia. Anuncio 17/12. Requisitos: trabajo original del periodo 11-14/12, AWS, repo GitHub público + README, demo pública funcional, video de máximo 5 minutos (excluyente), objetivos, componentes, demo y explicación AWS. Formulario oficial Código Facilito/Discord. No asumir permiso de desarrollo asistido por IA: no se prohíbe explícitamente en reglamento, pero consultar organización si hay duda; prohibidos automatismos que vulneren integridad. No inventar participantes o contribuciones; registrar solo integrantes reales. Ver fuentes.

## README público requerido
1. Nombre, problema, categoría e impacto esperado (sin cifras inventadas). Captura demo sintética.
2. URL demo pública observada y explicación de 2 modos; aviso no scoring, no crédito, firma sin gas.
3. Arquitectura Mermaid actualizada y responsabilidades AWS; SSM/CloudWatch/S3 si realmente usados; decisiones de costo. Diferenciar proveedor externo Etherscan y AWS. Estado verificado.
4. Setup reproducible (versiones, npm ci, env names sin secretos, local start, tests, SAM deploy y cleanup scoped); nunca valores secretos.
5. Metodología USDC, ventana, cobertura, limitaciones, integridad/hash, consentimientos, seguridad, privacidad, retención.
6. Tests y evidencia reales, SHA/build/CI, limitaciones y funciones no implementadas; licencia del proyecto elegida por propietario (si no autorizada, no afirmar licencia; incluir atribuciones de terceros y solicitar si esencial).
7. Créditos y equipo reales, documentación; demo sin exigir wallet para jurado.

## Presentación: objetivo 4:25, nunca superar 5:00
| Segmento | Duración objetivo | Qué mostrar |
|---|---:|---|
| Problema y propuesta | 0:00-0:35 | «No tener historial bancario no implica no tener actividad económica». Contexto y límites. |
| Solución y usuarios | 0:35-1:00 | Landing, dos modos, no mueve fondos ni decide créditos. |
| Demo en vivo/recording | 1:00-2:35 | Probar demo, dashboard, metodología y cobertura, generar reporte, compartir, abrir en contexto limpio, revocar y comprobar denegación. Etiquetar synthetic. Si real verificado, mostrar prueba segura sin exponer dirección personal. |
| AWS y calidad | 2:35-3:35 | Diagrama, Lambda/HTTP API/DynamoDB real, SAM, evidencia sanitizada de persistencia y CI/pruebas, límites de costo. Mostrar únicamente recursos usados. |
| Diferenciación e impacto | 3:35-4:10 | Evidencia agregada bajo consentimiento; no score opaco; retos futuros de identidad, normativa, validación con entidades. |
| Cierre | 4:10-4:25 | URL y repositorio, mensaje de inclusión. |

Grabar solo si herramienta disponible y permiso del usuario, con datos demo, sin secretos, sin suplantación. No confundir guion con video. Verificar duración final del archivo real (<5:00), audio legible y enlaces. Si Codex no puede grabar o subir, entregar guion exacto, recorrido y capturas; usuario realiza video/formulario. No automatizar envío a concurso ni usar sesión ajena. Nunca afirmar que video existe si solo hay guion.

## Matriz para el jurado
| Criterio reglamento | Peso | Evidencia objetivo (completar con datos observados) |
|---|---:|---|
| Uso AWS | 35% | IaC, stack y endpoints reales, persistencia, explicación roles, costo y controles |
| Impacto tecnológico | 25% | problema, utilidad, flujo titular/receptor, limitaciones |
| Innovación | 25% | control voluntario, métricas deterministas, cobertura y share revocable; no decir primero del mundo |
| Software y entregables | 15% | repo, URL, demo, video <5 min, tests y documentación |

## Archivo final `docs/SUBMISSION.md` (crear al completar)
- Categoría, nombre, descripción breve, integrantes reales por confirmar si faltan.
- Repo público URL, SHA remoto, URL demo y fecha/hora de verificación, video URL/archivo solo si existe.
- AWS usados realmente, región/stack sanitizados, plan/costo verificado o incertidumbre, estado de alertas.
- Resultados exactos de pruebas (pass/fail/skip, ambientes), link evidencia, lista P0/P1 y bloqueos.
- Estado video y formulario: preparado/pendiente/enviado solo con evidencia; instrucciones mínimas para usuario. No publicar token de acceso ni datos de wallet.

## Cierre
Probar URL de incógnito, repo visible sin sesión, README enlaces, prueba de share revocation, no secretos, SHA consistente. Dejar demo activa durante evaluación dentro del plan autorizado; preparar revisión y cleanup posterior, no borrar antes. Usuario debe conservar acceso y enviar formulario oficial antes del cierre; no asumir que un push equivale a entrega.
