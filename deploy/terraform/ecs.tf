# ECS Fargate (ADR-01): 3 servicios desde la misma imagen base. Subredes publicas con IP publica
# para no pagar NAT Gateway; el SG de las tareas solo acepta trafico del ALB.

resource "aws_ecs_cluster" "principal" {
  name = "${local.nombre}-cluster"
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_cloudwatch_log_group" "servicio" {
  for_each          = var.servicios
  name              = "/ecs/${local.nombre}/${each.key}"
  retention_in_days = 14
}

locals {
  origenes_cors = var.origenes_cors != "" ? var.origenes_cors : "https://${aws_cloudfront_distribution.principal.domain_name}"
}

resource "aws_ecs_task_definition" "servicio" {
  for_each                 = var.servicios
  family                   = "${local.nombre}-${each.key}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.tarea_cpu
  memory                   = var.tarea_memoria
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.tarea[each.key].arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name         = each.key
    image        = "${aws_ecr_repository.servicio[each.key].repository_url}:${var.etiqueta_imagen}"
    essential    = true
    portMappings = [{ containerPort = 8000, protocol = "tcp" }]
    environment = [
      { name = "ECORAEE_STORAGE", value = "s3" },
      { name = "ECORAEE_S3_BUCKET", value = aws_s3_bucket.evidencias.bucket },
      { name = "AWS_REGION", value = var.region },
      { name = "ECORAEE_CORS_ORIGINS", value = local.origenes_cors },
      { name = "ECORAEE_SNS_TOPIC_ARN", value = aws_sns_topic.eventos.arn },
      { name = "ECORAEE_DB_POOL_SIZE", value = "3" },
      { name = "ECORAEE_DB_MAX_OVERFLOW", value = "2" },
    ]
    secrets = [
      { name = "ECORAEE_DB_URL", valueFrom = aws_secretsmanager_secret.db_url.arn },
      { name = "ECORAEE_JWT_SECRET", valueFrom = aws_secretsmanager_secret.jwt.arn },
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.servicio[each.key].name
        awslogs-region        = var.region
        awslogs-stream-prefix = each.key
      }
    }
  }])
}

resource "aws_ecs_service" "servicio" {
  for_each        = var.servicios
  name            = each.key
  cluster         = aws_ecs_cluster.principal.id
  task_definition = aws_ecs_task_definition.servicio[each.key].arn
  desired_count   = var.cantidad_tareas
  launch_type     = "FARGATE"

  health_check_grace_period_seconds  = 60
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = aws_subnet.publica[*].id
    security_groups  = [aws_security_group.tareas.id]
    assign_public_ip = true # necesario sin NAT para llegar a ECR, Secrets Manager y CloudWatch
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.servicio[each.key].arn
    container_name   = each.key
    container_port   = 8000
  }

  depends_on = [aws_lb_listener.http]

  lifecycle {
    # desired_count lo maneja el Auto Scaling; task_definition (la version desplegada) la maneja
    # el workflow .github/workflows/deploy.yml, servicio por servicio.
    ignore_changes = [desired_count, task_definition]
  }
}

resource "aws_appautoscaling_target" "servicio" {
  for_each           = var.servicios
  service_namespace  = "ecs"
  resource_id        = "service/${aws_ecs_cluster.principal.name}/${aws_ecs_service.servicio[each.key].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  min_capacity       = var.cantidad_tareas
  max_capacity       = var.cantidad_maxima_tareas
}

resource "aws_appautoscaling_policy" "cpu" {
  for_each           = var.servicios
  name               = "${each.key}-cpu-60"
  policy_type        = "TargetTrackingScaling"
  service_namespace  = aws_appautoscaling_target.servicio[each.key].service_namespace
  resource_id        = aws_appautoscaling_target.servicio[each.key].resource_id
  scalable_dimension = aws_appautoscaling_target.servicio[each.key].scalable_dimension

  target_tracking_scaling_policy_configuration {
    target_value       = 60
    scale_in_cooldown  = 120
    scale_out_cooldown = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}

# Tarea de una sola vez: carga el esquema en RDS y crea el administrador. Solo ella recibe la clave admin.
resource "aws_ecs_task_definition" "migracion" {
  family                   = "${local.nombre}-migracion"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.tarea["identidad"].arn

  container_definitions = jsonencode([{
    name      = "migracion"
    image     = "${aws_ecr_repository.servicio["identidad"].repository_url}:${var.etiqueta_imagen}"
    essential = true
    command   = ["python", "-m", "scripts.cargar_esquema"]
    secrets = [
      { name = "ECORAEE_DB_URL", valueFrom = aws_secretsmanager_secret.db_url.arn },
      { name = "ECORAEE_JWT_SECRET", valueFrom = aws_secretsmanager_secret.jwt.arn },
      { name = "ECORAEE_ADMIN_CLAVE", valueFrom = aws_secretsmanager_secret.admin.arn },
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.servicio["identidad"].name
        awslogs-region        = var.region
        awslogs-stream-prefix = "migracion"
      }
    }
  }])
}

# Worker de eventos (ADR-04): outbox -> SNS y SQS -> evento_procesado. Sin puerto ni balanceador.
resource "aws_cloudwatch_log_group" "worker" {
  name              = "/ecs/${local.nombre}/worker-eventos"
  retention_in_days = 14
}

resource "aws_ecs_task_definition" "worker" {
  family                   = "${local.nombre}-worker-eventos"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.worker.arn

  container_definitions = jsonencode([{
    name      = "worker-eventos"
    image     = "${aws_ecr_repository.worker.repository_url}:${var.etiqueta_imagen}"
    essential = true # si el proceso termina, ECS crea otra tarea
    environment = [
      { name = "AWS_REGION", value = var.region },
      { name = "ECORAEE_SNS_TOPIC_ARN", value = aws_sns_topic.eventos.arn },
      { name = "ECORAEE_SQS_URL", value = aws_sqs_queue.auditoria.url },
    ]
    secrets = [
      { name = "ECORAEE_DB_URL", valueFrom = aws_secretsmanager_secret.db_url.arn },
      { name = "ECORAEE_JWT_SECRET", valueFrom = aws_secretsmanager_secret.jwt.arn },
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.worker.name
        awslogs-region        = var.region
        awslogs-stream-prefix = "worker"
      }
    }
  }])
}

resource "aws_ecs_service" "worker" {
  name            = "worker-eventos"
  cluster         = aws_ecs_cluster.principal.id
  task_definition = aws_ecs_task_definition.worker.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = aws_subnet.publica[*].id
    security_groups  = [aws_security_group.tareas.id]
    assign_public_ip = true
  }

  lifecycle {
    ignore_changes = [task_definition] # la version la despliega .github/workflows/deploy.yml
  }
}
