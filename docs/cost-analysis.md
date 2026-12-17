# Costos de la demo

El contexto del equipo registra una **estimación de USD 20–25 para el 10–16 de diciembre** y un presupuesto mensual configurado de **USD 30**. Son valores documentados, sin verificación de facturación en esta revisión.

En Billing / Cost Explorer, revisar us-east-1 y anotar el total del intervalo de uso, antes de créditos y con créditos por separado. Separar RDS, cómputo Fargate, ALB, IPv4 pública, CloudWatch, ECR, S3, CloudFront, Secrets Manager y mensajería según aparezcan. Guardar fecha de consulta y captura. El costo observado queda pendiente hasta obtener esa evidencia.

El diseño usa RDS Single-AZ, una base compartida y prescinde de NAT Gateway. Limitar expansión y retención de logs según la demo. Tras la defensa, validar el estado correcto de Terraform y revisar el plan de destrucción con el equipo. Con autorización y respaldo de lo necesario, retirar infraestructura y comprobar recursos fuera de Terraform, snapshots, imágenes, IP y cargos residuales. Mantener disponibilidad hasta terminar la defensa.
