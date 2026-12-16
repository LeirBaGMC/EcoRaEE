from datetime import datetime, timezone
from zoneinfo import ZoneInfo

ZONA_ECUADOR = ZoneInfo("America/Guayaquil")


def dia_ecuador(valor):
    if isinstance(valor, datetime):
        # SQL Server devuelve las marcas de tiempo de AWS sin zona horaria.
        instante = valor if valor.tzinfo else valor.replace(tzinfo=timezone.utc)
        return instante.astimezone(ZONA_ECUADOR).date()
    return valor
