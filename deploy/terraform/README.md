# Terraform de EcoRAEE Cloud

Estado: **escrito, no validado**. Falta instalar Terraform y correr `terraform fmt`, `validate` y `plan`.
Nada de esto se ha aplicado en AWS. Cuenta objetivo: la del usuario IAM `Claudio`, region `us-east-1`.

## Archivos
| Archivo | Contenido |
|---|---|
| `versions.tf`, `variables.tf` | Proveedores, etiquetas y variables |
| `network.tf`, `security.tf` | VPC propia, 2 subredes publicas y 2 privadas, sin NAT; SG CloudFront -> ALB -> tareas -> RDS |
| `ecr.tf` | 3 repositorios con escaneo y ciclo de vida |
| `datos.tf` | RDS SQL Server Express privado, secretos en Secrets Manager |
| `almacenamiento.tf` | Buckets privados de evidencias y frontend |
| `cloudfront.tf` | `/` al frontend (OAC), `/api/*` al ALB con header secreto |
| `alb.tf` | ALB, 3 Target Groups, reglas por ruta |
| `ecs.tf` | Cluster, task definitions, servicios Fargate, Auto Scaling por CPU |
| `iam.tf` | Rol de ejecucion, rol de tarea por servicio, grupos y politicas del equipo |
| `sns_sqs.tf` | Tema de eventos, cola de auditoria y DLQ |
| `monitoring.tf` | Alarmas, dashboard para la defensa, presupuesto |
| `outputs.tf` | URL publica y datos de referencia (sin secretos) |

## Orden de despliegue (solo con autorizacion del equipo: crea costos)
1. `cp terraform.tfvars.example terraform.tfvars` y completar.
2. `terraform init && terraform validate && terraform plan` y revisar costos.
3. `terraform apply -target=aws_ecr_repository.servicio` y subir las 3 imagenes con el SHA como etiqueta.
4. `terraform apply`.
5. Crear la base `ecoraee_cloud_entrega` y cargar el esquema (RDS no es publico: hace falta un camino de red temporal).
6. Compilar el frontend (`frontend/.env.production` ya trae `VITE_API_URL=/api`; en Git Bash no pasar `/api` por la linea de comandos porque lo convierte en una ruta de Windows), subirlo al bucket del frontend e invalidar CloudFront.
7. Probar `https://<cloudfront>/api/health/ready`.
8. Al terminar la evaluacion: `terraform destroy`.

## Notas
- El presupuesto filtra por la etiqueta `Proyecto`; hay que activarla como etiqueta de asignacion de costos en Billing.
- La suscripcion de correo de alertas exige confirmar el correo que manda AWS.
- `terraform.tfstate` guarda las contrasenas generadas: nunca subirlo.
- El worker SQS y el outbox aun no existen en el backend; la cola se crea pero nadie la consume todavia.

## Despliegue continuo por servicio (GitHub Actions)

`.github/workflows/deploy.yml` se ejecuta al hacer push a `main` con cambios en `backend/`:
1. Detecta que microservicios cambiaron (archivos propios de cada servicio; si cambia el codigo comun, todos).
2. Para cada uno: construye su Dockerfile, sube la imagen a su repositorio ECR con el commit como etiqueta, registra una nueva revision de su definicion de tarea y actualiza **solo ese servicio** ECS.
3. Tambien se puede lanzar a mano (Actions → "Desplegar microservicios en ECS" → Run workflow) eligiendo un servicio.

GitHub se autentica con OIDC contra el rol `ecoraee-demo-github-despliegue` (`github.tf`), que solo acepta la rama `main` de `LeirBaGMC/EcoRaEE` y solo puede subir a los 4 repositorios ECR y actualizar los 4 servicios del cluster. No hay claves de AWS en GitHub.

Terraform ignora la revision desplegada (`ignore_changes = [task_definition]`): la infraestructura la maneja Terraform y las versiones el workflow. Si se cambia una variable de entorno en Terraform, el siguiente despliegue del workflow (o uno manual) la aplica, porque parte de la ultima revision registrada.
