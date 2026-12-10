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
Hecho y verificado (ver actualizaciones abajo): imagenes por microservicio, Terraform, SNS/SQS con outbox, IAM con permitido/denegado, CloudWatch y presupuesto, despliegue continuo por servicio.
1. Diagrama en Lucidchart con iconos oficiales de AWS, a partir de `docs/arquitectura/arquitectura-final.md`.
2. Guion del video (max. 10 min, los 3 integrantes). Entrega: 13 dic 23:59.
3. Usuario de la app con rol operativo para mostrar en vivo: registro de dispositivo, evento SNS/SQS y subida de evidencia a S3 desde la pantalla.
4. **Mejora de eventos (pospuesta por decision del equipo, 9 dic):** que el consumidor SQS genere un efecto visible en otro servicio. Propuesta: al recibir `device.registered`, crear una alerta/notificacion para el centro de acopio de la organizacion ("Nuevo dispositivo DSP-... pendiente de recepcion"), visible en Alertas (servicio `evidencias`). Hoy el worker solo registra el evento en `evento_procesado` y en los logs. Estimado: 1-2 h, con prueba e idempotencia.
5. Mejoras de entregas anteriores: catalogo de marca/modelo (migracion 13), `uuid_publico`, selector de registro en Evidencias.
6. Correo para alarmas y presupuesto (`correo_alertas`): pospuesto por el equipo (9 dic). Hoy las 6 alarmas publican en SNS sin suscriptor; tras configurarlo, confirmar el correo de AWS. Antes de la defensa vaciar la DLQ (mensaje de la prueba EV-06) para que `dlq-con-mensajes` vuelva a OK.
7. Documentos de defensa: matriz de rubrica, matriz de skills, costos, DR (RPO/RTO), guion de demo y preguntas.
8. Capturas de la consola de AWS (equipo) y activar consola para los 3 usuarios IAM.
9. Actualizar acciones de GitHub a versiones con Node 24 (avisos de deprecacion, no bloquean).
10. `terraform destroy` despues de la defensa del 16 dic.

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

## Revision de monitoreo 9 dic (Parte 4, verificado)
- 6 alarmas: 5 en OK; `ecoraee-demo-dlq-con-mensajes` en ALARM por 1 mensaje en la DLQ (mensaje invalido de la prueba EV-06, esperado).
- Logs Insights 24 h (filtro error/exception/5xx): worker-eventos 5 lineas, evidencias 1, correspondientes a las pruebas de fallo.
- CPU por servicio 24 h: promedio 1-2 %, maximo 67-68 % durante arranques/despliegues. Capacidad sobrada; Auto Scaling al 60 % (1 a 2 tareas).

## Actualizacion 10 dic: auditoria de flujo y validaciones
- Verificado: datos PRUEBA-FLUJO creados en produccion (4 organizaciones, 3 centros, 2 conexiones, 6 usuarios de un rol) y 3 dispositivos registrados por el generador. Detalle en docs/CONTINUIDAD_AUDITORIA.md.
- Implementado y probado en local (backend 195 pruebas, frontend 50, build OK), sin desplegar: validacion estricta de texto en front y back, zona referencial con las 65 parroquias del DMQ, debounce en buscadores.
- Diagrama Lucidchart de dos paginas creado (desplegada y futura); falta revision del equipo.
- Pendiente: desplegar backend y frontend juntos, continuar el flujo desde la solicitud de recoleccion y resolver los hallazgos abiertos (sesion, hora y legibilidad de Auditoria, confirmaciones).
