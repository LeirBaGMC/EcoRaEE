"""Transactional Outbox: el evento se guarda con la MISMA sesion (y commit) que el cambio de negocio.
Si la transaccion se revierte, el evento tampoco existe. Un proceso aparte (app.worker) lo publica en SNS."""
import json
import uuid
from datetime import datetime, timezone

from sqlalchemy import text

from . import correlacion

ORIGEN = "ecoraee-operaciones"


def sobre(tipo: str, carga: dict, version: int = 1, id_correlacion: str | None = None) -> dict:
    """Formato comun del evento (contrato v1). Sin datos sensibles en la carga."""
    return {
        "eventId": str(uuid.uuid4()),
        "eventType": tipo,
        "eventVersion": version,
        "occurredAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
        "source": ORIGEN,
        "correlationId": id_correlacion or correlacion.actual(),
        "payload": carga,
    }


def registrar(sesion, tipo: str, carga: dict, version: int = 1) -> dict:
    evento = sobre(tipo, carga, version)
    sesion.execute(text(
        "INSERT INTO evento_outbox (id_evento, tipo_evento, version_evento, ocurrido_en, origen, id_correlacion, carga) "
        "VALUES (:id, :tipo, :ver, :fecha, :origen, :corr, :carga)"),
        {"id": evento["eventId"], "tipo": tipo, "ver": version,
         "fecha": datetime.fromisoformat(evento["occurredAt"]).replace(tzinfo=None),
         "origen": ORIGEN, "corr": evento["correlationId"],
         "carga": json.dumps(carga, ensure_ascii=False, default=str)})
    return evento
