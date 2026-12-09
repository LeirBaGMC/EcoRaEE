# Plan maestro EcoRAEE Cloud (Integrador Final)

Objetivo: app funcionando en AWS, demostrable en vivo el 16 dic 2026, apuntando a nivel "Se excede" en los 8 criterios (ver `mds/RUBRICA_Y_ENTREGAS.md`). Prompt completo en `mds/PROMPT_MAESTRO_AWS.md`. Decisiones en `mds/DECISIONES_ARQUITECTURA.md`. Estado real en `PROJECT_STATUS.md`.

| Dia | Foco |
|---|---|
| 8 dic | Auditoria del repo, decidir arquitectura, partir backend en 3 servicios (HECHO en codigo) |
| 9-10 dic | Imagenes Docker, ECR, ECS Fargate, ALB por rutas, frontend en S3 + CloudFront. Primer despliegue funcional |
| 11 dic | SNS/SQS con outbox y worker |
| 12 dic | IAM (minimo privilegio), evidencias privadas, backups |
| 13 dic | CloudWatch, alarmas, presupuesto. **Entrega del video (domingo 23:59)** |
| 14 dic | Pruebas de integracion, seguridad y recuperacion |
| 15 dic | Diagramas finales, guion de defensa, ensayo con todo el equipo |
| 16 dic | Verificar que sigue arriba, no hacer cambios de alto riesgo. Defensa. Luego `terraform destroy` |

Criterio de aceptacion de cada pieza: codigo hecho, pruebas ejecutadas, funciona integrado, evidencia guardada y se puede demostrar.
