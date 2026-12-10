"""Sectores del Distrito Metropolitano de Quito para la zona referencial de una solicitud.

Lista de parroquias urbanas (32) y rurales (33) agrupadas por zona. Es la unica fuente:
el frontend la recibe en GET /catalogos (clave "zonas").
"""

ZONAS: dict[str, list[str]] = {
    "Quito Norte": [
        "Belisario Quevedo", "Carcelén", "Cochapamba", "Comité del Pueblo", "Concepción", "Cotocollao",
        "El Condado", "El Inca", "Iñaquito", "Jipijapa", "Kennedy", "Mariscal Sucre", "Ponceano", "Rumipamba",
    ],
    "Quito Centro": ["Centro Histórico", "Itchimbía", "La Libertad", "Puengasí", "San Juan"],
    "Quito Sur": [
        "Chilibulo", "Chillogallo", "Chimbacalle", "Guamaní", "La Argelia", "La Ecuatoriana", "La Ferroviaria",
        "La Magdalena", "La Mena", "Quitumbe", "San Bartolo", "Solanda", "Turubamba",
    ],
    "Valle de Tumbaco": ["Checa", "Cumbayá", "El Quinche", "Pifo", "Puembo", "Tababela", "Tumbaco", "Yaruquí"],
    "Valle de Los Chillos": ["Alangasí", "Amaguaña", "Conocoto", "Guangopolo", "La Merced", "Píntag"],
    "Norte rural": [
        "Calderón", "Guayllabamba", "Llano Chico", "Nayón", "Pomasqui", "San Antonio de Pichincha", "Zámbiza",
    ],
    "Noroccidente y otras rurales": [
        "Atahualpa", "Calacalí", "Chavezpamba", "Gualea", "Lloa", "Nanegal", "Nanegalito", "Nono", "Pacto",
        "Perucho", "Puéllaro", "San José de Minas",
    ],
}

# Texto exacto que se guarda: "Iñaquito (Quito Norte)".
PARROQUIAS: frozenset[str] = frozenset(f"{p} ({z})" for z, lista in ZONAS.items() for p in lista)
