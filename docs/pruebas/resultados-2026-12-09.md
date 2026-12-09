# Resultados de pruebas — 9 dic 2026

Entorno: AWS `us-east-1`, despliegue Terraform `ecoraee-demo`, imagenes `8ba8c45`.
URL: https://d24q24oydlbsfb.cloudfront.net

## Integracion dentro de AWS (RDS y S3 reales)
Suite `backend/tests_integracion` ejecutada como tarea Fargate `ecoraee-demo-pruebas` (imagen `pruebas-604b7ff`, rol de tarea de `evidencias`).

| ID | Descripcion | Esperado | Obtenido | Estado |
|---|---|---|---|---|
| INT-01 | Suite completa, 1.a ejecucion (base vacia) | 20 pasan | 19 pasan; `test_admin_lectura_global_sin_organizacion` supone datos previos | Observacion |
| INT-02 | Suite completa, 2.a ejecucion | 20 pasan | 20 pasan (87.8 s) | OK |
| INT-03 | Evidencias guardadas en S3 | Objetos en `evidencias/` | PDF en `ecoraee-g8-2026-evidencias/evidencias/2026/12/` | OK |

Evidencia: CloudWatch Logs `/ecs/ecoraee-demo/evidencias`, prefijo `pruebas`.

## Funcionales por la URL publica (navegador, usuario `admin`)
| ID | Pantalla / accion | Resultado |
|---|---|---|
| F-01 | Portada y rutas SPA | Cargan (200), sin errores en consola |
| F-02 | Inicio de sesion | OK (lo hizo la usuaria en el navegador) |
| F-03 | Usuarios | Lista organizaciones y roles desde RDS |
| F-04 | Organizaciones | 7 organizaciones listadas |
| F-05 | Indicadores, "Calcular ahora" | IND-01..06 con datos reales (29 dispositivos, 2 evidencias) |
| F-06 | Evidencias, movimiento #1, proposito Auditoria | Muestra la evidencia; descarga 200 `application/pdf` desde S3 |
| F-07 | Auditoria | Cambios legibles "campo: antes -> despues" |
| F-08 | Centros y conexiones | 14 centros listados |
| F-09 | `/api/health/ready` | `{"estado":"listo"}` (BD alcanzable) |

## Seguridad
| ID | Prueba | Esperado | Obtenido | Estado |
|---|---|---|---|---|
| S-01 | `/api/auth/me` sin token | 401 | 401 | OK |
| S-02 | Token falso | 401 | 401 | OK |
| S-03 | Login con clave incorrecta | 401 | 401 | OK |
| S-04 | Descargar evidencia sin token | 401 | 401 | OK |
| S-05 | Objeto de evidencias por URL publica de S3 | 403 | 403 | OK |
| S-06 | Bucket del frontend directo (sin CloudFront) | 403 | 403 | OK |
| S-07 | ALB directo desde internet | Sin respuesta | Sin respuesta (solo prefijos de CloudFront) | OK |
| S-08 | RDS | Privado, cifrado, respaldos | No publico, cifrado, 7 dias | OK |
| S-09 | HTTP | Redirige a HTTPS | 301 | OK |

## Pendiente de probar
- Subir una evidencia desde la pantalla con un rol operativo (el rol Administrador no sube archivos por diseno).
- Flujo SNS/SQS (outbox y worker aun no implementados).
- Recuperacion controlada (detener una tarea ECS y ver que se recrea).
- Prueba IAM "permitido y denegado" con usuarios del equipo.

## Eventos SNS/SQS con Transactional Outbox (imagenes `7175bcb`)
| ID | Prueba | Esperado | Obtenido | Estado |
|---|---|---|---|---|
| EV-01 | Registrar dispositivo (#45, `DSP-042FFD8F9ADB`) con `correlationId=demo-evento-sns-sqs-01` | Evento en outbox en la misma transaccion | Registrado | OK |
| EV-02 | Worker publica el outbox en SNS | `evento_publicado` | 12:57:20 UTC, mismo correlationId | OK |
| EV-03 | SNS entrega a SQS y el worker procesa | `evento_procesado` | 12:57:21 UTC (~5 s de punta a punta) | OK |
| EV-04 | Reenviar el MISMO evento a la cola (duplicado) | No se procesa dos veces, se borra | `evento_duplicado` | OK |
| EV-05 | Mensaje invalido | No se borra; reintentos y luego DLQ | `procesamiento_fallido` ("Evento sin eventId"); ver EV-06 | OK |
| EV-06 | Mensaje invalido termina en la DLQ tras 5 recepciones | 1 mensaje en `ecoraee-demo-auditoria-dlq` | 1 mensaje en la DLQ a las 13:03:56 UTC (enviado 12:58:23); dispara la alarma `ecoraee-demo-dlq-con-mensajes` | OK |

Evidencia: CloudWatch Logs `/ecs/ecoraee-demo/worker-eventos` (logs JSON con eventId y correlationId), tabla `evento_procesado`.

## Recuperacion
| ID | Prueba | Esperado | Obtenido | Estado |
|---|---|---|---|---|
| R-01 | Detener la tarea de `operaciones` (12:58:23 UTC) | ECS crea otra y el ALB la registra | Nueva tarea sana, servicio estable a las 12:59:50 (~90 s); `/api/health/ready` = listo | OK |

## IAM: permitido y denegado (simulador de politicas sobre los roles reales)
| Rol | Accion | Recurso | Resultado |
|---|---|---|---|
| tarea-evidencias | s3:PutObject | evidencias/* | allowed |
| tarea-evidencias | s3:PutObject | fuera del prefijo evidencias/ | implicitDeny |
| tarea-evidencias | sns:Publish | tema de eventos | implicitDeny |
| tarea-operaciones | s3:GetObject | evidencias/* | implicitDeny |
| tarea-identidad | s3:GetObject | evidencias/* | implicitDeny |
| tarea-worker-eventos | sns:Publish | tema de eventos | allowed |
| tarea-worker-eventos | s3:GetObject | evidencias/* | implicitDeny |
| tarea-worker-eventos | s3:DeleteBucket | bucket de evidencias | implicitDeny |

## D-01. Despliegue independiente de un microservicio (GitHub Actions)
- Cambio: `version="0.2.0"` solo en `backend/app/servicios/evidencias.py` (PR #2, fusionado en `main`).
- Ejecución `48320152812` del workflow "Desplegar microservicios en ECS": el job `detectar` eligió `["evidencias"]`; el job `desplegar (evidencias)` construyó, subió a ECR y actualizó el servicio en 3 min 40 s.
- Primer intento falló en la autenticación OIDC: CloudTrail mostró que GitHub envía el `sub` con IDs inmutables (`repo:LeirBaGMC@184887322/EcoRaEE@1469648795:ref:refs/heads/main`). Se agregó ese formato a la confianza del rol y el reintento fue exitoso.
- Revisiones después del despliegue: identidad `:3`, operaciones `:3`, **evidencias `:3` → `:4`**, worker-eventos `:2`. Solo cambió evidencias.
- `/api/health/ready` = `{"estado":"listo"}` después del despliegue.
- Resultado: **aprobado**.
