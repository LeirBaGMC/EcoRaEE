"""Contrato S3 sin red ni credenciales AWS reales."""
import io
import unittest
from unittest.mock import patch

import boto3
from botocore.response import StreamingBody
from botocore.stub import Stubber

from app.integrations.almacenamiento import AlmacenamientoS3, ClaveInvalida


class TestS3(unittest.TestCase):
    def setUp(self):
        client = boto3.client('s3', region_name='us-east-1',
                              aws_access_key_id='testing', aws_secret_access_key='testing')
        with patch('boto3.client', return_value=client):
            self.storage = AlmacenamientoS3('evidencias-test')
        self.stub = Stubber(client)
        self.stub.activate()
        self.addCleanup(self.stub.deactivate)
        self.key = 'evidencias/2026/11/' + 'a' * 32 + '.pdf'

    def test_guardar_leer_y_eliminar(self):
        data = b'%PDF-test'
        stream = io.BytesIO(data)
        self.stub.add_response('put_object', {}, {
            'Bucket': 'evidencias-test', 'Key': self.key, 'Body': data,
            'ContentType': 'application/pdf', 'ServerSideEncryption': 'AES256'})
        self.stub.add_response('get_object', {'Body': StreamingBody(stream, len(data))},
                               {'Bucket': 'evidencias-test', 'Key': self.key})
        self.stub.add_response('delete_object', {}, {'Bucket': 'evidencias-test', 'Key': self.key})
        self.storage.guardar(self.key, data, 'application/pdf')
        self.assertEqual(self.storage.leer(self.key), data)
        self.assertTrue(stream.closed)
        self.storage.eliminar(self.key)
        self.stub.assert_no_pending_responses()

    def test_rechaza_claves_fuera_del_prefijo(self):
        for key in ('../archivo.pdf', '/archivo.pdf', 'otro/archivo.pdf'):
            with self.assertRaises(ClaveInvalida):
                self.storage.guardar(key, b'data', 'application/pdf')
            with self.assertRaises(ClaveInvalida):
                self.storage.leer(key)
            with self.assertRaises(ClaveInvalida):
                self.storage.eliminar(key)
