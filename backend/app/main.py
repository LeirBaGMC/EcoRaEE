from .api import admin, auth, ciclo, dispositivos, evidencias, flujo, lotes, movimientos, recepciones, seguimiento
from .fabrica import crear_app

# Monolito completo: se conserva para pruebas y para el despliegue en EC2.
app = crear_app("EcoRAEE Cloud API", [auth.router, dispositivos.router, lotes.router, recepciones.router, movimientos.router,
                                      ciclo.router, evidencias.router, flujo.router, seguimiento.router, admin.router])
