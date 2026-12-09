# EcoRAEE Cloud

Trazabilidad de residuos de aparatos eléctricos y electrónicos (RAEE): registro de dispositivos, recepción, evaluación técnica, lotes, movimientos entre centros, tratamiento, cierre y evidencias, desplegado en AWS con microservicios.

Proyecto integrador de **Arquitectura en la Nube para Tecnologías de la Información** (UIDE), Grupo 8: Gabriel Minda, Katty Yautibug, Katalina Jaramillo.

**Aplicación desplegada:** https://d24q24oydlbsfb.cloudfront.net

**¿Recién llegas?** Lee [CONTEXTO.md](CONTEXTO.md): historia, arquitectura, infraestructura en AWS, cómo trabajar, pendientes e índice de toda la documentación. Lo que falta está en [docs/PENDIENTES.md](docs/PENDIENTES.md).

## Arquitectura (Alternativa A: microservicios en Amazon ECS con Fargate)

```
Usuario ──HTTPS──> CloudFront ─┬─ /       → S3 (frontend React, privado con OAC)
                               └─ /api/*  → Application Load Balancer (reglas por ruta)
                                              ├─ identidad    (ECS Fargate)
                                              ├─ operaciones  (ECS Fargate) ── escribe eventos en el outbox
                                              └─ evidencias   (ECS Fargate) ── S3 evidencias (rol IAM)
                                                     │
                                        RDS SQL Server Express (subred privada, cifrado, respaldos 7 días)
                                                     │
              worker-eventos (ECS Fargate): outbox → SNS → SQS (+ DLQ) → registro idempotente
              CloudWatch: logs, alarmas, dashboard · Secrets Manager · AWS Budgets · IAM mínimo privilegio
```

| Microservicio | Responsabilidad | Rutas |
|---|---|---|
| `identidad` | Login, usuarios, organizaciones, centros, catálogos, auditoría | `/auth`, `/usuarios`, `/organizaciones`, `/centros`, `/conexiones`, `/catalogos`, `/auditoria`, `/consultas` |
| `operaciones` | Dispositivos, lotes, recepciones, movimientos, tratamiento, asignación y cierre | `/dispositivos`, `/lotes`, `/solicitudes`, `/recepciones`, `/movimientos`, `/tratamientos`, `/asignaciones`, `/cierres` |
| `evidencias` | Archivos en S3, flujo máximo, indicadores y alertas | `/evidencias`, `/escenarios`, `/indicadores`, `/alertas` |
| `worker-eventos` | Publica el outbox en SNS y consume SQS (sin puerto) | — |

Decisiones y su justificación: [mds/DECISIONES_ARQUITECTURA.md](mds/DECISIONES_ARQUITECTURA.md).

## Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `backend/app/` | Código FastAPI compartido (dominio, servicios, API) |
| `backend/app/servicios/` | Punto de entrada de cada microservicio |
| `backend/microservicios/<servicio>/Dockerfile` | Un Dockerfile por microservicio |
| `backend/app/eventos/`, `backend/app/worker.py` | Transactional Outbox, correlación y worker SNS/SQS |
| `backend/migraciones/` | Migraciones SQL idempotentes |
| `frontend/` | Aplicación React + Vite |
| `deploy/terraform/` | Infraestructura como código (VPC, ECS, ECR, ALB, RDS, S3, CloudFront, IAM, SNS/SQS, CloudWatch) |
| `docs/` | Resultados de pruebas y matriz IAM |
| `mds/` | Documentación de entregas anteriores, contrato de API, trazabilidad |

## Desarrollo local

```powershell
cd backend
python -m venv .venv-windows
.\.venv-windows\Scripts\python.exe -m pip install -r requirements.txt
.\.venv-windows\Scripts\python.exe -m pytest tests -q
```

```powershell
cd frontend
npm ci
npm test
npm run dev
```

Guía completa del entorno local: [mds/README.md](mds/README.md). Para levantar los microservicios en contenedores: `docker compose up --build` (requiere `backend/.env`).

## Despliegue en AWS

Pasos, orden y apagado: [deploy/terraform/README.md](deploy/terraform/README.md). Resumen:

1. `terraform apply` crea la infraestructura (los valores reales van en `terraform.tfvars`, que no se sube).
2. Cada imagen se construye con su Dockerfile y se sube a su repositorio ECR, por ejemplo:
   `docker build -f microservicios/operaciones/Dockerfile -t <ecr>/ecoraee/operaciones:<sha> .` (desde `backend/`).
3. La tarea `ecoraee-demo-migracion` carga el esquema y las migraciones en RDS.
4. El frontend se compila con `VITE_API_URL=/api` y se publica en S3 detrás de CloudFront.
5. Al terminar la evaluación: `terraform destroy`.

Ningún secreto está en el repositorio: las contraseñas viven en AWS Secrets Manager y los contenedores usan roles IAM, no claves.

## Pruebas y evidencias

- Backend: 186 pruebas unitarias. Frontend: 46 pruebas. Se ejecutan en GitHub Actions en cada pull request.
- Pruebas de integración, eventos, recuperación y seguridad ejecutadas en AWS: [docs/pruebas/resultados-2026-12-09.md](docs/pruebas/resultados-2026-12-09.md).
- Usuarios, grupos, roles y políticas IAM: [docs/security/iam-matrix.md](docs/security/iam-matrix.md).
- Estado actualizado del proyecto: [PROJECT_STATUS.md](PROJECT_STATUS.md).
