# Recuperación

| Falla | Recuperación | RPO / RTO |
|---|---|---|
| Tarea Fargate | ECS reemplaza la tarea. Comprobar destino sano y API disponible | R-01 observó ~90 segundos. La pérdida de escrituras durante el fallo no se midió |
| RDS Single-AZ | Restaurar a una instancia nueva desde respaldo o punto disponible. Actualizar el secreto de conexión y renovar tareas | RPO depende del último punto restaurable. RTO se mide desde el inicio de restauración hasta validar la app |
| Evidencias | Recuperar desde una copia disponible, conservando claves de objeto y verificando correspondencia con SQL | Sin prueba de restauración coordinada ni objetivo validado |
| Mensaje inválido | Revisar DLQ y corregir causa antes de reprocesar. Mantener el mismo ID del evento | Prueba EV-06 valida llegada a la DLQ. Tiempo de recuperación operativo pendiente |

Los siete días documentados de respaldo son retención. Para medir recuperación SQL, realizar una restauración aislada con autorización del equipo, usar datos sintéticos y verificar login, conteos y acceso a evidencias. Registrar hora del último dato recuperado y hora de disponibilidad. Retirar el entorno de prueba al terminar.
