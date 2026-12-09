# Terraform de EcoRAEE Cloud

Estado: **aplicado y verificado en AWS** (9 dic 2026), cuenta del usuario IAM `Claudio`, region `us-east-1`. Estado de Terraform local (`terraform.tfstate`, no se sube). Contexto general: [CONTEXTO.md](../../CONTEXTO.md).

## Archivos
| Archivo | Contenido |
|---|---|
| `versions.tf`, `variables.tf` | Proveedores, etiquetas y variables |
| `network.tf`, `security.tf` | VPC propia, 2 subredes publicas y 2 privadas, sin NAT; SG CloudFront -> ALB -> tareas -> RDS |
| `ecr.tf` | 4 repositorios (identidad, operaciones, evidencias, worker-eventos) con escaneo y ciclo de vida |
| `datos.tf` | RDS SQL Server Express privado, secretos en Secrets Manager |
| `almacenamiento.tf` | Buckets privados de evidencias y frontend |
| `cloudfront.tf` | `/` al frontend (OAC), `/api/*` al ALB con header secreto |
| `alb.tf` | ALB, 3 Target Groups, reglas por ruta |
| `ecs.tf` | Cluster, task definitions, servicios Fargate, Auto Scaling por CPU |
| `iam.tf` | Rol de ejecucion, rol de tarea por servicio, grupos y politicas del equipo |
| `sns_sqs.tf` | Tema de eventos, cola de auditoria y DLQ |
| `monitoring.tf` | Alarmas, dashboard para la defensa, presupuesto |
| `github.tf` | Rol OIDC para que GitHub Actions despliegue sin claves |
| `outputs.tf` | URL publica y datos de referencia (sin secretos) |

## Orden de despliegue (solo con autorizacion del equipo: crea costos)
1. `cp terraform.tfvars.example terraform.tfvars` y completar.
2. `terraform init && terraform validate && terraform plan` y revisar costos.
3. `terraform apply -target=aws_ecr_repository.servicio -target=aws_ecr_repository.worker` y subir las 4 imagenes (una por Dockerfile en `backend/microservicios/`) con el SHA corto como etiqueta; poner ese SHA en `etiqueta_imagen`.
4. `terraform apply`.
5. Cargar el esquema: `aws ecs run-task` con la definicion `ecoraee-demo-migracion` (subredes publicas, SG `ecoraee-demo-tareas`). Crea la base `ecoraee_cloud`, aplica `migraciones/*.sql` y el usuario `admin` (clave en el secreto `ecoraee-demo/admin-clave`).
6. Compilar el frontend (`frontend/.env.production` ya trae `VITE_API_URL=/api`; en Git Bash no pasar `/api` por la linea de comandos porque lo convierte en una ruta de Windows), subirlo al bucket del frontend e invalidar CloudFront.
7. Probar `https://<cloudfront>/api/health/ready`.
8. Al terminar la evaluacion: `terraform destroy`.

## Notas
- El presupuesto filtra por la etiqueta `Proyecto`; hay que activarla como etiqueta de asignacion de costos en Billing.
- La suscripcion de correo de alertas exige confirmar el correo que manda AWS.
- `terraform.tfstate` guarda las contrasenas generadas: nunca subirlo.
- El outbox y el worker SNS/SQS estan implementados y desplegados (servicio `worker-eventos`).

## Despliegue continuo por servicio (GitHub Actions)

`.github/workflows/deploy.yml` se ejecuta al hacer push a `main` con cambios en backend, frontend o el workflow:
1. Detecta que microservicios cambiaron (archivos propios de cada servicio; si cambia el codigo comun, todos).
2. Para cada uno: construye su Dockerfile, sube la imagen a su repositorio ECR con el commit como etiqueta, registra una nueva revision de su definicion de tarea y actualiza **solo ese servicio** ECS.
3. Si hay cambios de frontend, ejecuta las pruebas, compila con `VITE_API_URL=/api`, publica los recursos en S3 y sube `index.html` al final. Espera a que CloudFront complete la invalidación. Si también cambió el backend, espera primero a que se despliegue.
4. Para publicar manualmente, selecciona Actions → "Desplegar EcoRAEE" → Run workflow → `frontend`. Antes del primer despliegue, aplica la política Terraform `aws_iam_role_policy.github_frontend` en la cuenta del proyecto.

GitHub se autentica con OIDC contra el rol `ecoraee-demo-github-despliegue` (`github.tf`), que solo acepta la rama `main` de `LeirBaGMC/EcoRaEE` y solo puede subir a los 4 repositorios ECR y actualizar los 4 servicios del cluster. No hay claves de AWS en GitHub.

Terraform ignora la revision desplegada (`ignore_changes = [task_definition]`): la infraestructura la maneja Terraform y las versiones el workflow. Si se cambia una variable de entorno en Terraform, el siguiente despliegue del workflow (o uno manual) la aplica, porque parte de la ultima revision registrada.
