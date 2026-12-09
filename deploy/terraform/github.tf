# Despliegue continuo desde GitHub Actions con OIDC: sin claves de AWS guardadas en GitHub.
# El proveedor OIDC de GitHub ya existia en la cuenta, por eso se lee (data) y no se crea.
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

data "aws_iam_policy_document" "confianza_github" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    # Solo workflows de la rama main de este repositorio. GitHub puede enviar el "sub" con los
    # nombres o con nombre@id inmutable (repo:propietario@id/repo@id:...); se aceptan ambos.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values = [
        "repo:${var.repositorio_github}:ref:refs/heads/main",
        "repo:${var.repositorio_github_con_ids}:ref:refs/heads/main",
      ]
    }
  }
}

resource "aws_iam_role" "github_despliegue" {
  name               = "${local.nombre}-github-despliegue"
  assume_role_policy = data.aws_iam_policy_document.confianza_github.json
}

locals {
  servicios_ecs = concat([for k, s in aws_ecs_service.servicio : s.id], [aws_ecs_service.worker.id])
  repos_ecr     = concat([for r in aws_ecr_repository.servicio : r.arn], [aws_ecr_repository.worker.arn])
  roles_tarea   = concat([aws_iam_role.ejecucion.arn, aws_iam_role.worker.arn], [for r in aws_iam_role.tarea : r.arn])
}

resource "aws_iam_role_policy" "github_despliegue" {
  name = "desplegar-microservicios"
  role = aws_iam_role.github_despliegue.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Sid = "LoginECR", Effect = "Allow", Action = ["ecr:GetAuthorizationToken"], Resource = "*" },
      {
        Sid    = "SubirImagenes"
        Effect = "Allow"
        Action = ["ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload", "ecr:PutImage", "ecr:BatchGetImage", "ecr:DescribeImages"]
        Resource = local.repos_ecr
      },
      # Register/DescribeTaskDefinition no admiten restriccion por recurso.
      { Sid = "Revisiones", Effect = "Allow", Action = ["ecs:DescribeTaskDefinition", "ecs:RegisterTaskDefinition"], Resource = "*" },
      { Sid = "ActualizarServicios", Effect = "Allow", Action = ["ecs:UpdateService", "ecs:DescribeServices"], Resource = local.servicios_ecs },
      {
        Sid       = "PasarRolesDeTarea"
        Effect    = "Allow"
        Action    = ["iam:PassRole"]
        Resource  = local.roles_tarea
        Condition = { StringEquals = { "iam:PassedToService" = "ecs-tasks.amazonaws.com" } }
      }
    ]
  })
}

resource "aws_iam_role_policy" "github_frontend" {
  name = "publicar-frontend"
  role = aws_iam_role.github_despliegue.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["s3:ListBucket"], Resource = aws_s3_bucket.frontend.arn },
      { Effect = "Allow", Action = ["s3:PutObject", "s3:AbortMultipartUpload"], Resource = "${aws_s3_bucket.frontend.arn}/*" },
      { Effect = "Allow", Action = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"], Resource = aws_cloudfront_distribution.principal.arn }
    ]
  })
}
