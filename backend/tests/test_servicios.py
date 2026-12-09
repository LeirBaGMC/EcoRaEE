"""Los 3 microservicios juntos deben exponer exactamente las mismas rutas que el monolito, sin repetir ninguna."""
import os
import unittest

os.environ.setdefault("ECORAEE_JWT_SECRET", "x" * 40)

from app.main import app as monolito
from app.servicios.evidencias import app as evidencias
from app.servicios.identidad import app as identidad
from app.servicios.operaciones import app as operaciones


def _rutas(a):
    return {p for p in a.openapi()["paths"] if not p.startswith("/health")}


class TestServicios(unittest.TestCase):
    def test_cobertura_completa_sin_solapes(self):
        partes = [_rutas(identidad), _rutas(operaciones), _rutas(evidencias)]
        self.assertEqual(set().union(*partes), _rutas(monolito))
        self.assertEqual(sum(len(p) for p in partes), len(_rutas(monolito)))

    def test_cada_servicio_tiene_health(self):
        for a in (identidad, operaciones, evidencias):
            self.assertIn("/health/live", a.openapi()["paths"])
            self.assertIn("/health/ready", a.openapi()["paths"])


if __name__ == "__main__":
    unittest.main()
