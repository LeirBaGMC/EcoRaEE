# IAM (criterio 3). Diferencia clave: el rol de EJECUCION lo usa ECS para bajar la imagen, escribir logs y
# leer secretos; el rol de TAREA lo usa el codigo de la app. Los roles de EcoRAEE (BD) no son roles IAM.

data "aws_iam_policy_document" "confianza_ecs" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# --- Rol de ejecucion (compartido) ---
resource "aws_iam_role" "ejecucion" {
  name               = "${local.nombre}-ejecucion-ecs"
  assume_role_policy = data.aws_iam_policy_document.confianza_ecs.json
}

resource "aws_iam_role_policy_attachment" "ejecucion_gestionada" {
  role       = aws_iam_role.ejecucion.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy" # AWS Managed
}

resource "aws_iam_role_policy" "ejecucion_secretos" {
  name = "leer-secretos-ecoraee"
  role = aws_iam_role.ejecucion.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = [aws_secretsmanager_secret.db_url.arn, aws_secretsmanager_secret.jwt.arn, aws_secretsmanager_secret.admin.arn]
    }]
  })
}

# --- Un rol de tarea por servicio (minimo privilegio) ---
resource "aws_iam_role" "tarea" {
  for_each           = var.servicios
  name               = "${local.nombre}-tarea-${each.key}"
  assume_role_policy = data.aws_iam_policy_document.confianza_ecs.json
}

# Solo "evidencias" toca el bucket, y solo bajo el prefijo evidencias/.
resource "aws_iam_policy" "evidencias_s3" {
  name        = "${local.nombre}-evidencias-s3"
  description = "Customer managed: leer/escribir/borrar objetos de evidencias"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
      Resource = "${aws_s3_bucket.evidencias.arn}/evidencias/*"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "evidencias_s3" {
  role       = aws_iam_role.tarea["evidencias"].name
  policy_arn = aws_iam_policy.evidencias_s3.arn
}

# Rol del worker de eventos: publica el outbox en SNS y consume la cola. Nadie mas toca SNS/SQS.
resource "aws_iam_role" "worker" {
  name               = "${local.nombre}-tarea-worker-eventos"
  assume_role_policy = data.aws_iam_policy_document.confianza_ecs.json
}

resource "aws_iam_role_policy_attachment" "worker_consumir" {
  role       = aws_iam_role.worker.name
  policy_arn = aws_iam_policy.consumir_eventos.arn
}

# Solo el worker publica eventos de dominio (lee el outbox que escribe "operaciones").
resource "aws_iam_policy" "publicar_eventos" {
  name        = "${local.nombre}-publicar-eventos"
  description = "Customer managed: publicar en el tema de eventos de EcoRAEE"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["sns:Publish"]
      Resource = aws_sns_topic.eventos.arn
    }]
  })
}

resource "aws_iam_role_policy_attachment" "publicar_eventos" {
  role       = aws_iam_role.worker.name
  policy_arn = aws_iam_policy.publicar_eventos.arn
}

# Para el worker (consumidor de la cola) cuando se implemente.
resource "aws_iam_policy" "consumir_eventos" {
  name        = "${local.nombre}-consumir-eventos"
  description = "Customer managed: leer y borrar mensajes de la cola de auditoria"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes", "sqs:ChangeMessageVisibility"]
      Resource = aws_sqs_queue.auditoria.arn
    }]
  })
}

# --- Equipo: grupos con politicas gestionadas por AWS y propias ---
resource "aws_iam_group" "equipo" {
  for_each = toset(["administradores", "desarrolladores", "lectores"])
  name     = "EcoRAEE-${each.key}"
}

resource "aws_iam_group_policy_attachment" "administradores" {
  group      = aws_iam_group.equipo["administradores"].name
  policy_arn = "arn:aws:iam::aws:policy/PowerUserAccess"
}

resource "aws_iam_group_policy_attachment" "lectores" {
  group      = aws_iam_group.equipo["lectores"].name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_group_policy_attachment" "desarrolladores_lectura" {
  group      = aws_iam_group.equipo["desarrolladores"].name
  policy_arn = "arn:aws:iam::aws:policy/CloudWatchReadOnlyAccess"
}

# Desarrolladores: subir imagenes a los repos de EcoRAEE y redesplegar sus servicios, nada mas.
resource "aws_iam_policy" "desarrolladores" {
  name        = "${local.nombre}-desarrolladores"
  description = "Customer managed: publicar imagenes en ECR y forzar despliegues en el cluster de EcoRAEE"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["ecr:GetAuthorizationToken"], Resource = "*" },
      {
        Effect = "Allow"
        Action = ["ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload", "ecr:PutImage", "ecr:BatchGetImage", "ecr:DescribeImages"]
        Resource = concat([for r in aws_ecr_repository.servicio : r.arn], [aws_ecr_repository.worker.arn])
      },
      {
        Effect   = "Allow"
        Action   = ["ecs:UpdateService", "ecs:DescribeServices"]
        Resource = [for s in aws_ecs_service.servicio : s.id]
      }
    ]
  })
}

resource "aws_iam_group_policy_attachment" "desarrolladores" {
  group      = aws_iam_group.equipo["desarrolladores"].name
  policy_arn = aws_iam_policy.desarrolladores.arn
}

resource "aws_iam_user" "equipo" {
  for_each      = var.usuarios_iam
  name          = each.key
  force_destroy = true # destroy borra tambien la contrasena de consola o claves creadas a mano
}

resource "aws_iam_user_group_membership" "equipo" {
  for_each = var.usuarios_iam
  user     = aws_iam_user.equipo[each.key].name
  groups   = [aws_iam_group.equipo[each.value].name]
}
