"""Servicio de Identidad y Administracion: login, usuarios, organizaciones, centros, catalogos y auditoria."""
from ..api import admin, auth
from ..fabrica import crear_app

app = crear_app("ecoraee-identidad", [auth.router, admin.router])
