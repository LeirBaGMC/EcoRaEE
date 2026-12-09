"""Identificador de correlacion por peticion: viaja del frontend a la API, al outbox, a SNS/SQS y a los logs."""
import re
import uuid
from contextvars import ContextVar

_actual: ContextVar[str] = ContextVar("id_correlacion", default="")
_VALIDO = re.compile(r"^[A-Za-z0-9\-_.]{8,64}$")


def normalizar(valor: str | None) -> str:
    """Acepta el del cliente solo si es seguro; si no, genera uno nuevo."""
    return valor if valor and _VALIDO.match(valor) else uuid.uuid4().hex


def fijar(valor: str) -> None:
    _actual.set(valor)


def actual() -> str:
    return _actual.get() or uuid.uuid4().hex
