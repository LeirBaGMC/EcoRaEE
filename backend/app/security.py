"""Identidad. El actor sale del token firmado por el servidor y de la BD, nunca del cliente.

LOCAL y MVP AWS: usuario + contrasena (bcrypt) -> token JWT firmado (PyJWT, HS256).
Cognito queda como mejora futura; no es un requisito del despliegue MVP.
Los roles se leen de la BD en cada peticion, no del token, para que quitar un rol surta efecto ya.
"""
import os
import time
from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

_bearer = HTTPBearer(auto_error=False)
TOKEN_MINUTOS = 60


@dataclass(frozen=True)
class Actor:
    id_usuario: int
    roles: frozenset
    id_organizacion: Optional[int] = None
    id_centro: Optional[int] = None
    version_clave: int = 0
    requiere_cambiar_clave: bool = False


def _secreto() -> str:
    s = os.environ.get("ECORAEE_JWT_SECRET", "")
    if len(s) < 32:
        raise RuntimeError("ECORAEE_JWT_SECRET debe tener al menos 32 caracteres")
    return s


def hash_password(plana: str) -> str:
    import bcrypt  # biblioteca mantenida, nada de criptografia propia
    return bcrypt.hashpw(plana.encode(), bcrypt.gensalt()).decode()


def verify_password(plana: str, hash_guardado: str) -> bool:
    import bcrypt
    try:
        return bcrypt.checkpw(plana.encode(), hash_guardado.encode())
    except ValueError:
        return False


def create_token(id_usuario: int, ahora: Optional[float] = None, *, version_clave: int = 0) -> str:
    t = int(ahora if ahora is not None else time.time())
    return jwt.encode({"sub": str(id_usuario), "iat": t, "exp": t + TOKEN_MINUTOS * 60, "cv": version_clave}, _secreto(), algorithm="HS256")


def decode_token(token: str) -> int:
    return _datos_token(token)[0]


def _datos_token(token: str) -> tuple[int, int]:
    try:
        datos = jwt.decode(token, _secreto(), algorithms=["HS256"])
        return int(datos["sub"]), int(datos.get("cv", 0))
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Token invalido o vencido")


def get_session_actor(cred: Optional[HTTPAuthorizationCredentials] = Depends(_bearer)) -> Actor:
    if cred is None:
        raise HTTPException(status_code=401, detail="Falta autenticacion")
    id_usuario, version_clave = _datos_token(cred.credentials)
    from .persistence.usuarios import cargar_actor  # import tardio: evita ciclo
    actor = cargar_actor(id_usuario)
    if actor is None or actor.version_clave != version_clave:
        raise HTTPException(status_code=401, detail="La sesión ya no es válida")
    return actor


def get_current_actor(actor: Actor = Depends(get_session_actor)) -> Actor:
    if actor.requiere_cambiar_clave:
        raise HTTPException(status_code=403, detail="Cambia tu contraseña temporal para continuar")
    return actor
