"""Fabrica de aplicaciones. Cada servicio de EcoRAEE crea su app con los routers que le corresponden.
Todo lo comun (CORS, manejo de errores de negocio, health checks) vive aqui una sola vez."""
from typing import Iterable

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import load_settings
from .db import comprobar_conexion
from .eventos import correlacion
from .domain.errors import ConflictoError, NoEncontradoError, PermisoDenegadoError, ReglaNegocioError


def crear_app(titulo: str, routers: Iterable[APIRouter], version: str = "0.1.0") -> FastAPI:
    app = FastAPI(title=titulo, version=version)
    s = load_settings()
    if s.cors_origins:
        app.add_middleware(CORSMiddleware, allow_origins=list(s.cors_origins), allow_methods=["*"], allow_headers=["*"])

    @app.middleware("http")
    async def id_correlacion(request: Request, call_next):
        corr = correlacion.normalizar(request.headers.get("X-Correlation-ID"))
        correlacion.fijar(corr)
        respuesta = await call_next(request)
        respuesta.headers["X-Correlation-ID"] = corr
        return respuesta

    @app.exception_handler(ReglaNegocioError)
    async def regla_handler(_: Request, exc: ReglaNegocioError):
        if isinstance(exc, PermisoDenegadoError):
            status = 403
        elif isinstance(exc, NoEncontradoError):
            status = 404
        elif isinstance(exc, ConflictoError):
            status = 409
        else:
            status = 422
        return JSONResponse(status_code=status, content={"error": exc.codigo, "mensaje": exc.mensaje})

    @app.get("/health")
    def health():
        return {"estado": "ok", "servicio": titulo}

    @app.get("/health/live")
    def health_live():
        return {"estado": "ok"}

    @app.get("/health/ready")
    def health_ready():
        try:
            comprobar_conexion()
        except Exception:
            return JSONResponse(status_code=503, content={"estado": "no_disponible", "dependencia": "base_de_datos"})
        return {"estado": "listo"}

    for r in routers:
        app.include_router(r)
    return app
