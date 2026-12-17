# EcoRAEE Cloud: contexto completo del proyecto

Léelo primero si acabas de clonar el repositorio. Explica qué es el proyecto, cómo está construido, qué hay desplegado en AWS, cómo trabajar con él, qué falta y dónde está cada documento.

Última actualización: 11 de diciembre de 2026. El avance anterior de la auditoría con datos PRUEBA-FLUJO está en [docs/CONTINUIDAD_AUDITORIA.md](docs/CONTINUIDAD_AUDITORIA.md). Los resultados posteriores se resumen abajo.

---

## 1. Qué es

**EcoRAEE Cloud** es una aplicación web para la **trazabilidad de residuos de aparatos eléctricos y electrónicos (RAEE)**. Sigue cada dispositivo desde que lo registra quien lo genera hasta su cierre: recepción en un centro de acopio, evaluación técnica, agrupación en lotes, movimientos entre centros, tratamiento, asignación a un destino final y cierre, con evidencias (fotos y documentos) en cada etapa. También calcula el **flujo máximo** de la red logística (grafos con capacidades), indicadores y alertas.

**Contexto académico:**
- Materia: Arquitectura en la Nube para Tecnologías de la Información (UIDE). Profesor: Darío Sebastián Cabezas Erazo.
- Grupo 8: **Gabriel Minda**, **Katty Yautibug**, **Katalina Jaramillo**.
- Entregas:
  - **Proyecto Integrador IV:** video MP4 de máximo 10 minutos, martes 15 de diciembre de 2026 a las 23:59, según la consigna de Canvas compartida. Debe mostrar la aplicación y los servicios ejecutándose en AWS, la arquitectura, integración, seguridad, monitoreo y el aporte de cada integrante.
  - **Integrador Final:** URL desplegada y defensa presencial en vivo, miércoles 16 de diciembre de 2026, 8 puntos, rúbrica de 8 criterios.
- Detalle de la rúbrica: [mds/RUBRICA_Y_ENTREGAS.md](mds/RUBRICA_Y_ENTREGAS.md).

**Aplicación desplegada:** https://d24q24oydlbsfb.cloudfront.net. Solo funciona mientras la infraestructura de AWS esté encendida; ver la sección 8.

## Avance reciente

| Tema | Resultado y estado |
|---|---|
| Restablecimiento de contraseña | El administrador emite una contraseña temporal y la cuenta debe elegir una nueva al volver a entrar. El cambio se fusionó en el PR #16. Las capturas de prueba de `pf.escuela` muestran el cambio obligatorio registrado en Auditoría y el acceso posterior como entidad beneficiaria. |
| Entrega y trazabilidad | Las capturas muestran la entrega confirmada de la asignación #3 y el cierre #6 del Dell Latitude `DSP-2005054091F6`. El generador pudo consultar el historial del equipo cerrado y el sistema le mostró «Sin acceso» cuando abrió Auditoría. |
| Movimiento y alertas | En la prueba Acopio Norte → Taller Sur se generó una alerta por guía faltante. El usuario confirmó que, después de atenderla y adjuntar la guía, cerró el movimiento #20 y la alerta no volvió a aparecer. |
| Análisis de red y navegación | Los PR #17 y #18 quedaron fusionados e incluyen mejoras de navegación y del flujo de auditoría. El escenario #3 de Acopio Norte → Taller Sur registró dos ejecuciones auditadas, Edmonds–Karp y Ford–Fulkerson. Ambas dieron 20 UND y la misma huella de entrada. |
| Matemáticas Discretas | Sección React en **General** para los siete roles. Simula 20 rutas entre cinco puntos de la UIDE con Dijkstra y A* sobre un plano esquemático. Se verificó que ambos algoritmos coinciden en la distancia de todos los recorridos. El commit `09dfda4` se publicó en AWS y se verificó la versión servida por CloudFront. La comprobación de permisos por rol se hizo en pruebas locales. |
| Avisos de fallo | Los avisos del frontend muestran un mensaje genérico sin códigos HTTP ni detalles internos. Los códigos de respuesta se conservan en el cliente para gestionar la sesión y otros flujos. Pasaron 52 pruebas y la compilación. Commit `62b4ccc` subido y [PR #19](https://github.com/LeirBaGMC/EcoRaEE/pull/19) abierto. Despliegue de ese ajuste pendiente de verificación. |
| Video y defensa | Se prepararon diagramas y un recorrido de consola para explicar CloudFront, ALB, ECS/Fargate, ECR, RDS, VPC, SNS/SQS, IAM, Secrets Manager, CloudWatch, GitHub Actions y Terraform. AWS respondió `listo` en la comprobación previa a la grabación. Mantener el entorno disponible para la defensa del 16 de diciembre. Hay un recordatorio para revisar el apagado después de la defensa. |

### Arquitectura Empresarial — AEI-03

EcoRAEE también se usa como caso de transformación de la **Fundación ReCircuito**. El [informe AEI-03](docs/aei03/Grupo8_AEI03_EcoRAEE_v2.docx) resume el AS-IS, el TO-BE, las brechas y su priorización. Incluye el [roadmap de transformación](docs/aei03/D1_roadmap.mmd) y el [flujo de gobierno de cambios](docs/aei03/D2_gobierno_cambios.mmd), con revisión por impacto, decisiones de arquitectura y validación con evidencia.

El informe distingue el TO-BE de referencia de lo desplegado. El MVP usa CloudFront y ALB en lugar de API Gateway, JWT propio en lugar de Cognito y RDS Single-AZ con respaldos en lugar de Multi-AZ. Las diferencias quedan documentadas como brechas residuales.

## 2. Historia del proyecto

| Etapa | Qué se hizo | Documentos |
|---|---|---|
| Parte I y II (oct–nov 2026) | Backend FastAPI + SQL Server y frontend React, todo local. Reglas de negocio, permisos por rol, flujo máximo, auditorías y correcciones | `mds/CONTRATO_API.md`, `mds/TRAZABILIDAD.md`, `mds/CAMBIOS_Y_CORRECCIONES.md`, `mds/CORRECCIONES_*.md`, `mds/GUION_VIDEO_PARTE_II.md` |
| Parte III (20 nov 2026) | Diseño del MVP en AWS: una EC2 con Nginx + FastAPI, RDS, S3 y CloudFront, con despliegue manual | `mds/DESPLIEGUE_AWS_MVP.md`, `deploy/README.md`, `deploy/ec2/` |
| **Parte IV / Final (8–9 dic 2026)** | **Microservicios en ECS Fargate**, Terraform, eventos SNS/SQS, IAM de mínimo privilegio, CloudWatch, CI/CD con GitHub Actions | `docs/arquitectura/arquitectura-final.md`, `PROJECT_STATUS.md`, `docs/pruebas/`, `docs/security/` |

La arquitectura con EC2 de la Parte III **quedó reemplazada**. Sus archivos (`deploy/ec2/`, `deploy/README.md`, `deploy/nginx.conf`, `deploy/ecoraee.service`, `deploy/empaquetar_backend.py`) se conservan solo como historia.

## 3. Arquitectura actual

```
Usuario ──HTTPS──> CloudFront ─┬─ /       → S3 frontend (privado, OAC)
                               └─ /api/*  → función CloudFront (quita /api) → ALB (solo IP de CloudFront + encabezado secreto)
                                              ├─ identidad    (ECS Fargate)
                                              ├─ operaciones  (ECS Fargate) ── escribe eventos en el outbox
                                              └─ evidencias   (ECS Fargate) ── S3 evidencias
                                                     │
                                  RDS SQL Server Express (subred privada, cifrada, respaldos 7 días)
                                                     │
          worker-eventos (ECS Fargate): outbox → SNS → SQS (+ DLQ) → registro idempotente
          Secrets Manager · CloudWatch (logs, alarmas, dashboard) · AWS Budgets · IAM · ECR
          GitHub Actions: pruebas + despliegue por servicio con OIDC (sin claves)
```

| Microservicio | Responsabilidad | Rutas |
|---|---|---|
| `identidad` | Login (JWT), usuarios y roles, organizaciones, centros, conexiones, catálogos, auditoría. Ejecuta además la migración del esquema | `/auth`, `/usuarios`, `/organizaciones`, `/centros`, `/conexiones`, `/catalogos`, `/auditoria`, `/consultas` |
| `operaciones` | Dispositivos, evaluaciones, lotes, solicitudes, recepciones, movimientos, tratamiento, asignación, cierre. Escribe el evento `device.registered` | `/dispositivos`, `/lotes`, `/solicitudes`, `/recepciones`, `/movimientos`, `/tratamientos`, `/asignaciones`, `/cierres` |
| `evidencias` | Archivos en S3, flujo máximo, indicadores, alertas | `/evidencias`, `/escenarios`, `/indicadores`, `/alertas` |
| `worker-eventos` | Publica el outbox en SNS y consume SQS (sin puerto) | — |

**Decisiones clave** (justificación completa en [docs/arquitectura/arquitectura-final.md](docs/arquitectura/arquitectura-final.md) y [mds/DECISIONES_ARQUITECTURA.md](mds/DECISIONES_ARQUITECTURA.md)):
- **Alternativa A (contenedores) y no Lambda:** se reutiliza el backend FastAPI con ODBC sin reescribirlo.
- **3 servicios, no 9:** se agruparon los módulos que comparten transacciones.
- **Una sola base compartida.** No es "una base por servicio"; es una limitación aceptada por costo.
- **Sin API Gateway:** CloudFront y el ALB con reglas por ruta.
- **JWT propio, sin Cognito.**
- **Transactional Outbox:** el evento se guarda en la misma transacción que el dato.
- **Los roles de EcoRAEE no son roles IAM.** Los usuarios de la app (Administrador, Generador, Operador de centro, Técnico evaluador, Coordinador logístico, etc.) viven en la base de datos. IAM solo controla los servicios de AWS y al equipo.

## 4. Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `backend/app/` | Código FastAPI compartido: `api/` (rutas), `services/` (casos de uso), `domain/` (reglas y permisos), `persistence/`, `integrations/` (S3), `eventos/` (outbox y correlación), `fabrica.py` (crea cada app), `worker.py` |
| `backend/app/servicios/` | Punto de entrada de cada microservicio (`identidad.py`, `operaciones.py`, `evidencias.py`) |
| `backend/app/main.py` | Monolito con todas las rutas. Se conserva para las pruebas |
| `backend/microservicios/<servicio>/Dockerfile` | Un Dockerfile por microservicio (contexto de construcción: `backend/`) |
| `backend/ecoraee_cloud_sqlserver.sql` | Esquema y catálogos iniciales |
| `backend/migraciones/` | Migraciones idempotentes (`12_outbox_eventos.sql`; la próxima es la 13) |
| `backend/scripts/` | `cargar_esquema.py` (migración en AWS), `crear_admin.py`, `crear_usuario.py`, datos de prueba, `validar_despliegue.py` |
| `backend/tests/` | Pruebas unitarias y de integración (186) |
| `frontend/src/` | React + Vite. `pages/` (13 pantallas), `api/` (cliente; `config.js` acepta `/api`), `auth/`, `components/` |
| `deploy/terraform/` | Toda la infraestructura AWS como código |
| `.github/workflows/ci.yml` | Pruebas del backend y frontend, y construcción de las 4 imágenes con prueba de humo (en cada PR) |
| `.github/workflows/deploy.yml` | Despliegue a ECS solo de los servicios que cambiaron (al fusionar en `main`) |
| `docker-compose.yml` | Levantar los 4 contenedores en local |
| `docs/` | Documentación del Integrador IV/Final: arquitectura, pruebas, IAM, pendientes |
| `mds/` | Documentación de entregas anteriores y del proceso |

## 5. Infraestructura desplegada en AWS (verificada el 9 dic 2026)

Cuenta del usuario IAM `Claudio` (520369550160), región **us-east-1**, entorno Terraform `ecoraee-demo`.

| Recurso | Nombre o identificador |
|---|---|
| CloudFront | `E2VCDFIB5JND1R` → https://d24q24oydlbsfb.cloudfront.net |
| S3 frontend | `ecoraee-g8-2026-frontend` |
| S3 evidencias | `ecoraee-g8-2026-evidencias` |
| ALB | `ecoraee-demo-alb` (no accesible directamente; devuelve 403) |
| ECS | clúster `ecoraee-demo-cluster`; servicios `identidad`, `operaciones`, `evidencias`, `worker-eventos` |
| Tareas extra | `ecoraee-demo-migracion` (carga del esquema); `ecoraee-demo-pruebas` (suite de integración, registrada a mano, fuera de Terraform) |
| ECR | `ecoraee/identidad`, `ecoraee/operaciones`, `ecoraee/evidencias`, `ecoraee/worker-eventos` |
| RDS | `ecoraee-demo-sqlserver` (SQL Server Express, `db.t3.micro`, privada), base `ecoraee_cloud` |
| Secrets Manager | `ecoraee-demo/db-url`, `ecoraee-demo/jwt-secret`, `ecoraee-demo/admin-clave` |
| SNS / SQS | tema `ecoraee-demo-eventos`; colas `ecoraee-demo-auditoria` y `ecoraee-demo-auditoria-dlq` |
| CloudWatch | grupos `/ecs/ecoraee-demo/<servicio>`, 6 alarmas, dashboard `ecoraee-demo-defensa` |
| Budgets | 30 USD mensuales |
| IAM | rol de ejecución, un rol de tarea por servicio, rol `ecoraee-demo-github-despliegue` (OIDC); grupos `EcoRAEE-administradores`, `EcoRAEE-desarrolladores`, `EcoRAEE-lectores`; usuarios `gabriel.minda`, `katty.yautibug`, `katalina.jaramillo` |
| Red | VPC `10.20.0.0/16`, 2 subredes públicas y 2 privadas en 2 zonas |

Detalle de permisos: [docs/security/iam-matrix.md](docs/security/iam-matrix.md).

**Costo estimado:** unos 20–25 USD entre el 10 y el 16 de diciembre (autorizado por el equipo). Todo se borra con `terraform destroy`.

## 6. Cómo trabajar

### En local

Backend en Windows (PowerShell, desde `backend/`):
```powershell
python -m venv .venv-windows
.\.venv-windows\Scripts\python.exe -m pip install -r requirements.txt
.\.venv-windows\Scripts\python.exe -m pytest tests -q
.\.venv-windows\Scripts\python.exe -m uvicorn app.servicios.operaciones:app --port 8002
```

Frontend (desde `frontend/`): `npm ci`, `npm test`, `npm run dev`.

Contenedores (desde la raíz, con `backend/.env`): `docker compose up --build`.

Guías detalladas: [backend/LEEME.md](backend/LEEME.md), [frontend/LEEME.md](frontend/LEEME.md), [mds/README.md](mds/README.md).

### Flujo de cambios
1. Trabajar en una rama, por ejemplo `feature/...`, y abrir un pull request hacia `main`.
2. La CI (`ci.yml`) corre las pruebas y construye las 4 imágenes.
3. Al fusionar en `main`, `deploy.yml` despliega **solo** los microservicios cuyo código cambió. Si cambia el código común (`backend/app/` fuera de los archivos de un servicio), despliega los 4.
4. Para desplegar a mano: GitHub → Actions → "Desplegar microservicios en ECS" → Run workflow.

### Infraestructura
Terraform está en `deploy/terraform/`; guía en [deploy/terraform/README.md](deploy/terraform/README.md). Puntos clave:
- `terraform.tfvars` y `terraform.tfstate` **no se suben**: el estado contiene contraseñas. Hoy el estado vive solo en la computadora de quien desplegó.
- Terraform no revierte las versiones que despliega GitHub Actions (`ignore_changes = [task_definition]`).
- Frontend: compilar con `VITE_API_URL=/api` (ya está en `frontend/.env.production`), subir `dist/` a `ecoraee-g8-2026-frontend` e invalidar CloudFront.

### Trampas conocidas
- **Git Bash en Windows convierte rutas que empiezan con `/`.** `/api` se vuelve `C:/Program Files/Git/api`. Usa `MSYS_NO_PATHCONV=1` o PowerShell, también para los grupos de logs `/ecs/...`.
- **`foreach` es de PowerShell**, no de Git Bash.
- **OIDC de GitHub:** el `sub` llega con IDs (`repo:LeirBaGMC@184887322/EcoRaEE@1469648795:ref:refs/heads/main`). Ya se acepta en `github.tf`. Si se renombra o transfiere el repo, hay que actualizarlo.
- **Etiquetas de ECR inmutables:** no se puede volver a subir la misma etiqueta.
- El login de la API usa el campo `contrasena`, no `clave`.
- **Validación de texto estricta (10 dic):** los campos de texto libre pasan por `backend/app/domain/texto.py` y `frontend/src/lib/validar.js`. Si cambias una regla, cámbiala en los dos. La zona referencial solo acepta sectores de `backend/app/domain/zonas.py`; los scripts de datos de prueba deben usar valores reales (ver `poblar_pruebas_front.py`).
- **Debounce en buscadores:** las pruebas que escriben en un buscador deben esperar unos 250–350 ms antes de comprobar el resultado.

## 7. Seguridad
- No hay credenciales en el repositorio. Los secretos están en Secrets Manager, los contenedores usan roles IAM y GitHub usa OIDC.
- La clave del usuario `admin` de la app se lee con `aws secretsmanager get-secret-value --secret-id ecoraee-demo/admin-clave`. Nunca escribirla en archivos ni en el chat.
- Nunca subir `.env`, `terraform.tfvars` ni `terraform.tfstate*`.
- No usar en AWS las cuentas ni las claves de demostración locales (`adm1`, `auditor1`).
- Las acciones que crean costo en AWS (`terraform apply` con recursos nuevos) requieren acuerdo del equipo.

## 8. Qué falta y mejoras futuras

Lista completa, con alertas ⚠️ y prioridad: **[docs/PENDIENTES.md](docs/PENDIENTES.md)**. Resumen:
- **Antes de la defensa:** terminar la grabación, preparar las capturas de AWS, revisar el diagrama y confirmar el acceso con los roles que se usarán en vivo.
- **Publicación pendiente:** revisar la fusión del PR #19 y comprobar la publicación del frontend antes de dar por verificados los avisos genéricos en AWS.
- **Atención:**
  - subir una evidencia desde la pantalla con un usuario de rol operativo;
  - correo para las alarmas;
  - vaciar la cola de errores (DLQ) antes de la defensa;
  - mejoras de entregas anteriores: catálogo de marca y modelo, `uuid_publico`, selector de registro en Evidencias.
- **Mejora pospuesta:** que el evento `device.registered` genere una alerta visible para el centro de acopio.
- **Con más presupuesto:**
  - RDS Multi-AZ;
  - un esquema por servicio;
  - subredes privadas con NAT o VPC endpoints;
  - HTTPS hasta el ALB con dominio propio;
  - WAF;
  - estado de Terraform remoto en S3.

**Después de la defensa:** decidir si hace falta conservar evidencia o datos antes de retirar recursos. Con `terraform destroy` la URL deja de funcionar y se borran la base de datos y las evidencias. Para volver a levantarlo, sigue el orden de [deploy/terraform/README.md](deploy/terraform/README.md). La base se recrea vacía con la tarea de migración.

## 9. Índice de toda la documentación

### Raíz
| Archivo | Para qué sirve | Vigencia |
|---|---|---|
| [README.md](README.md) | Portada: qué es, arquitectura, cómo correr y desplegar | Vigente |
| **CONTEXTO.md** (este) | Contexto completo para quien llega nuevo | Vigente |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Estado real: solo hechos verificados, con fecha | Vigente |
| [AGENTS.md](AGENTS.md) | Reglas para agentes de IA y el equipo (no inventar, no subir secretos, cambios pequeños con prueba) | Vigente |
| [MASTER_PLAN.md](MASTER_PLAN.md) | Plan día por día del 8 al 16 de diciembre | Vigente (el avance real está en PROJECT_STATUS) |

### docs/ (Integrador IV y Final)
| Archivo | Para qué sirve |
|---|---|
| [docs/arquitectura/arquitectura-final.md](docs/arquitectura/arquitectura-final.md) | Arquitectura final: evolución, módulos, responsabilidades, comunicación, servicios AWS, datos, seguridad, escalado, limitaciones |
| [docs/pruebas/resultados-2026-12-09.md](docs/pruebas/resultados-2026-12-09.md) | Pruebas en AWS: integración, funcionales, seguridad, eventos (EV-01 a EV-06), recuperación, IAM, despliegue independiente (D-01) |
| [docs/security/iam-matrix.md](docs/security/iam-matrix.md) | Roles, grupos, usuarios y políticas IAM, con lo permitido y lo denegado |
| [docs/PENDIENTES.md](docs/PENDIENTES.md) | Lo que falta, alertas ⚠️, mejoras y orden sugerido |

### deploy/
| Archivo | Para qué sirve | Vigencia |
|---|---|---|
| [deploy/terraform/README.md](deploy/terraform/README.md) | Archivos de Terraform, orden de despliegue, CI/CD | Vigente |
| [deploy/terraform/CONTEXTO_CLAUDE_CODE.md](deploy/terraform/CONTEXTO_CLAUDE_CODE.md) | Traspaso de contexto del 8 de diciembre entre computadoras | Histórico |
| [deploy/README.md](deploy/README.md) | Preparación del MVP con EC2 (Parte III) | Histórico |

### backend/ y frontend/
| Archivo | Para qué sirve |
|---|---|
| [backend/LEEME.md](backend/LEEME.md) | Correr el backend con SQL Server local |
| [frontend/LEEME.md](frontend/LEEME.md) | Correr el frontend y su estado verificado |

### mds/ (proceso y entregas anteriores)
| Archivo | Para qué sirve | Vigencia |
|---|---|---|
| [mds/RUBRICA_Y_ENTREGAS.md](mds/RUBRICA_Y_ENTREGAS.md) | Fechas, enunciado del Integrador Final y rúbrica de 8 criterios | Vigente |
| [mds/DECISIONES_ARQUITECTURA.md](mds/DECISIONES_ARQUITECTURA.md) | Decisiones de arquitectura (ADR-01 a ADR-06) | Vigente |
| [mds/PROMPT_MAESTRO_AWS.md](mds/PROMPT_MAESTRO_AWS.md) | Instrucciones completas del equipo para agentes (2.200 líneas): objetivos, rúbrica, checklist AWS | Vigente como referencia |
| [mds/CONTRATO_API.md](mds/CONTRATO_API.md) | Endpoints, permisos y errores de la API | Vigente (la fuente exacta es `/docs` de cada servicio) |
| [mds/TRAZABILIDAD.md](mds/TRAZABILIDAD.md) | Reglas de negocio y su estado (propuesto, implementado, verificado) | Vigente |
| [mds/README.md](mds/README.md) | Guía local de la Parte II (SQL Server, venv, frontend) | Vigente para local |
| [mds/GUIA_ADMINISTRADOR.md](mds/GUIA_ADMINISTRADOR.md) | Qué puede hacer el administrador en la app | Vigente |
| [mds/DESPLIEGUE_AWS_MVP.md](mds/DESPLIEGUE_AWS_MVP.md) | Despliegue manual con EC2 (Parte III) | Histórico |
| [mds/GUION_VIDEO_PARTE_II.md](mds/GUION_VIDEO_PARTE_II.md) | Guion del video de la Parte II | Histórico (base para el nuevo guion) |
| [mds/CAMBIOS_Y_CORRECCIONES.md](mds/CAMBIOS_Y_CORRECCIONES.md) | Correcciones del backend (1 nov) | Histórico |
| [mds/CORRECCIONES_IMPLEMENTADAS.md](mds/CORRECCIONES_IMPLEMENTADAS.md) | Correcciones posteriores a la auditoría (2 nov) | Histórico |
| [mds/CORRECCIONES_FRONT_Y_PRUEBAS.md](mds/CORRECCIONES_FRONT_Y_PRUEBAS.md) | Correcciones y pruebas del frontend (2 nov) | Histórico |
| [mds/REVISION_Y_PRUEBAS.md](mds/REVISION_Y_PRUEBAS.md) | Revisión y pruebas (2 nov) | Histórico |
| [mds/AUDITORIA_MOVIL.md](mds/AUDITORIA_MOVIL.md) | Auditoría de la vista móvil (2 nov) | Histórico |
| [mds/CONSULTAS_SUPERUSUARIO.md](mds/CONSULTAS_SUPERUSUARIO.md) | Consultas globales y datos de prueba locales | Histórico |
| [mds/DATOS_PRUEBA_ADM1.md](mds/DATOS_PRUEBA_ADM1.md) | IDs de datos de prueba locales para `adm1` | Histórico (solo local) |
| [mds/LIMPIEZA_DEMO_Y_ACCESO_ADMIN.md](mds/LIMPIEZA_DEMO_Y_ACCESO_ADMIN.md) | Registro de limpieza de una demo local | Histórico |
| `mds/consultas_video_parte_ii.sql` | Consultas de solo lectura para SSMS (video de la Parte II) | Histórico |

"Histórico" quiere decir que describe una etapa anterior. Sirve para entender de dónde viene una decisión, pero no refleja lo que está desplegado hoy.
