# Grupos de seguridad con minimo privilegio: CloudFront -> ALB -> tareas -> RDS.

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "alb" {
  name        = "${local.nombre}-alb"
  description = "ALB: solo acepta HTTP desde CloudFront"
  vpc_id      = aws_vpc.principal.id
  tags        = { Name = "${local.nombre}-alb" }
}

resource "aws_vpc_security_group_ingress_rule" "alb_desde_cloudfront" {
  security_group_id = aws_security_group.alb.id
  description       = "HTTP desde las IP de CloudFront"
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "alb_hacia_tareas" {
  security_group_id            = aws_security_group.alb.id
  description                  = "Hacia las tareas ECS"
  referenced_security_group_id = aws_security_group.tareas.id
  ip_protocol                  = "tcp"
  from_port                    = 8000
  to_port                      = 8000
}

resource "aws_security_group" "tareas" {
  name        = "${local.nombre}-tareas"
  description = "Tareas ECS: solo aceptan trafico del ALB"
  vpc_id      = aws_vpc.principal.id
  tags        = { Name = "${local.nombre}-tareas" }
}

resource "aws_vpc_security_group_ingress_rule" "tareas_desde_alb" {
  security_group_id            = aws_security_group.tareas.id
  description                  = "Puerto 8000 desde el ALB"
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 8000
  to_port                      = 8000
}

resource "aws_vpc_security_group_egress_rule" "tareas_https" {
  security_group_id = aws_security_group.tareas.id
  description       = "HTTPS hacia ECR, S3, Secrets Manager, SNS, SQS y CloudWatch"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_vpc_security_group_egress_rule" "tareas_hacia_rds" {
  security_group_id            = aws_security_group.tareas.id
  description                  = "SQL Server en RDS"
  referenced_security_group_id = aws_security_group.rds.id
  ip_protocol                  = "tcp"
  from_port                    = 1433
  to_port                      = 1433
}

resource "aws_security_group" "rds" {
  name        = "${local.nombre}-rds"
  description = "RDS: solo acepta SQL Server desde las tareas ECS"
  vpc_id      = aws_vpc.principal.id
  tags        = { Name = "${local.nombre}-rds" }
}

resource "aws_vpc_security_group_ingress_rule" "rds_desde_tareas" {
  security_group_id            = aws_security_group.rds.id
  description                  = "Puerto 1433 desde las tareas"
  referenced_security_group_id = aws_security_group.tareas.id
  ip_protocol                  = "tcp"
  from_port                    = 1433
  to_port                      = 1433
}
