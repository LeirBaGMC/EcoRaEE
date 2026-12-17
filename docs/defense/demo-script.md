# Guion del video y defensa

Ensayar con los tres integrantes. Los bloques son una propuesta de reparto. Cada persona debe describir su aporte real. Duración objetivo **9:30**, con margen de 30 segundos.

| Tiempo | Quién | Acción en pantalla y explicación |
|---|---|---|
| 0:00–1:10 | Katty | Abrir https://d24q24oydlbsfb.cloudfront.net e iniciar sesión. Explicar la evolución de EC2 a Fargate con Lucidchart. Mostrar CloudFront y los dos buckets privados. |
| 1:10–3:40 | Gabriel | Registrar un dispositivo sintético y volver a consultarlo. Mostrar recepción, evaluación, movimiento y destino con registros preparados si no cabe ejecutarlos todos. Actualizar un dato permitido y, si está ensayado, eliminar un lote propio elegible. |
| 3:40–5:30 | Katalina | Con un rol autorizado para el objetivo, adjuntar un PDF de prueba a una recepción o evaluación preparada. Abrirlo desde EcoRAEE y mostrar el objeto en S3. Mostrar persistencia y respaldos en RDS sin revelar credenciales. |
| 5:30–7:30 | Gabriel | Mostrar tres APIs y el worker en ECS, imágenes en ECR y el run D-01. Correlacionar el registro recién creado con SNS, SQS y los logs del worker. Mostrar la DLQ y explicar el mensaje inválido de la prueba si sigue allí. |
| 7:30–9:30 | Katty y Katalina | Mostrar una política IAM y un permitido/denegado, el dashboard y las alarmas. Explicar escalado ECS y costo. Completar aportes individuales y mencionar las mejoras que se puedan demostrar. |

## Preparación del ensayo

- Confirmar URL, login y estado de los cuatro servicios. Preparar cuentas con roles y alcance correctos. El administrador sin roles operativos no es la cuenta de carga.
- Preparar registros sintéticos y un adjunto pequeño. Probar carga, descarga y denegación con un usuario fuera de alcance. Guardar hora, resultado e ID del objeto, sin tokens.
- Abrir las pestañas de CloudFront, S3, RDS, ECS, ECR, IAM, CloudWatch, SNS/SQS y GitHub Actions. Capturar región, recurso y estado. Ocultar secretos y datos personales.
- Para la defensa en vivo, conservar capturas y la grabación como respaldo e identificar cuándo fueron tomadas. Si falla la conexión, declarar la limitación y mostrar evidencia previa.

## Preguntas de defensa

- **¿Por qué una base?** Conserva transacciones del sistema y reduce costo. Comparten esquema, con el acoplamiento que ello implica.
- **¿Qué pasa con duplicados?** El consumidor registra el evento de forma idempotente. Los fallos persistentes pasan a la DLQ después de los reintentos configurados.
- **¿Puede caer la base?** Sí. RDS es Single-AZ. El reemplazo de tareas ECS se probó, la restauración de RDS sigue por medir.
- **¿Cómo se comprueba independencia?** D-01 muestra el cambio de revisión únicamente en evidencias.
