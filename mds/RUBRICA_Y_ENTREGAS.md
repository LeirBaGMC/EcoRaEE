# Entregas y rubrica (Arquitectura en la Nube, UIDE)

Profesor: Dario Sebastian Cabezas Erazo. Zona horaria: America/Guayaquil. La nota cuenta para todo el grupo (Grupo 8).

## Fechas
| Entrega | Fecha limite | Puntos | Formato |
|---|---|---|---|
| Proyecto Integrador IV | domingo 13 dic 2026, 23:59 | 1.5 | Video MP4, maximo 10 minutos |
| Integrador Final | miercoles 16 dic 2026, 23:59 | 8 | URL de la app desplegada + defensa presencial en vivo |

## Integrador Final: lo que pide el enunciado
1. **Arquitectura e infraestructura:** VPC, subredes, Security Groups, EC2 cuando corresponda, AMI, S3 (frontend y evidencias), RDS o DynamoDB. El diagrama debe coincidir con lo desplegado.
2. **Almacenamiento y BD:** S3 para evidencias con permisos, RDS/DynamoDB, respaldo y recuperacion, clases y ciclo de vida de S3, replicacion entre regiones si es pertinente.
3. **IAM (obligatorio):** usuarios y grupos, politicas administradas por AWS y del cliente, roles entre servicios, minimo privilegio, sin credenciales en el codigo, documentar la relacion usuarios-grupos-roles-politicas. CloudTrail recomendado.
4. **Disponibilidad y monitorizacion:** Auto Scaling y Launch Templates si hay EC2, CloudWatch, metricas, recuperacion ante fallos, puntos unicos de fallo, explicar que pasa ante mas demanda o una falla.
5. **Optimizacion y costos:** justificar tipos de instancia y servicios, CloudFront, cache, clases de S3, recursos que generan costo, medidas de control.
6. **Microservicios o serverless:** Alternativa A (ECS + ECR, Fargate o EC2) o B (Lambda + API Gateway). SNS/SQS recomendados, no obligatorios (ej.: notificar registro de dispositivo, cambios de estado de lote).
7. **Integracion y validacion:** accesible desde internet, frontend-backend, operaciones principales, datos en RDS, evidencias en S3, IAM, comunicacion entre servicios, monitorizacion, respaldo y recuperacion. Presentar evidencia de pruebas y limitaciones.

## Defensa
Presencial y en vivo. Todos los integrantes participan y explican su contribucion. Se demuestra funcionamiento REAL (no basta con capturas o diagramas). La app debe estar desplegada y funcional durante la evaluacion. No se exige CloudFormation ni Systems Manager. Evitar recursos activos innecesarios al terminar, para controlar costos.

## Rubrica (8 criterios de 1 punto: Se excede 1 / Dominio 0.75 / Cerca 0.5 / Debajo 0.25 / Sin evidencia 0)
1. Arquitectura e infraestructura AWS
2. Almacenamiento y bases de datos
3. Seguridad, IAM y politicas
4. Disponibilidad, elasticidad y monitorizacion
5. Optimizacion de rendimiento y costos
6. Microservicios o arquitectura serverless
7. Integracion y validacion de la solucion
8. Defensa tecnica y justificacion de decisiones

Para "Se excede" en cada uno hace falta implementarlo, demostrarlo y justificar las decisiones; "Dominio" admite detalles pequenos por mejorar.
