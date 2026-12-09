resource "aws_ecr_repository" "servicio" {
  for_each             = var.servicios
  name                 = "ecoraee/${each.key}"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = true # permite terraform destroy aunque haya imagenes

  image_scanning_configuration {
    scan_on_push = true
  }

  encryption_configuration {
    encryption_type = "AES256"
  }
}

resource "aws_ecr_lifecycle_policy" "servicio" {
  for_each   = aws_ecr_repository.servicio
  repository = each.value.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Conservar solo las 10 imagenes mas recientes"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}

# Repositorio propio del worker de eventos (se construye con su propio Dockerfile).
resource "aws_ecr_repository" "worker" {
  name                 = "ecoraee/worker-eventos"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "worker" {
  repository = aws_ecr_repository.worker.name
  policy     = aws_ecr_lifecycle_policy.servicio["identidad"].policy
}
