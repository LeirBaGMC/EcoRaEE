"""Carga el esquema en RDS y crea el administrador inicial. Se ejecuta UNA vez como tarea de ECS
(RDS es privado: solo se llega desde dentro de la VPC).

  python -m scripts.cargar_esquema

Usa ECORAEE_DB_URL (apunta a la base ecoraee_cloud) y ECORAEE_ADMIN_CLAVE (desde Secrets Manager).
Es idempotente: el script SQL crea solo lo que falta y el administrador no se duplica."""
import os
import re
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

SQL = Path(__file__).resolve().parent.parent / "ecoraee_cloud_sqlserver.sql"
MIGRACIONES = Path(__file__).resolve().parent.parent / "migraciones"
ADMIN = "admin"


def lotes_sql(contenido: str):
    """Parte el script por las lineas GO, como hace sqlcmd."""
    for lote in re.split(r"^\s*GO\s*$", contenido, flags=re.MULTILINE | re.IGNORECASE):
        if lote.strip():
            yield lote


def cargar_esquema(url_app: str) -> None:
    url_master = make_url(url_app).set(database="master")
    motor = create_engine(url_master, isolation_level="AUTOCOMMIT")
    with motor.connect() as c:
        existe = c.execute(text("SELECT OBJECT_ID(N'ecoraee_cloud.dbo.rol')")).scalar()
        if existe:
            print("El esquema base ya existe; no se vuelve a ejecutar.")
        else:
            for i, lote in enumerate(lotes_sql(SQL.read_text(encoding="utf-8")), 1):
                c.exec_driver_sql(lote)
                print(f"Lote {i} ejecutado")
            print("Esquema cargado.")
        # Migraciones numeradas: cada una es idempotente, se aplican siempre en orden.
        for archivo in sorted(MIGRACIONES.glob("*.sql")):
            for lote in lotes_sql(archivo.read_text(encoding="utf-8")):
                c.exec_driver_sql(lote)
            print(f"Migracion aplicada: {archivo.name}")


def crear_admin() -> None:
    clave = os.environ.get("ECORAEE_ADMIN_CLAVE", "")
    if len(clave) < 12:
        raise SystemExit("ECORAEE_ADMIN_CLAVE no definida o muy corta")
    from app.db import init_engine
    from .crear_usuario import crear_usuario

    with init_engine().connect() as c:
        if c.execute(text("SELECT 1 FROM usuario WHERE nombre_usuario=:n"), {"n": ADMIN}).scalar():
            print("El administrador ya existe.")
            return
    crear_usuario(ADMIN, clave, ["ADMINISTRADOR"], ruc="1790000000001")
    print("Administrador creado.")


if __name__ == "__main__":
    cargar_esquema(os.environ["ECORAEE_DB_URL"])
    crear_admin()
