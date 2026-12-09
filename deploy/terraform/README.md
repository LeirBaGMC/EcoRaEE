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
