terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.60"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Proyecto = "ecoraee-cloud"
      Entorno  = var.entorno
      Gestion  = "terraform"
    }
  }
}

# CloudFront exige que el certificado y las funciones globales vivan en us-east-1.
# Aqui no se usa certificado propio, asi que no hace falta un segundo provider.
