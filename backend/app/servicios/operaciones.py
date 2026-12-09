"""Servicio de Operaciones: dispositivos, lotes y solicitudes, recepciones, movimientos y ciclo (tratamiento, asignacion, cierre)."""
from ..api import ciclo, dispositivos, lotes, movimientos, recepciones
from ..fabrica import crear_app

app = crear_app("ecoraee-operaciones", [dispositivos.router, lotes.router, recepciones.router, movimientos.router, ciclo.router])
