import unittest

from pydantic import ValidationError

from app.api.schemas import CentroIn, DispositivoIn, OrganizacionIn, SolicitudIn, UsuarioIn
from app.domain import texto as tx
from app.domain.zonas import PARROQUIAS, ZONAS


class TestTextoLibre(unittest.TestCase):
    def test_acepta_texto_real(self):
        for bueno in ("Fundación ReCircuito", "Av. Amazonas y Naciones Unidas", "Laptop con pantalla rota",
                      "Aula de informática 3", "Schneider Electric", "Centro de acopio Norte (bodega #2)"):
            self.assertEqual(tx.texto_libre(bueno), bueno)

    def test_rechaza_texto_al_azar(self):
        for malo in ("asdddddddddddddddddddd", "aaa", "sdfghjk", "asdasdasd", "qwrtzpl casa", "jajajaja",
                     "<script>", "x" * 30 + "a"):
            with self.assertRaises(ValueError, msg=malo):
                tx.texto_libre(malo)

    def test_limpia_espacios_y_valida_longitud(self):
        self.assertEqual(tx.texto_libre("  Centro   Norte "), "Centro Norte")
        with self.assertRaises(ValueError):
            tx.texto_libre("ab")
        with self.assertRaises(ValueError):
            tx.texto_libre("   ")
        self.assertIsNone(tx.texto_libre("  ", opcional=True))

    def test_formatos(self):
        self.assertEqual(tx.codigo(" pf-rec "), "PF-REC")
        self.assertEqual(tx.nombre_usuario("Ana.Perez"), "ana.perez")
        self.assertEqual(tx.correo(" Ana@Dominio.com "), "ana@dominio.com")
        self.assertEqual(tx.nombre_lugar("San Antonio de Pichincha"), "San Antonio de Pichincha")
        for funcion, malo in ((tx.codigo, "PF REC"), (tx.codigo, "-REC"), (tx.nombre_usuario, "ana perez"),
                              (tx.correo, "ana@dominio"), (tx.nombre_lugar, "Quito 2"), (tx.numero_serie, "AB 12")):
            with self.assertRaises(ValueError, msg=malo):
                funcion(malo)


class TestZonas(unittest.TestCase):
    def test_catalogo_completo(self):
        self.assertEqual(sum(len(v) for v in ZONAS.values()), 65)   # 32 urbanas + 33 rurales
        self.assertIn("Iñaquito (Quito Norte)", PARROQUIAS)

    def test_zona_con_y_sin_referencia(self):
        self.assertEqual(tx.zona_referencial("Iñaquito (Quito Norte)"), "Iñaquito (Quito Norte)")
        self.assertEqual(tx.zona_referencial("Iñaquito (Quito Norte) · Av. Amazonas y Naciones Unidas"),
                         "Iñaquito (Quito Norte) · Av. Amazonas y Naciones Unidas")
        for mala in ("asdddddddddddddddddddd", "Quito Norte, La Carolina", "Iñaquito (Quito Norte) · asdddd"):
            with self.assertRaises(ValueError, msg=mala):
                tx.zona_referencial(mala)


class TestEsquemas(unittest.TestCase):
    def test_solicitud_rechaza_zona_libre(self):
        with self.assertRaises(ValidationError):
            SolicitudIn(id_lote=1, modalidad="RECOLECCION", zona_referencial="asdddddddddddddddddddd")
        self.assertEqual(SolicitudIn(id_lote=1, modalidad="RECOLECCION", zona_referencial="Solanda (Quito Sur)").zona_referencial,
                         "Solanda (Quito Sur)")

    def test_admin_rechaza_basura(self):
        with self.assertRaises(ValidationError):
            OrganizacionIn(ruc="0990000001001", nombre="asdddd", tipo_persona="JURIDICA", ciudad="Quito", tipos_actor=["GENERADOR"])
        with self.assertRaises(ValidationError):
            CentroIn(codigo_centro="PF REC", nombre="Centro Norte", tipo_centro="RECOLECCION", ciudad="Quito", id_organizacion=1)
        with self.assertRaises(ValidationError):
            UsuarioIn(correo="ana@x.com", nombre_usuario="ana", nombre_visible="qqqqq", contrasena="x" * 10,
                      roles=["GENERADOR"], id_organizacion=1)

    def test_dispositivo_marca_opcional(self):
        d = DispositivoIn(tipo_registro="INDIVIDUAL", id_categoria=1, condicion_declarada="ENCIENDE", marca="  ", numero_serie="SN-001")
        self.assertIsNone(d.marca)
        with self.assertRaises(ValidationError):
            DispositivoIn(tipo_registro="INDIVIDUAL", id_categoria=1, condicion_declarada="ENCIENDE", marca="zzzzz")


if __name__ == "__main__":
    unittest.main()
