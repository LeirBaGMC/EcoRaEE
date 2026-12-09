# Contexto para Claude Code (continuar desde la compu de Katty)

> Documento historico del 8 dic 2026. El contexto vigente esta en [CONTEXTO.md](../../CONTEXTO.md) y el estado real en [PROJECT_STATUS.md](../../PROJECT_STATUS.md).

Léelo completo antes de tocar nada. Después revisa `mds/DECISIONES_ARQUITECTURA.md` y `deploy/README.md` del repo.

## 1. Quién es y cómo trabajar con ella

- Katty, estudiante de UIDE (Ingeniería en Sistemas de Información). Materia: **Arquitectura de la Nube** (profesor Darío Sebastián Cabezas Erazo), Grupo 8. Proyecto: **EcoRAEE Cloud** (trazabilidad de residuos electrónicos).
- Responde siempre en **español latino**, cálido y directo. Respuesta primero, explicación después.
- Es principiante en programación y en AWS. Siempre explícale **qué** hiciste, **por qué**, **dónde** (archivo y sección), **qué cambió** y **qué debe hacer ella después**. No le digas "agrega esto" sin decir dónde.
- Quiere **acción + explicación**, no solo consejos. Si una decisión cambia mucho el resultado, dale 2 o 3 opciones y recomienda una antes de ejecutar.
- Pocos emojis (uno al inicio y uno al final como máximo).

## 2. Fechas y qué se evalúa

| Entrega | Fecha límite | Peso |
|---|---|---|
| Video del proyecto, MP4, máx. 10 min | domingo 13 dic 2026, 23:59 | 1.5 pts |
| Integrador final: URL desplegada + defensa presencial en vivo | miércoles 16 dic 2026, 23:59 | 8 pts |

La rúbrica tiene 8 criterios de 1 punto. Se apunta al nivel **"Se excede"**.

## 3. Arquitectura decidida (ver ADR-01 a ADR-06 en `mds/`)

- **ADR-01:** ECS Fargate con 3 servicios construidos desde el mismo backend (`identidad`, `operaciones`, `evidencias`). Comparten una sola base SQL Server. **No es "Database per Service"**, y esa limitación se debe decir en la defensa.
- **ADR-02:** CloudFront. `/` va al frontend (S3 con OAC) y `/api/*` va a un ALB (se quita el prefijo `/api`). Reglas por ruta en el ALB, un Target Group por servicio, health check `/health/live`. No hay API Gateway.
- **ADR-03:** Terraform. Región y cuenta por confirmar (la variable `region` tiene `us-east-1` por defecto, hay que confirmarla con el equipo).
- **ADR-04:** SNS → SQS (con DLQ) → worker que escribe auditoría. Un Transactional Outbox real necesita una tabla outbox escrita en la misma transacción. Hoy solo está diseñado.
- **ADR-05:** se queda SQL Server (RDS for SQL Server Express).
- **ADR-06:** se mantiene el JWT propio con bcrypt. Cognito solo cambiaría `decode_token` y `get_current_actor` en `backend/app/security.py`.

Rutas por servicio:
- identidad: /auth, /usuarios, /organizaciones, /centros, /conexiones, /catalogos, /auditoria, /consultas
- operaciones: /dispositivos, /lotes, /solicitudes, /recepciones, /movimientos, /tratamientos, /asignaciones, /cierres
- evidencias: /evidencias, /escenarios, /indicadores, /alertas

Backend: un Dockerfile por microservicio en `backend/microservicios/<servicio>/Dockerfile` (identidad, operaciones, evidencias, worker-eventos), contexto `backend/`, puerto 8000, usuario uid 10001. Health: `/health`, `/health/live`, `/health/ready`.

Variables de entorno del backend: `ECORAEE_DB_URL`, `ECORAEE_JWT_SECRET` (mínimo 32 caracteres), `ECORAEE_STORAGE` (`local` o `s3`), `ECORAEE_S3_BUCKET`, `AWS_REGION`, `ECORAEE_S3_KMS_KEY_ID` (opcional), `ECORAEE_CORS_ORIGINS`, `ECORAEE_EVIDENCE_MAX_BYTES` y las del pool (`ECORAEE_DB_POOL_SIZE`, `ECORAEE_DB_MAX_OVERFLOW`, `ECORAEE_DB_POOL_TIMEOUT`, `ECORAEE_DB_POOL_RECYCLE`).

## 4. Estado del Terraform (carpeta `deploy/terraform/`, rama `feature/terraform-aws`)

**Estado: escrito, NO validado.** En el sandbox donde se escribió no había Terraform ni acceso al registro de proveedores. Nunca se corrió `terraform init`, `validate` ni `plan`. Tampoco se aplicó nada en AWS. Lo primero en tu compu es `terraform fmt` y `terraform validate`, y corregir lo que salga.

Archivos que YA existen:
- `versions.tf` (proveedores aws ~> 5.60 y random, `default_tags`)
- `variables.tf` (región, prefijo, servicios con sus rutas, tamaño de tareas, RDS, correo de alertas, presupuesto, CORS)
- `network.tf` (VPC, 2 subredes públicas, 2 privadas, sin NAT, endpoint de S3)
- `security.tf` (grupos de seguridad CloudFront → ALB → tareas → RDS, mínimo privilegio)
- `ecr.tf` (3 repos, escaneo al subir, tags inmutables, política de ciclo de vida)
- `datos.tf` (RDS sqlserver-ex, contraseñas aleatorias, secretos en Secrets Manager)
- `almacenamiento.tf` (buckets S3 de evidencias y frontend, privados, cifrados, solo HTTPS)
- `cloudfront.tf` (distribución, OAC, funciones para quitar `/api` y para SPA, header secreto `X-Origin-Verify`)

Archivos que FALTAN (ya referenciados por los de arriba, por eso hoy no valida):
1. `alb.tf`: recurso `aws_lb.principal` (lo usa `cloudfront.tf`), 3 Target Groups (puerto 8000, health `/health/live`), listener HTTP 80 con acción por defecto 403, y reglas por ruta. **Cuidado:** una regla de listener admite máximo 5 valores de condición en total, así que hay que partir las rutas en grupos de 4 más la condición del header `X-Origin-Verify`.
2. `iam.tf`: rol de ejecución de tareas (ECR, logs, leer los 2 secretos), un rol de tarea por servicio con permisos mínimos (el de `evidencias` accede al bucket de evidencias; los que publican eventos, a SNS), y grupos/políticas IAM del equipo (`var.usuarios_iam`).
3. `ecs.tf`: clúster, log groups con retención, 3 task definitions (Fargate, puerto 8000, secretos desde Secrets Manager, `ECORAEE_STORAGE=s3`), 3 servicios en subredes públicas con IP pública, autoscaling por CPU.
4. `sns_sqs.tf`: tema SNS, cola SQS con DLQ y su política (ADR-04).
5. `monitoring.tf`: alarmas de CloudWatch (5xx del ALB, hosts no saludables, CPU de RDS, mensajes en DLQ), tema SNS de alertas con `var.correo_alertas` y un AWS Budget.
6. `outputs.tf`: URL de CloudFront, DNS del ALB, URLs de los repos ECR, endpoint de RDS (sin secretos).
7. `terraform.tfvars.example` (sin valores reales), `.gitignore` (excluir `*.tfstate*`, `.terraform/`, `terraform.tfvars`) y `README.md` con el orden de despliegue.

Puntos a revisar al validar:
- `variables.tf`: la variable `usuarios_iam` está sin usar hasta que exista `iam.tf`.
- `almacenamiento.tf` y `cloudfront.tf` se referencian entre sí (la política del bucket del frontend usa el ARN de la distribución). Terraform lo resuelve, pero revisa que no marque ciclo.
- La URL de la base apunta a `ecoraee_cloud_entrega`. Esa base hay que **crearla y cargarla** dentro de RDS (scripts 01 al 06, más catálogos, del repo `backend/ecoraee_cloud_sqlserver.sql`). RDS la crea vacía y Terraform no la crea.
- Las tareas necesitan el driver `ODBC Driver 18 for SQL Server` dentro de la imagen. Confirmar que el `Dockerfile` lo trae.
- El tramo CloudFront → ALB va por HTTP (sin dominio propio no hay certificado). Está mitigado con la lista de prefijos de CloudFront y el header secreto. Esa limitación se declara en la defensa.

## 5. Orden de despliegue recomendado (cuando ella autorice)

1. `terraform init` y `terraform validate`.
2. `terraform plan` y revisar con ella costos y recursos antes de continuar.
3. Aplicar primero solo ECR (`-target`), construir y subir las 3 imágenes con el SHA del commit como etiqueta.
4. `terraform apply` del resto.
5. Cargar el esquema SQL en RDS (hace falta un camino de red hacia la base, que no es pública).
6. Publicar el frontend en el bucket y completar `config.js` con la URL de CloudFront.
7. Probar `/api/health/ready` por CloudFront.

## 6. Reglas de seguridad y costos

- **No ejecutes `terraform apply` ni crees recursos sin que Katty lo autorice en ese momento.** Diseñar y escribir no autoriza desplegar.
- Costos por hora: ALB, RDS y Fargate. Sin NAT a propósito. Sugerir `terraform destroy` al terminar las pruebas o la demo.
- El `terraform.tfstate` contiene las contraseñas generadas. No se sube a GitHub.
- Nunca imprimas secretos en pantalla ni en los outputs.
- Etiquetar como **diseñado / validado estáticamente / desplegado / probado** lo que realmente se logró. No inventar URLs ni capturas.

## 7. Cambios de producto pedidos (de `mds/DECISIONES_ARQUITECTURA.md`, sección "Cambios de producto pedidos por el equipo, 8 dic")

Este es mi entendimiento de "el cambio que piden para el entregable de cloud". **Katty no lo confirmó todavía, pregúntale.**

| Cambio | Estado |
|---|---|
| Auditoría sin JSON crudo | Hecho |
| Evidencias con ícono en vez del texto "Abrir" | Hecho |
| Evidencias: elegir el número de registro desde una lista en vez de escribirlo | **Pendiente.** El backend ya bloquea números de otras organizaciones, el cambio es de usabilidad y necesita endpoints de listado |
| Dispositivo con UUID autogenerado | **Decisión pendiente.** Propuesta: columna `uuid_publico` automática, conservando el número de serie como dato físico |
| Marca y modelo como catálogo | **Pendiente.** Tablas `marca` y `modelo` (FK a marca), columna en `dispositivo`, script SQL, backend y pruebas |

Regla importante: el catálogo marca/modelo **no va dentro de la entrega de la Fase 4 de Base de Datos** (esa ya está cerrada). Va como migración separada en el repo cloud, por ejemplo `12_catalogo_marca_modelo.sql`.

## 8. Otras cosas abiertas

- La región AWS, el número de cuenta y el presupuesto real **no están confirmados**. Pregúntaselos antes del primer `plan`.
- Un worker real para SQS no está implementado en el backend (solo diseño).
- Correr las pruebas del backend (`backend/tests`) antes de tocar el catálogo marca/modelo.
- Ramas del repo: `docs/contexto-aws` (commits 874f314 contexto, c1c50a2 auditoría legible e ícono, 4d57244 separar backend en 3 servicios) y `feature/terraform-aws` (esta).
