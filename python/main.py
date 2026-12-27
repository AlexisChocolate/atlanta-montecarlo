import json
import random
from pathlib import Path

from codo import codo
from montecarlo import area_cordon, estimar

PUNTOS = [100, 300, 500, 1000, 2000, 3000, 5000, 10000, 20000]
ERRORES = [11.02, 6.18, 4.84, 3.58, 2.42, 2.08, 1.58, 1.13, 0.80]  # Tabla II del informe

random.seed(2026)
lago = json.loads(Path(__file__).with_name("titicaca.json").read_text())
anillos = lago["loops"]
caja = lago["box"]
referencia = area_cordon(anillos) / 1e6
print(f"Area de referencia (cordon): {referencia:.1f} km2")
for puntos in (100, 1000, 5000):
    estimado = estimar(anillos, puntos, caja) / 1e6
    error = abs(estimado - referencia) / referencia * 100
    print(f"{puntos:>5} puntos: {estimado:.1f} km2   error {error:.2f} %")
mejor_n, puntaje = codo(PUNTOS, ERRORES)
print(f"Codo: {mejor_n} puntos (puntaje {puntaje:.3f})")
