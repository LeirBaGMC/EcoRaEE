# EcoRAEE Cloud: pendientes, alertas y mejoras

Revisión del 9 de diciembre de 2026 contra el enunciado del **Proyecto Integrador IV** (partes 1 a 4).
Fechas: **video el domingo 13 de diciembre, 23:59** · **defensa el miércoles 16 de diciembre**.

Leyenda: ❌ falta (obligatorio) · ⚠️ atención (cumple, pero tiene un punto débil o falta mostrarlo) · 💡 mejora opcional.

## Resumen por parte

| Parte | Estado general | Pendientes |
|---|---|---|
| 1. Diseño de arquitectura | ✅ documentado en [arquitectura/arquitectura-final.md](arquitectura/arquitectura-final.md) | ❌ Diagrama en Lucidchart |
| 2. Microservicios (Alternativa A) | ✅ los 9 puntos, incluido el despliegue independiente (prueba D-01) | ⚠️ Avisos de Node 20 en GitHub Actions |
| 3. Integración y comunicación | ✅ los 7 puntos, SNS/SQS probado | ⚠️ Subida de evidencia desde la pantalla · 💡 evento con efecto visible |
| 4. Seguridad, monitoreo y optimización | ✅ IAM, secretos, CloudWatch, escalado | ⚠️ Correo de alarmas · ⚠️ Mejoras de entregas anteriores |

## 1. Pendientes obligatorios (❌)

| # | Qué | Para | Quién | Detalle |
|---|---|---|---|---|
| 1 | **Diagrama en Lucidchart con íconos oficiales de AWS** (✅ creado el 10 dic, falta revisión del equipo: <https://lucid.app/lucidchart/808ef32b-b18d-45e8-833f-5dc1471e38ce/edit>) | Video y defensa (Parte 1) | Claude lo arma, el equipo revisa | Basado en `docs/arquitectura/arquitectura-final.md`: CloudFront → S3 / ALB → ECS (4 servicios) → RDS, S3 evidencias, SNS → SQS + DLQ, Secrets Manager, ECR, CloudWatch, IAM, VPC con 2 zonas, GitHub Actions con OIDC |
| 2 | **Guion del video** (máximo 10 min, los 3 integrantes) | Video | Claude lo escribe | Debe cubrir: app funcionando, arquitectura, microservicios, integración, seguridad y monitoreo, y el aporte de cada integrante |
| 3 | **Grabar y subir el video** (MP4) | Video, 13 dic 23:59 | Equipo | La app debe estar encendida al grabar |
| 4 | **Capturas de la consola de AWS** | Entregables | Equipo | ECS (4 servicios), ECR (4 repos), RDS, S3, CloudFront, CloudWatch (dashboard y alarmas), IAM, SNS/SQS, GitHub Actions |
| 5 | **Documentos de defensa** | Defensa | Claude | Matriz de la rúbrica, matriz de skills, análisis de costos, recuperación ante desastres (RPO/RTO), guion de la demo y posibles preguntas del jurado |
| 6 | **Ensayo** con el equipo | Defensa | Equipo | Cada integrante debe poder explicar su parte |
| 7 | **`terraform destroy`** | Después del 16 dic | Equipo / Claude | Para que AWS deje de cobrar. Verificar después en la consola y en Billing |

## 2. Alertas (⚠️)

| # | Qué | Parte | Por qué es un riesgo | Cómo se resuelve |
|---|---|---|---|---|
| 1 | **Subir una evidencia desde la pantalla** | 3 (punto 4) | La subida a S3 está probada en la suite, pero no se ha mostrado desde la interfaz. El usuario `admin` no puede subir por diseño de roles | Crear desde Usuarios un usuario con rol operativo (por ejemplo, Generador) y hacer la demo: registrar dispositivo → evento SNS/SQS → subir evidencia |
| 2 | **Las alarmas no avisan a nadie** | 4 | Las 6 alarmas publican en un tema SNS sin suscriptor | Definir el correo en `correo_alertas` (`terraform.tfvars`), aplicar y confirmar el correo que envía AWS |
| 3 | **Alarma de la DLQ en ALARM** | 4 | Hay 1 mensaje en la cola de errores (el mensaje inválido de la prueba EV-06). Es esperado y sirve para el video | Mostrarla en el video y luego vaciar la DLQ antes de la defensa para que vuelva a OK |
| 4 | **Mejoras pedidas en entregas anteriores** | 4 (último punto) | El enunciado pide aplicarlas. Hechas: auditoría legible, ícono de evidencias | Pendientes: catálogo de marca y modelo (migración 13), `uuid_publico` del dispositivo, elegir el registro desde una lista en Evidencias |
| 5 | **Base de datos compartida** | 1 y 2 | Un jurado puede preguntar por "una base de datos por servicio" | Ya justificado en la sección 9 de `arquitectura-final.md`: costo, datos compartidos y transacciones. Con más presupuesto, primero Multi-AZ y un esquema por servicio |
| 6 | **Avisos de Node 20 en GitHub Actions** | 2 | No falla hoy, pero GitHub dejará de soportarlo | Actualizar `actions/checkout`, `configure-aws-credentials` y las demás acciones a versiones con Node 24 |
| 7 | **Commits locales sin subir** | Entregables | GitHub no tiene la corrección OIDC, la prueba D-01 ni los pendientes | `git push origin feature/microservicios-aws`, después un PR y la fusión a `main` |
| 8 | **Acceso a consola de los 3 usuarios IAM** | 4 | Para mostrar "permitido y denegado" en vivo con cada integrante | Un administrador activa el acceso a consola de cada usuario. Cada uno define su contraseña y MFA |
| 9 | **Remoto de git con el nombre anterior** | — | GitHub avisa "This repository moved" en cada push | `git remote set-url origin https://github.com/LeirBaGMC/EcoRaEE.git` |
| 10 | **Hallazgos de la auditoría de flujo (10 dic)** | 4 | Sesión que vence sin aviso, hora de Auditoría en UTC, valores deformados en Auditoría, sin confirmación al crear en administración | Detalle y estado en [CONTINUIDAD_AUDITORIA.md](CONTINUIDAD_AUDITORIA.md). Ya corregidos: lupa del buscador y validación de texto con zona de Quito (falta desplegar) |

## 3. Mejoras opcionales (💡)

| # | Mejora | Valor | Esfuerzo |
|---|---|---|---|
| 1 | **El evento produce un efecto visible** (pospuesta por el equipo): al recibir `device.registered`, el worker crea una alerta para el centro de acopio ("Nuevo dispositivo DSP-… pendiente de recepción"), visible en Alertas | Hoy el worker solo registra el evento en `evento_procesado` y en los logs. Con esto, la comunicación desacoplada se entiende en el video | 1–2 h con pruebas e idempotencia |
| 2 | Mostrar **CloudTrail** (historial de eventos de 90 días, gratis) en la defensa | Auditoría de quién hizo qué en AWS. Ya sirvió para depurar el error de OIDC | Solo mostrarlo |
| 3 | Ajustar CPU y memoria de las tareas | El promedio de CPU es 1–2 %, así que hay margen para reducir costo | Cambiar una variable y aplicar |
| 4 | La tarea de migración usa la versión de `identidad` fijada en Terraform, no la que despliega el workflow | Si cambia una migración, hay que actualizar `etiqueta_imagen` antes de correrla | Documentado; corregir si se agregan migraciones |
| 5 | Renombrar la organización duplicada "Organizacion de Prueba 001" (RUC 1790000000001) | Datos más limpios en la demo | 5 min |
| 6 | Revisar la prueba de integración `test_admin_lectura_global_sin_organizacion` | Falló una vez con la base vacía y pasó al repetirla | Investigar si depende del orden |
| 7 | El archivo de la cuenta `auditor1` sigue en el historial de git | Riesgo bajo: el usuario no existe en AWS | Opcional: reescribir el historial |

## 4. Limitaciones aceptadas por costo (para explicar si preguntan)

| Hoy | Con más presupuesto |
|---|---|
| RDS en una sola zona (Single-AZ) | RDS Multi-AZ |
| Una base compartida por los 3 servicios | Un esquema y un usuario de base por servicio; bases separadas solo si se justifica |
| Tareas ECS en subredes públicas con IP pública (protegidas por grupos de seguridad, sin NAT) | Subredes privadas con NAT Gateway o VPC endpoints |
| HTTP entre CloudFront y el ALB (protegido con encabezado secreto y lista de IP de CloudFront) | Dominio propio, certificado ACM y HTTPS hasta el ALB |
| Sin WAF | AWS WAF en CloudFront |
| Estado de Terraform local | Estado remoto en S3 con bloqueo |

## 5. Orden sugerido

1. **9–10 dic:** diagrama en Lucidchart, guion del video, usuario operativo para la demo.
2. **10–11 dic:** capturas de AWS. Si hay tiempo: marca y modelo, y el evento con efecto visible.
3. **12–13 dic:** grabar y subir el video.
4. **14–15 dic:** documentos de defensa, correo de alarmas, vaciar la DLQ, acceso a consola de los usuarios IAM, ensayo.
5. **16 dic:** comprobar que todo esté encendido, defender y luego `terraform destroy`.
