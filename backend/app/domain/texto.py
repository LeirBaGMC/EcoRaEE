"""Validacion estricta de texto escrito por personas.

Las mismas reglas existen en el frontend (frontend/src/lib/validar.js). El backend
es la ultima barrera: rechaza texto sin sentido como "asdddddd" aunque el cliente
se salte la validacion del navegador.
"""
import re
import unicodedata

from .zonas import PARROQUIAS

LETRA = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ"
VOCALES = set("aeiouáéíóúüyAEIOUÁÉÍÓÚÜY")

# Caracteres permitidos en texto libre: letras, numeros, espacio y puntuacion comun.
_PERMITIDOS = re.compile(rf"^[{LETRA}0-9 .,;:()#/&'°º\-]+$")
_SOLO_NOMBRE = re.compile(rf"^[{LETRA} .'\-]+$")
_PALABRA = re.compile(rf"[{LETRA}]+")
_CODIGO = re.compile(r"^[A-Z0-9]+(?:-[A-Z0-9]+)*$")
_SERIE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\-_/.]*$")
_USUARIO = re.compile(r"^[a-z0-9]+(?:[._-][a-z0-9]+)*$")
_CORREO = re.compile(r"^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$")
SEPARADOR_ZONA = " · "


def limpiar(valor) -> str:
    """Quita espacios al inicio y al final y junta espacios repetidos."""
    return re.sub(r"\s+", " ", str(valor or "")).strip()


def _sin_tildes(p: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", p) if unicodedata.category(c) != "Mn").lower()


def problema_texto(valor: str) -> str | None:
    """Devuelve el motivo por el que el texto parece escrito al azar, o None si es aceptable."""
    if not _PERMITIDOS.match(valor):
        return "Usa solo letras, números, espacios y signos básicos (. , - / # ( ))."
    if not _PALABRA.search(valor):
        return "Debe contener al menos una palabra."
    for palabra in _PALABRA.findall(valor):
        p = _sin_tildes(palabra)
        if re.search(r"(.)\1\1", p):
            return "No repitas la misma letra tres veces seguidas."
        if re.search(r"(.{2,4})\1\1", p):
            return "El texto parece escrito al azar; escribe palabras reales."
        if len(p) > 4 and not any(c in VOCALES for c in p):
            return "El texto parece escrito al azar; escribe palabras reales."
        if re.search(r"[^aeiouy]{5,}", p):
            return "El texto parece escrito al azar; escribe palabras reales."
        if len(p) > 25:
            return "Hay una palabra demasiado larga."
    return None


def texto_libre(valor, minimo: int = 3, maximo: int = 120, opcional: bool = False) -> str | None:
    v = limpiar(valor)
    if not v:
        if opcional:
            return None
        raise ValueError("Este campo es obligatorio.")
    if len(v) < minimo:
        raise ValueError(f"Escribe al menos {minimo} caracteres.")
    if len(v) > maximo:
        raise ValueError(f"Máximo {maximo} caracteres.")
    motivo = problema_texto(v)
    if motivo:
        raise ValueError(motivo)
    return v


def nombre_lugar(valor, maximo: int = 80) -> str:
    """Ciudades y lugares: solo letras, espacios, punto, apostrofo y guion."""
    v = texto_libre(valor, minimo=3, maximo=maximo)
    if not _SOLO_NOMBRE.match(v):
        raise ValueError("Usa solo letras y espacios.")
    return v


def codigo(valor, maximo: int = 20) -> str:
    v = limpiar(valor).upper()
    if not 2 <= len(v) <= maximo or not _CODIGO.match(v):
        raise ValueError(f"Usa de 2 a {maximo} letras o números en mayúscula, separados por guion (ej. REC-NORTE).")
    return v


def numero_serie(valor, maximo: int = 60) -> str | None:
    v = limpiar(valor)
    if not v:
        return None
    if len(v) > maximo or not _SERIE.match(v):
        raise ValueError("Usa letras, números y los signos - _ / . sin espacios.")
    return v


def nombre_usuario(valor) -> str:
    v = limpiar(valor).lower()
    if not 3 <= len(v) <= 50 or not _USUARIO.match(v):
        raise ValueError("Usa de 3 a 50 letras minúsculas o números, separados por punto, guion o guion bajo (ej. ana.perez).")
    return v


def correo(valor) -> str:
    v = limpiar(valor).lower()
    if len(v) > 150 or not _CORREO.match(v):
        raise ValueError("Escribe un correo válido, por ejemplo nombre@dominio.com.")
    return v


def zona_referencial(valor) -> str:
    """Formato: "<parroquia> (<zona>)" del catalogo, opcionalmente " · <referencia>"."""
    v = limpiar(valor)
    lugar, _, referencia = v.partition(SEPARADOR_ZONA)
    if lugar not in PARROQUIAS:
        raise ValueError("Elige un sector de Quito de la lista.")
    if referencia:
        referencia = texto_libre(referencia, minimo=3, maximo=120 - len(lugar) - len(SEPARADOR_ZONA))
        return f"{lugar}{SEPARADOR_ZONA}{referencia}"
    return lugar
