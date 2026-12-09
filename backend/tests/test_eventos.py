"""Outbox, publicador SNS y consumidor SQS idempotente (sin AWS ni BD reales)."""
import json
import os
import unittest
from contextlib import contextmanager
from datetime import datetime
from unittest.mock import MagicMock, patch

os.environ.setdefault("ECORAEE_JWT_SECRET", "x" * 40)

from sqlalchemy.exc import IntegrityError

from app.eventos import correlacion, outbox
from app.security import Actor
from app.services.dispositivo_service import registrar_dispositivo
from app import worker


def tx_con(sesion):
    @contextmanager
    def tx():
        yield sesion
    return tx


def fila(**kw):
    base = dict(id_outbox=1, id_evento="A1B2C3D4-0000-0000-0000-000000000001", tipo_evento="device.registered",
                version_evento=1, ocurrido_en=datetime(2026, 12, 9, 12, 0), origen="ecoraee-operaciones",
                id_correlacion="corr-12345678", carga='{"deviceId": 7}')
    base.update(kw)
    return base


class TestOutbox(unittest.TestCase):
    def test_sobre_tiene_el_contrato_v1(self):
        ev = outbox.sobre("device.registered", {"deviceId": 1}, id_correlacion="corr-12345678")
        self.assertEqual(set(ev), {"eventId", "eventType", "eventVersion", "occurredAt", "source", "correlationId", "payload"})
        self.assertEqual(ev["correlationId"], "corr-12345678")

    def test_registrar_usa_la_misma_sesion(self):
        s = MagicMock()
        ev = outbox.registrar(s, "device.registered", {"deviceId": 1})
        s.execute.assert_called_once()
        self.assertIn("INSERT INTO evento_outbox", str(s.execute.call_args[0][0]))
        self.assertEqual(s.execute.call_args[0][1]["id"], ev["eventId"])

    def test_registro_de_dispositivo_escribe_el_evento_en_su_transaccion(self):
        sesion = MagicMock()
        actor = Actor(1, frozenset({"GENERADOR"}), 3)
        datos = dict(tipo_registro="INDIVIDUAL", numero_serie="SER-1", id_categoria=1, condicion_declarada="ENCIENDE")
        with patch("app.db._Session", return_value=sesion), patch("app.services.dispositivo_service.repo") as repo, \
             patch("app.services.dispositivo_service.outbox") as ob:
            repo.crear.return_value = 10
            registrar_dispositivo(actor, datos)
        args = ob.registrar.call_args[0]
        self.assertIs(args[0], sesion)                      # misma sesion = mismo commit
        self.assertEqual(args[1], "device.registered")
        self.assertNotIn("numero_serie", json.dumps(args[2]))  # sin datos del equipo fisico
        sesion.commit.assert_called_once()

    def test_si_la_transaccion_falla_no_queda_evento(self):
        sesion = MagicMock()
        sesion.commit.side_effect = RuntimeError("BD caida")
        actor = Actor(1, frozenset({"GENERADOR"}), 3)
        datos = dict(tipo_registro="INDIVIDUAL", numero_serie="SER-1", id_categoria=1, condicion_declarada="ENCIENDE")
        with patch("app.db._Session", return_value=sesion), patch("app.services.dispositivo_service.repo") as repo:
            repo.crear.return_value = 10
            with self.assertRaises(RuntimeError):
                registrar_dispositivo(actor, datos)
        sesion.rollback.assert_called_once()

    def test_correlacion_rechaza_valores_inseguros(self):
        self.assertEqual(correlacion.normalizar("abc-12345678"), "abc-12345678")
        self.assertNotEqual(correlacion.normalizar("<script>"), "<script>")


class TestPublicador(unittest.TestCase):
    def test_publica_y_marca_publicado(self):
        s = MagicMock()
        s.execute.return_value.mappings.return_value.all.return_value = [fila()]
        sns = MagicMock()
        self.assertEqual(worker.publicar_pendientes(sns, "arn:tema", tx=tx_con(s)), 1)
        enviado = json.loads(sns.publish.call_args.kwargs["Message"])
        self.assertEqual(enviado["eventType"], "device.registered")
        self.assertEqual(enviado["correlationId"], "corr-12345678")
        self.assertIn("PUBLICADO", str(s.execute.call_args_list[-1][0][0]))

    def test_error_de_sns_suma_intento_y_no_marca_publicado(self):
        s = MagicMock()
        s.execute.return_value.mappings.return_value.all.return_value = [fila()]
        sns = MagicMock()
        sns.publish.side_effect = RuntimeError("sin red")
        self.assertEqual(worker.publicar_pendientes(sns, "arn:tema", tx=tx_con(s)), 0)
        ultimo = str(s.execute.call_args_list[-1][0][0])
        self.assertIn("intentos = intentos + 1", ultimo)
        self.assertIn("FALLIDO", ultimo)  # pasa a FALLIDO al llegar al maximo


class TestConsumidor(unittest.TestCase):
    MENSAJE = json.dumps({"eventId": "a1b2c3d4-0000-0000-0000-000000000001", "eventType": "device.registered",
                          "eventVersion": 1, "occurredAt": "2026-12-09T12:00:00.000+00:00",
                          "source": "ecoraee-operaciones", "correlationId": "corr-12345678", "payload": {"deviceId": 7}})

    def test_procesa_y_borra_el_mensaje(self):
        sqs = MagicMock()
        sqs.receive_message.return_value = {"Messages": [{"Body": self.MENSAJE, "ReceiptHandle": "r1", "MessageId": "m1"}]}
        self.assertEqual(worker.consumir(sqs, "url", tx=tx_con(MagicMock())), 1)
        sqs.delete_message.assert_called_once_with(QueueUrl="url", ReceiptHandle="r1")

    def test_duplicado_no_se_procesa_dos_veces_pero_se_borra(self):
        s = MagicMock()
        s.execute.side_effect = IntegrityError("INSERT", {}, Exception("PRIMARY KEY"))
        self.assertEqual(worker.procesar_mensaje(self.MENSAJE, tx=tx_con(s)), "duplicado")
        sqs = MagicMock()
        sqs.receive_message.return_value = {"Messages": [{"Body": self.MENSAJE, "ReceiptHandle": "r1"}]}
        worker.consumir(sqs, "url", tx=tx_con(s))
        sqs.delete_message.assert_called_once()

    def test_mensaje_invalido_no_se_borra_para_ir_a_la_dlq(self):
        sqs = MagicMock()
        sqs.receive_message.return_value = {"Messages": [{"Body": '{"basura": 1}', "ReceiptHandle": "r1"}]}
        self.assertEqual(worker.consumir(sqs, "url", tx=tx_con(MagicMock())), 0)
        sqs.delete_message.assert_not_called()


class TestCorrelacionHTTP(unittest.TestCase):
    def test_la_api_devuelve_el_id_de_correlacion(self):
        from fastapi.testclient import TestClient
        from app.servicios.identidad import app
        r = TestClient(app).get("/health/live", headers={"X-Correlation-ID": "demo-correlacion-1"})
        self.assertEqual(r.headers["X-Correlation-ID"], "demo-correlacion-1")


if __name__ == "__main__":
    unittest.main()
