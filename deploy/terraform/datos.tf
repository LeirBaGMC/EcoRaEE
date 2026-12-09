# RDS for SQL Server Express (ADR-05: se mantiene SQL Server). Subredes privadas, cifrado y respaldos.
# Los secretos se generan aqui y se guardan en Secrets Manager. OJO: terraform.tfstate guarda estos valores,
# asi que el estado no se sube a GitHub (ver .gitignore) y se protege como un secreto.

resource "random_password" "rds" {
  length           = 24
  special          = true
  override_special = "!#$%^*()-_=+"
}

resource "random_password" "jwt" {
  length  = 48
  special = false
}

resource "random_password" "origen" {
  length  = 40
  special = false
}

resource "aws_db_subnet_group" "principal" {
  name       = "${local.nombre}-rds"
  subnet_ids = aws_subnet.privada[*].id
}

resource "aws_db_instance" "principal" {
  identifier        = "${local.nombre}-sqlserver"
  engine            = "sqlserver-ex"
  license_model     = "license-included"
  instance_class    = var.rds_clase
  allocated_storage = var.rds_almacenamiento_gb
  storage_type      = "gp3"
  storage_encrypted = true

  username = "ecoraee_admin"
  password = random_password.rds.result

  db_subnet_group_name   = aws_db_subnet_group.principal.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = false
  multi_az               = var.rds_multi_az

  backup_retention_period    = var.rds_respaldos_dias
  backup_window              = "07:00-08:00" # 02:00-03:00 hora de Ecuador
  auto_minor_version_upgrade = true
  copy_tags_to_snapshot      = true

  # Demo: se puede destruir todo. Para un entorno real: deletion_protection = true y skip_final_snapshot = false.
  deletion_protection = false
  skip_final_snapshot = true
  apply_immediately   = true
}

resource "aws_secretsmanager_secret" "db_url" {
  name                    = "${local.nombre}/db-url"
  recovery_window_in_days = 0 # demo: borrado inmediato en destroy
}

resource "aws_secretsmanager_secret_version" "db_url" {
  secret_id = aws_secretsmanager_secret.db_url.id
  secret_string = format(
    "mssql+pyodbc://%s:%s@%s:1433/ecoraee_cloud?driver=ODBC+Driver+18+for+SQL+Server&Encrypt=yes&TrustServerCertificate=yes",
    aws_db_instance.principal.username,
    urlencode(random_password.rds.result),
    aws_db_instance.principal.address,
  )
}

resource "aws_secretsmanager_secret" "jwt" {
  name                    = "${local.nombre}/jwt-secret"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "jwt" {
  secret_id     = aws_secretsmanager_secret.jwt.id
  secret_string = random_password.jwt.result
}

# Clave del administrador inicial de la app (rol ADMINISTRADOR de EcoRAEE, no IAM).
# Se consulta con: aws secretsmanager get-secret-value --secret-id ecoraee-demo/admin-clave
resource "random_password" "admin" {
  length           = 20
  override_special = "-_.!"
}

resource "aws_secretsmanager_secret" "admin" {
  name                    = "${local.nombre}/admin-clave"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "admin" {
  secret_id     = aws_secretsmanager_secret.admin.id
  secret_string = random_password.admin.result
}
