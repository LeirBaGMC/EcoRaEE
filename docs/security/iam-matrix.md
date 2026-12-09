# Matriz IAM de EcoRAEE Cloud (desplegada, 9 dic 2026)

Los roles de la aplicacion (GENERADOR, ADMINISTRADOR, ...) viven en la base de datos y NO son roles IAM.
Ningun contenedor tiene claves de AWS: cada tarea recibe credenciales temporales de su rol IAM.

## Roles (servicios)
| Rol IAM | Lo asume | Politicas | Permite |
|---|---|---|---|
| `ecoraee-demo-ejecucion-ecs` (execution role) | ECS, para arrancar tareas | AWS managed `AmazonECSTaskExecutionRolePolicy` + inline `leer-secretos-ecoraee` | Bajar imagenes de ECR, escribir logs, leer SOLO los 3 secretos de EcoRAEE |
| `ecoraee-demo-tarea-evidencias` (task role) | Codigo del servicio evidencias | Customer managed `ecoraee-demo-evidencias-s3` | Put/Get/Delete solo en `ecoraee-g8-2026-evidencias/evidencias/*` |
| `ecoraee-demo-tarea-operaciones` | Codigo de operaciones | ninguna | Nada en AWS (escribe eventos en el outbox de la BD) |
| `ecoraee-demo-tarea-identidad` | Codigo de identidad | ninguna | Nada en AWS |
| `ecoraee-demo-tarea-worker-eventos` | Worker de eventos | Customer managed `ecoraee-demo-publicar-eventos`, `ecoraee-demo-consumir-eventos` | `sns:Publish` en el tema de eventos; recibir/borrar en la cola de auditoria |

Trust policy de todos: `ecs-tasks.amazonaws.com`. Resource-based policies: bucket de evidencias (solo HTTPS), bucket del frontend (solo la distribucion de CloudFront), cola SQS (solo el tema SNS de EcoRAEE).

## Grupos (equipo)
| Grupo | Politicas | Para |
|---|---|---|
| `EcoRAEE-administradores` | AWS managed `PowerUserAccess` | Operar la infraestructura (sin administrar IAM) |
| `EcoRAEE-desarrolladores` | AWS managed `CloudWatchReadOnlyAccess` + customer managed `ecoraee-demo-desarrolladores` | Subir imagenes a los 3 repos ECR y redesplegar los servicios de EcoRAEE |
| `EcoRAEE-lectores` | AWS managed `ReadOnlyAccess` | Revisar sin cambiar nada |

## Usuarios (equipo, creados con Terraform `var.usuarios_iam`)
| Usuario IAM | Integrante | Grupo |
|---|---|---|
| `gabriel.minda` | Gabriel Minda | EcoRAEE-administradores |
| `katty.yautibug` | Katty Yautibug | EcoRAEE-desarrolladores |
| `katalina.jaramillo` | Katalina Jaramillo | EcoRAEE-lectores |

Sin contrasenas ni claves de acceso creadas por Terraform: cada integrante activa su acceso a la consola.

## Prueba permitido / denegado por usuario (simulador de politicas, 9 dic)
| Usuario | Accion | Resultado |
|---|---|---|
| gabriel.minda | ecs:UpdateService (operaciones) | allowed |
| gabriel.minda | iam:CreateUser | implicitDeny (PowerUser no administra IAM) |
| katty.yautibug | ecr:PutImage en `ecoraee/identidad` | allowed |
| katty.yautibug | ecr:PutImage en `sgm/nginx` (otro proyecto) | implicitDeny |
| katty.yautibug | ecs:UpdateService (operaciones) | allowed |
| katty.yautibug | rds:DeleteDBInstance | implicitDeny |
| katalina.jaramillo | s3:ListBucket (evidencias) | allowed |
| katalina.jaramillo | ecs:UpdateService | implicitDeny |
| katalina.jaramillo | s3:DeleteObject (evidencias) | implicitDeny |
Evidencia de minimo privilegio: `docs/pruebas/resultados-2026-12-09.md`, seccion IAM.
