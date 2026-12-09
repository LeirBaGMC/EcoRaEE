"""Bootstrap manual: python -m scripts.crear_admin. No recibe claves por argumentos."""
from getpass import getpass

from .crear_usuario import crear_usuario


def main():
    nombre = input("Nombre del administrador: ").strip()
    if not nombre or len(nombre) > 50:
        raise SystemExit("Nombre requerido, maximo 50 caracteres")
    clave = getpass("Clave (minimo 12 caracteres): ")
    if len(clave) < 12 or len(clave.encode()) > 72:
        raise SystemExit("Usa al menos 12 caracteres y como maximo 72 bytes")
    if clave != getpass("Repite la clave: "):
        raise SystemExit("Las claves no coinciden")
    crear_usuario(nombre, clave, ["ADMINISTRADOR"])
    print("Administrador creado. Completa la organizacion desde la aplicacion.")


if __name__ == "__main__":
    main()
