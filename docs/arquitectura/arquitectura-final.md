# EcoRAEE Cloud: arquitectura final (Proyecto Integrador IV)

Este documento responde la Parte 1 del Proyecto Integrador IV: actualizar el diseño de arquitectura desde la aplicación de la Parte II y el despliegue de la Parte III. Describe lo **implementado y verificado** en AWS (cuenta del equipo, región `us-east-1`). El diagrama con íconos oficiales de AWS se elabora en Lucidchart a partir de este documento (pendiente).

## 1. Evolución

| Etapa | Arquitectura | Limitación que se resolvió en la siguiente |
|---|---|---|
| Parte II (local) | Monolito FastAPI + React, SQL Server local, evidencias en disco | Sin nube, sin alta disponibilidad, archivos en el equipo |
| Parte III (MVP en AWS) | CloudFront → S3 (frontend); `/api` → una EC2 con Nginx + FastAPI → RDS SQL Server y S3 de evidencias. Despliegue manual. Guía: [mds/DESPLIEGUE_AWS_MVP.md](../../mds/DESPLIEGUE_AWS_MVP.md) | Un solo servidor (si cae, cae todo), sin escalado, despliegue manual, un solo bloque de código que se actualiza entero |
| **Parte IV (actual)** | **Microservicios en Amazon ECS con Fargate**, ALB, eventos SNS/SQS, infraestructura como código con Terraform, CI en GitHub Actions | Ver sección 9 (limitaciones aceptadas) |

Se eligió la **Alternativa A (microservicios en contenedores)** y no funciones sin servidor (Lambda), porque:
- el backend ya era FastAPI con conexiones ODBC a SQL Server; empaquetarlo en contenedores no obliga a reescribir el código;
- las conexiones a SQL Server desde Lambda requieren capas con el controlador ODBC y manejo de conexiones en frío;
- ECS permite actualizar y escalar cada servicio por separado, que es lo que pide el proyecto.

## 2. Módulos y su separación en servicios

Los 9 módulos de la Parte II se agruparon por **contexto de negocio** (lo que cambia junto, va junto):

| Módulo de la Parte II | Servicio | Motivo del agrupamiento |
|---|---|---|
| Autenticación (login, sesión) | `identidad` | Emite y valida el JWT que usan todos |
| Usuarios, roles y organizaciones | `identidad` | Datos maestros de quién puede hacer qué |
| Centros de acopio y conexiones logísticas | `identidad` | Datos maestros de la red, cambian poco |
| Auditoría y consultas | `identidad` | Lectura transversal para el administrador |
| Dispositivos, evaluaciones e historial | `operaciones` | Núcleo de la trazabilidad |
| Lotes y solicitudes | `operaciones` | Cambian el estado de los dispositivos en la misma transacción |
| Recepciones y movimientos | `operaciones` | Idem: un movimiento y su historial deben guardarse juntos |
| Ciclo final: tratamiento, asignación, cierre | `operaciones` | Idem |
| Evidencias, flujo máximo, indicadores, alertas | `evidencias` | Archivos en S3 y cálculos de análisis; carga distinta al resto |
| Eventos asíncronos | `worker-eventos` | Proceso en segundo plano, sin puerto |

Una prueba automática ([backend/tests/test_servicios.py](../../backend/tests/test_servicios.py)) comprueba que las 48 rutas (paths) de la aplicación original están repartidas entre los 3 servicios, sin repetirse.

**Por qué 3 servicios y no 9:** los módulos de `operaciones` comparten reglas y transacciones (una recepción cambia el estado del dispositivo y su historial en una sola operación). Separarlos obligaría a coordinar transacciones distribuidas (sagas) sin un beneficio real para la carga del proyecto. El enunciado pide al menos tres.

## 3. Responsabilidad de cada microservicio

| Servicio | Responsabilidad | Rutas públicas (`/api/...`) | Accede a |
|---|---|---|---|
| `identidad` | Autenticación JWT, usuarios y roles, organizaciones, centros, conexiones, catálogos, auditoría. También ejecuta la tarea de migración del esquema. | `/auth`, `/usuarios`, `/organizaciones`, `/centros`, `/conexiones`, `/catalogos`, `/auditoria`, `/consultas` | RDS |
| `operaciones` | Registro y evaluación de dispositivos, lotes, solicitudes, recepciones, movimientos, tratamiento, asignación y cierre. Escribe los eventos de negocio en el outbox. | `/dispositivos`, `/lotes`, `/solicitudes`, `/recepciones`, `/movimientos`, `/tratamientos`, `/asignaciones`, `/cierres` | RDS |
| `evidencias` | Carga y descarga de evidencias, flujo máximo (red logística), indicadores y alertas. | `/evidencias`, `/escenarios`, `/indicadores`, `/alertas` | RDS, S3 de evidencias |
| `worker-eventos` | Publica los eventos pendientes del outbox en SNS; consume la cola SQS y registra cada evento una sola vez. | (sin rutas) | RDS, SNS, SQS |

Cada servicio tiene:
- su propio Dockerfile (`backend/microservicios/<servicio>/Dockerfile`);
- su propio repositorio en Amazon ECR (`ecoraee/<servicio>`);
- su propio servicio y definición de tarea en ECS, con su propio rol IAM;
- sus propios logs en CloudWatch (`/ecs/ecoraee-demo/<servicio>`);
- su propio health check (`/health/live` y `/health/ready`).

Por eso se puede actualizar o escalar uno sin tocar los demás.

## 4. Comunicación entre componentes

**Síncrona (usuario → servicios):**

```
Navegador ──HTTPS──> CloudFront
                      ├─ /        → S3 frontend (privado, Origin Access Control)
                      └─ /api/*   → función CloudFront (quita /api) → ALB (puerto 80, encabezado secreto X-Origin-Verify)
                                      ├─ reglas por ruta → target group identidad   → tareas ECS
                                      ├─ reglas por ruta → target group operaciones → tareas ECS
                                      └─ reglas por ruta → target group evidencias  → tareas ECS
```

- El frontend y la API comparten el mismo dominio de CloudFront: no hay problemas de CORS y el navegador nunca ve el ALB.
- Las rutas que no pertenecen a ningún servicio reciben `403` en el ALB.
- Cada petición lleva un `X-Correlation-ID` (se genera si no viene) que aparece en la respuesta y en los logs.
- Los servicios **no se llaman entre sí por HTTP**: la autenticación se valida en cada servicio con el mismo secreto JWT, y los datos compartidos se leen de la base.

**Asíncrona (eventos de negocio), patrón Transactional Outbox:**

```
operaciones ──(misma transacción)──> tabla evento_outbox (RDS)
worker-eventos ──lee pendientes──> SNS ecoraee-demo-eventos ──> SQS ecoraee-demo-auditoria ──> worker-eventos
                                                                     └─ 5 fallos ──> SQS ecoraee-demo-auditoria-dlq
```

- El evento `device.registered` se guarda en la misma transacción que el dispositivo: si el registro falla, no hay evento; si SNS no responde, el evento sigue pendiente y se reintenta (hasta 5 veces, luego `FALLIDO`).
- El consumidor es idempotente: la tabla `evento_procesado` tiene como clave el `eventId`, así que un mensaje repetido se reconoce como duplicado.
- Los mensajes inválidos no se borran: después de 5 recepciones pasan a la cola de errores (DLQ).
- Formato del evento: `eventId`, `eventType`, `eventVersion`, `occurredAt`, `source`, `correlationId`, `payload`.

## 5. Servicios AWS utilizados

| Función | Servicio AWS |
|---|---|
| Red | VPC `10.20.0.0/16`, 2 subredes públicas y 2 privadas en 2 zonas de disponibilidad, Internet Gateway |
| Entrada y HTTPS | Amazon CloudFront (certificado del dominio `cloudfront.net`, redirección HTTP → HTTPS), CloudFront Functions |
| Frontend | Amazon S3 (privado, solo accesible desde CloudFront con OAC) |
| Balanceo | Application Load Balancer con reglas por ruta |
| Ejecución | Amazon ECS con AWS Fargate (4 servicios), Application Auto Scaling |
| Imágenes | Amazon ECR (4 repositorios, escaneo al subir, etiquetas inmutables) |
| Base de datos | Amazon RDS for SQL Server Express (`db.t3.micro`) |
| Archivos | Amazon S3 (bucket de evidencias, privado) |
| Mensajería | Amazon SNS (tema) y Amazon SQS (cola + DLQ) |
| Secretos | AWS Secrets Manager (URL de la base, secreto JWT, clave del administrador) |
| Identidad | AWS IAM (roles de tarea, rol de ejecución, grupos y usuarios del equipo) |
| Monitoreo | Amazon CloudWatch (logs, Container Insights, alarmas, dashboard `ecoraee-demo-defensa`) |
| Costos | AWS Budgets (30 USD mensuales) |
| Infraestructura como código | Terraform (`deploy/terraform/`) |
| Integración continua | GitHub Actions (pruebas y construcción de las 4 imágenes) |

## 6. Acceso a la base de datos y a los archivos

**Base de datos (RDS SQL Server):**
- En **subredes privadas**, sin acceso público, cifrada en reposo, respaldos automáticos de 7 días.
- Su grupo de seguridad solo acepta el puerto 1433 desde el grupo de seguridad de las tareas ECS.
- La cadena de conexión no está en el código ni en la imagen: ECS la inyecta desde Secrets Manager al iniciar la tarea.
- El esquema se carga con una tarea de migración (`ecoraee-demo-migracion`) que aplica `backend/migraciones/*.sql` de forma idempotente.
- Los 3 servicios comparten una sola instancia y un solo esquema (ver sección 9).

**Archivos (S3 de evidencias):**
- Bucket privado con bloqueo de acceso público y cifrado.
- Solo el rol de tarea de `evidencias` puede leer y escribir en él; los demás servicios no tienen permiso.
- El navegador nunca accede a S3 directamente: sube y descarga a través de la API, que valida el JWT y el permiso del rol de EcoRAEE antes de tocar el archivo.
- Las tareas usan su rol IAM, no claves de acceso.

## 7. Seguridad

| Capa | Mecanismo |
|---|---|
| Borde | Solo HTTPS hacia el usuario; HTTP redirige con 301 |
| ALB | Grupo de seguridad que solo acepta las IP de CloudFront (lista administrada de AWS) y encabezado secreto `X-Origin-Verify`; acceder directamente al ALB devuelve 403 |
| Tareas ECS | Solo aceptan el puerto 8000 desde el ALB; salida solo por 443 (servicios AWS) y 1433 (RDS) |
| Contenedores | Usuario sin privilegios (uid 10001), imagen mínima, escaneo de vulnerabilidades en ECR |
| Identidad de la app | JWT firmado con secreto en Secrets Manager; roles de EcoRAEE (Administrador, Generador, Operador de centro, etc.) controlados en el backend |
| IAM de AWS | Mínimo privilegio: un rol por servicio. Ejemplo: solo `evidencias` toca S3; solo `worker-eventos` publica en SNS y lee SQS. Verificado con `iam simulate-principal-policy` (permitido y denegado). Matriz: [docs/security/iam-matrix.md](../security/iam-matrix.md) |
| Equipo | Grupos IAM `administradores`, `desarrolladores` y `lectores`, un usuario por integrante |
| Secretos | Ninguno en el repositorio ni en las imágenes |

Los roles de EcoRAEE (usuarios de la aplicación) **no** son usuarios IAM: los usuarios de la app inician sesión con JWT; IAM solo controla qué pueden hacer los servicios y el equipo en AWS.

## 8. Escalabilidad y monitoreo

**Escalabilidad y disponibilidad:**
- Auto Scaling de cada servicio web por CPU al 60 % (de 1 a 2 tareas en la demo; el máximo se sube con una variable).
- El ALB reparte entre tareas en 2 zonas de disponibilidad y retira las que no pasan el health check.
- *Deployment circuit breaker*: si una versión nueva no arranca, ECS vuelve a la anterior.
- Prueba de recuperación: se detuvo una tarea a propósito y ECS la reemplazó en unos 90 segundos.
- La cola SQS absorbe picos de eventos sin afectar al usuario.

**Monitoreo:**
- Logs JSON por servicio en CloudWatch, con `correlationId` para seguir una petición o un evento de punta a punta.
- Container Insights: CPU, memoria y número de tareas por servicio.
- Alarmas: errores 5xx de los servicios en el ALB, destinos no saludables por servicio, CPU alta de RDS y mensajes en la DLQ.
- Dashboard `ecoraee-demo-defensa`.
- Presupuesto mensual de 30 USD con aviso.

Resultados de las pruebas en AWS: [docs/pruebas/resultados-2026-12-09.md](../pruebas/resultados-2026-12-09.md).

## 9. Limitaciones aceptadas y cómo evolucionaría

| Limitación actual (por costo) | Mejora si hubiera más presupuesto |
|---|---|
| RDS Single-AZ: si la zona falla, la base se detiene hasta restaurarla | RDS **Multi-AZ** (réplica en espera, conmutación automática) |
| Una base compartida por los 3 servicios | Primero, un **esquema y un usuario de base por servicio**, con permisos solo sobre sus tablas (sin costo extra). Bases separadas solo si los equipos o la carga lo justifican |
| Tareas ECS en subredes públicas con IP pública (sin NAT Gateway, protegidas por grupo de seguridad) | Tareas en subredes privadas con NAT Gateway o VPC endpoints |
| ALB en HTTP detrás de CloudFront | Dominio propio con certificado ACM y HTTPS también entre CloudFront y el ALB |
| Sin WAF | AWS WAF en CloudFront contra bots y ataques comunes |
| Estado de Terraform local | Estado remoto en S3 con bloqueo |

**Sobre "una base de datos por servicio":** separar en 3 instancias de RDS no mejora la arquitectura por sí solo. Triplica el costo, y los servicios necesitan datos de los otros (todos usan usuarios y organizaciones; las evidencias pertenecen a dispositivos), así que habría que copiar datos entre bases mediante eventos y aceptar que estén sincronizados con algo de retraso. Con más presupuesto, la prioridad sería la **disponibilidad** (Multi-AZ), y la independencia de datos se lograría primero con un esquema por servicio dentro de la misma instancia.
