variable "region" {
  description = "Region de AWS. Confirmar con el equipo antes del primer plan."
  type        = string
  default     = "us-east-1"
}

variable "entorno" {
  description = "Nombre del entorno. Se usa en los nombres y en las etiquetas."
  type        = string
  default     = "demo"
}

variable "prefijo" {
  description = "Prefijo unico para los nombres globales (buckets). Solo minusculas, numeros y guiones. Ejemplo: ecoraee-g8-2026"
  type        = string
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "servicios" {
  description = "Microservicios del ADR-01. Cada uno tiene su imagen en ECR, su servicio en ECS y sus rutas en el ALB."
  type = map(object({
    rutas = list(string)
  }))
  default = {
    identidad = {
      rutas = ["/auth*", "/usuarios*", "/organizaciones*", "/centros*", "/conexiones*", "/catalogos*", "/auditoria*", "/consultas*"]
    }
    operaciones = {
      rutas = ["/dispositivos*", "/lotes*", "/solicitudes*", "/recepciones*", "/movimientos*", "/tratamientos*", "/asignaciones*", "/cierres*"]
    }
    evidencias = {
      rutas = ["/evidencias*", "/escenarios*", "/indicadores*", "/alertas*"]
    }
  }
}

variable "etiqueta_imagen" {
  description = "Etiqueta de las imagenes en ECR. Usar el SHA del commit, no 'latest'."
  type        = string
  default     = "inicial"
}

variable "cantidad_tareas" {
  description = "Tareas deseadas por servicio. 1 para la demo (punto unico de fallo declarado), 2 para mostrar alta disponibilidad."
  type        = number
  default     = 1
}

variable "cantidad_maxima_tareas" {
  description = "Limite del Auto Scaling por servicio."
  type        = number
  default     = 2
}

variable "tarea_cpu" {
  type    = number
  default = 256
}

variable "tarea_memoria" {
  type    = number
  default = 512
}

variable "rds_clase" {
  description = "Clase de la instancia RDS. SQL Server Express (sqlserver-ex) admite db.t3.micro."
  type        = string
  default     = "db.t3.micro"
}

variable "rds_almacenamiento_gb" {
  type    = number
  default = 20
}

variable "rds_respaldos_dias" {
  description = "Dias de retencion de los respaldos automaticos."
  type        = number
  default     = 7
}

variable "rds_multi_az" {
  description = "false para la demo. SQL Server Express no admite Multi-AZ. Se declara como punto unico de fallo."
  type        = bool
  default     = false
}

variable "correo_alertas" {
  description = "Correo que recibe las alarmas de CloudWatch y del presupuesto. Vacio = sin avisos por correo."
  type        = string
  default     = ""
}

variable "presupuesto_mensual_usd" {
  description = "Limite mensual en USD que dispara las alertas del presupuesto. No corta el gasto, solo avisa."
  type        = number
  default     = 50
}

variable "origenes_cors" {
  description = "Origenes permitidos por CORS, separados por comas. Si se deja vacio se usa el dominio de CloudFront."
  type        = string
  default     = ""
}

variable "usuarios_iam" {
  description = "Usuarios IAM del equipo y el grupo de cada uno (administradores, desarrolladores o lectores). Vacio por defecto, se llena con los nombres reales del equipo."
  type        = map(string)
  default     = {}
}

variable "repositorio_github" {
  description = "Repositorio (propietario/nombre) cuyo workflow de main puede desplegar en ECS"
  type        = string
  default     = "LeirBaGMC/EcoRaEE"
}

variable "repositorio_github_con_ids" {
  description = "Mismo repositorio con IDs inmutables, como lo envia GitHub en el claim sub (visto en CloudTrail)"
  type        = string
  default     = "LeirBaGMC@184887322/EcoRaEE@1469648795"
}
