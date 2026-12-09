"""Worker de eventos (servicio ECS aparte, sin puerto):
  1) Publicador: lee el outbox (PENDIENTE) y publica en SNS. Reintenta; a los 5 fallos marca FALLIDO.
  2) Consumidor: lee la cola SQS (long polling) y registra cada evento UNA vez en evento_procesado.
     SQS entrega "al menos una vez": un duplicado se detecta por la clave id_evento y solo se borra.
     Si el procesamiento falla, el mensaje no se borra: vuelve a la cola y tras 5 recepciones va a la DLQ.

  python -m app.worker
"""
import json
import logging
import os
import signal
import time
from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from .db import transaccion

MAX_INTENTOS = 5
log = logging.getLogger("ecoraee.worker")


def _log(nivel: int, mensaje: str, **campos) -> None:
    """Log estructurado (una linea JSON) para CloudWatch Logs Insights."""
    log.log(nivel, json.dumps({"mensaje": mensaje, **campos}, ensure_ascii=False, default=str))


def publicar_pendientes(sns, tema_arn: str, lote: int = 10, tx=transaccion) -> int:
    publicados = 0
    with tx() as s:
        # UPDLOCK + READPAST: si hubiera dos workers, no toman la misma fila.
        filas = s.execute(text(
            "SELECT TOP (:n) id_outbox, id_evento, tipo_evento, version_evento, ocurrido_en, origen, id_correlacion, carga "
            "FROM evento_outbox WITH (UPDLOCK, READPAST, ROWLOCK) WHERE estado='PENDIENTE' ORDER BY id_outbox"),
            {"n": lote}).mappings().all()
        for f in filas:
            mensaje = {"eventId": str(f["id_evento"]).lower(), "eventType": f["tipo_evento"],
                       "eventVersion": f["version_evento"], "occurredAt": f["ocurrido_en"].isoformat(),
                       "source": f["origen"], "correlationId": f["id_correlacion"], "payload": json.loads(f["carga"])}
            try:
                sns.publish(TopicArn=tema_arn, Message=json.dumps(mensaje, ensure_ascii=False),
                            MessageAttributes={"eventType": {"DataType": "String", "StringValue": f["tipo_evento"]}})
            except Exception as exc:  # error de red o permisos: se reintenta en la siguiente vuelta
                s.execute(text("UPDATE evento_outbox SET intentos = intentos + 1, ultimo_error = :e, "
                               "estado = CASE WHEN intentos + 1 >= :max THEN 'FALLIDO' ELSE estado END WHERE id_outbox = :id"),
                          {"e": str(exc)[:400], "max": MAX_INTENTOS, "id": f["id_outbox"]})
                _log(logging.WARNING, "publicacion_fallida", eventId=mensaje["eventId"], correlationId=f["id_correlacion"], error=str(exc)[:200])
                continue
            s.execute(text("UPDATE evento_outbox SET estado='PUBLICADO', publicado_en=SYSUTCDATETIME(), intentos=intentos+1 "
                           "WHERE id_outbox=:id"), {"id": f["id_outbox"]})
            publicados += 1
            _log(logging.INFO, "evento_publicado", eventId=mensaje["eventId"], eventType=f["tipo_evento"], correlationId=f["id_correlacion"])
    return publicados


def procesar_mensaje(cuerpo: str, tx=transaccion) -> str:
    """Devuelve 'procesado' o 'duplicado'. Lanza excepcion si el mensaje es invalido (ira a la DLQ)."""
    ev = json.loads(cuerpo)
    for campo in ("eventId", "eventType", "correlationId", "occurredAt", "payload"):
        if campo not in ev:
            raise ValueError(f"Evento sin {campo}")
    resumen = f"{ev['eventType']} v{ev.get('eventVersion', 1)} {json.dumps(ev['payload'], ensure_ascii=False)}"[:400]
    try:
        with tx() as s:
            s.execute(text("INSERT INTO evento_procesado (id_evento, tipo_evento, id_correlacion, ocurrido_en, resumen) "
                           "VALUES (:id, :tipo, :corr, :fecha, :res)"),
                      {"id": ev["eventId"], "tipo": ev["eventType"], "corr": ev["correlationId"],
                       "fecha": datetime.fromisoformat(ev["occurredAt"]).astimezone(timezone.utc).replace(tzinfo=None),
                       "res": resumen})
    except IntegrityError:
        return "duplicado"
    return "procesado"


def consumir(sqs, cola_url: str, espera: int = 10, tx=transaccion) -> int:
    r = sqs.receive_message(QueueUrl=cola_url, MaxNumberOfMessages=10, WaitTimeSeconds=espera)
    hechos = 0
    for m in r.get("Messages", []):
        try:
            resultado = procesar_mensaje(m["Body"], tx)
        except Exception as exc:
            _log(logging.ERROR, "procesamiento_fallido", messageId=m.get("MessageId"), error=str(exc)[:200])
            continue  # no se borra: SQS lo reintenta y luego lo manda a la DLQ
        sqs.delete_message(QueueUrl=cola_url, ReceiptHandle=m["ReceiptHandle"])
        hechos += 1
        _log(logging.INFO, f"evento_{resultado}", messageId=m.get("MessageId"))
    return hechos


def main() -> None:  # pragma: no cover - bucle de produccion
    import boto3
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    region = os.environ.get("AWS_REGION") or None
    tema, cola = os.environ["ECORAEE_SNS_TOPIC_ARN"], os.environ["ECORAEE_SQS_URL"]
    sns, sqs = boto3.client("sns", region_name=region), boto3.client("sqs", region_name=region)
    activo = {"si": True}
    signal.signal(signal.SIGTERM, lambda *_: activo.update(si=False))  # ECS detiene con SIGTERM
    _log(logging.INFO, "worker_iniciado")
    while activo["si"]:
        try:
            publicar_pendientes(sns, tema)
            consumir(sqs, cola)
        except Exception as exc:  # BD o AWS no disponibles: esperar y reintentar con pausa creciente
            _log(logging.ERROR, "vuelta_fallida", error=str(exc)[:200])
            time.sleep(5)
    _log(logging.INFO, "worker_detenido")


if __name__ == "__main__":
    main()
