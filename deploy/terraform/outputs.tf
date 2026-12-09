# Solo datos publicos o de referencia. Ningun secreto.

output "url_aplicacion" {
  description = "URL publica (frontend y /api)."
  value       = "https://${aws_cloudfront_distribution.principal.domain_name}"
}

output "cloudfront_id" {
  description = "Para invalidar la cache al publicar el frontend."
  value       = aws_cloudfront_distribution.principal.id
}

output "alb_dns" {
  value = aws_lb.principal.dns_name
}

output "repositorios_ecr" {
  value = merge({ for k, r in aws_ecr_repository.servicio : k => r.repository_url }, { "worker-eventos" = aws_ecr_repository.worker.repository_url })
}

output "rds_endpoint" {
  value = aws_db_instance.principal.address
}

output "bucket_frontend" {
  value = aws_s3_bucket.frontend.bucket
}

output "bucket_evidencias" {
  value = aws_s3_bucket.evidencias.bucket
}

output "cluster_ecs" {
  value = aws_ecs_cluster.principal.name
}

output "tema_eventos" {
  value = aws_sns_topic.eventos.arn
}

output "rol_github_despliegue" {
  description = "Rol que asume GitHub Actions (OIDC) para desplegar"
  value       = aws_iam_role.github_despliegue.arn
}
