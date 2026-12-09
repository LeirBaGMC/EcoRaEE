# Estado del proyecto EcoRAEE Cloud

Fecha: 8 de diciembre de 2026. Regla: aqui solo se escribe lo verificado. Lo demas va como pendiente.

## Verificado
- Frontend React 18 + Vite, 13 paginas. 43 pruebas del frontend pasan y la compilacion funciona.
- Backend FastAPI + SQLAlchemy + pyodbc sobre SQL Server. **173 pruebas unitarias pasan** (se ejecutaron el 8 dic).
- El backend esta partido en 3 servicios en el codigo (identidad, operaciones, evidencias) y una prueba confirma que juntos exponen las mismas 48 rutas que el monolito.
- CI en GitHub Actions: pruebas y build, sin despliegue.

## Visto en capturas del equipo (no verificado por Claude)
- La app respondia en una URL de CloudFront y habia una evidencia subida a S3 ("Prueba de almacenamiento S3 - recepcion AWS"). Eso fue para un video; **el estado actual de AWS debe confirmarse**.

## NO verificado todavia
- La imagen Docker no se ha construido (no habia motor de Docker donde se escribio).
- Nada de ECR, ECS, ALB por rutas, SNS/SQS, IAM completo, CloudWatch (alarmas, dashboard), Auto Scaling, backups, presupuesto: sin evidencia en el repo.
- El adaptador S3 tiene prueba con Stubber; falta probarlo contra un bucket real.

## Pendiente (en orden)
1. Inventario real de AWS (comandos en `mds/PROMPT_MAESTRO_AWS.md`, seccion 22). No compartir claves en el chat.
2. Construir las 3 imagenes y probarlas.
3. SNS/SQS con outbox y worker.
4. Terraform: ECR, ECS Fargate, ALB, IAM, red.
5. IAM con usuarios, grupos, roles y politicas + prueba "permitido y denegado".
6. CloudWatch, alarmas, presupuesto, backups.
7. Catalogo de marca/modelo, `uuid_publico`, selector de evidencias.
8. Diagrama de Lucid actualizado a lo realmente desplegado. Guion de defensa y ensayo.

## Riesgos
- Tiempo: video el 13 dic, defensa el 16 dic.
- Costos: Fargate, ALB y NAT Gateway cobran por hora. Apagar todo al terminar.
- Defensa: cada integrante debe poder explicar su parte.

## Actualizacion 8 dic (tarde)
- Cuenta AWS elegida: la del usuario IAM `Claudio`, `us-east-1`. Inventario de solo lectura: **no hay ningun recurso de EcoRAEE** (lo que hay es de otros proyectos). Presupuesto existente en esa cuenta: 10 USD/mes (`sgm-mensual`).
- Frontend: la API acepta la ruta relativa `/api` (mismo dominio que CloudFront). 46 pruebas del frontend pasan.
- Terraform completo en `deploy/terraform/` (se agregaron alb, iam, ecs, sns_sqs, monitoring, outputs). **No validado**: Terraform no esta instalado.
- Rama de trabajo: `feature/microservicios-aws` (sin push).
- Proximo paso: instalar Terraform, `validate`, `plan`, y confirmar el presupuesto (estimado 20-25 USD del 10 al 16 dic) antes de `apply`.

## Actualizacion 9 dic: primer despliegue en AWS (verificado)
- `terraform apply` en la cuenta de Claudio (`us-east-1`): 109 recursos. Estado local en `deploy/terraform/terraform.tfstate` (no se sube).
- URL publica: https://d24q24oydlbsfb.cloudfront.net (frontend 200, rutas SPA 200).
- ECS Fargate: `identidad`, `operaciones`, `evidencias` con 1 tarea cada uno, despliegue COMPLETED. Imagenes `8ba8c45` en ECR.
- RDS SQL Server Express privado: esquema cargado con la tarea `ecoraee-demo-migracion` (15 lotes) y usuario `admin` creado.
- Probado por CloudFront: `/api/health/ready` = listo (BD alcanzable), login de `admin` y `/auth/me` OK, peticion sin token rechazada, ALB directo sin respuesta (solo acepta CloudFront).
- Clave de `admin`: `aws secretsmanager get-secret-value --secret-id ecoraee-demo/admin-clave` (no se escribe en ningun archivo).
- Pendiente: subir una evidencia real a S3 desde la app, correo de alertas, outbox + worker SNS/SQS, usuarios IAM del equipo, docs/* y guion de defensa.

## Actualizacion 9 dic (tarde): eventos, recuperacion e IAM (verificado)
- Transactional Outbox real: `device.registered` se guarda en `evento_outbox` en la misma transaccion; worker ECS `worker-eventos` lo publica en SNS y consume SQS de forma idempotente (`evento_procesado`). Probado de punta a punta en AWS, con duplicado y DLQ.
- `X-Correlation-ID` en todas las respuestas y en los eventos; logs JSON del worker.
- Recuperacion: tarea de `operaciones` detenida y reemplazada en ~90 s.
- IAM: minimo privilegio comprobado con el simulador (ver `docs/security/iam-matrix.md`).
- Imagenes desplegadas: `7175bcb`. 186 pruebas unitarias pasan.
- Pendiente: usuarios IAM reales del equipo, correo de alertas, documentos de defensa (rubrica, skills, costos, DR, guion), diagramas.

## Actualizacion 9 dic: un Dockerfile por microservicio (verificado)
- `backend/microservicios/{identidad,operaciones,evidencias,worker-eventos}/Dockerfile`, contexto `backend/`. Se elimino el Dockerfile unico con build-arg.
- 4 repositorios ECR (`ecoraee/identidad`, `ecoraee/operaciones`, `ecoraee/evidencias`, `ecoraee/worker-eventos`), imagenes `5bf8561`.
- 4 servicios ECS desplegados con su propia imagen; `/api/health/ready` = listo y flujo de eventos probado de nuevo (correlationId `demo-dockerfiles-02`).

## Actualizacion 9 dic: despliegue continuo por servicio
- Implementado: `.github/workflows/deploy.yml` (detecta servicios cambiados, construye, sube a ECR y actualiza solo esos servicios ECS) y rol OIDC `ecoraee-demo-github-despliegue` (`deploy/terraform/github.tf`), creado en AWS.
- Verificado con `iam simulate-principal-policy`: permite `ecs:UpdateService` en los servicios del cluster y `ecr:PutImage` en sus repositorios; niega otros clusters, `ecs:DeleteService` y S3.
- Verificado: ejecucion 48320152812 desplego solo `evidencias` (revision 3 → 4); los otros 3 servicios no cambiaron. Ver D-01 en docs/pruebas/resultados-2026-12-09.md.
