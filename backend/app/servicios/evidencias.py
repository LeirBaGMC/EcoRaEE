"""Servicio de Evidencias y Analisis: archivos en S3, flujo maximo (escenarios), indicadores y alertas."""
from ..api import evidencias, flujo, seguimiento
from ..fabrica import crear_app

app = crear_app("ecoraee-evidencias", [evidencias.router, flujo.router, seguimiento.router], version="0.2.0")
