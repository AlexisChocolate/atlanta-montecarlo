from random import uniform

from raycasting import dentro


def estimar(anillos, n_puntos, caja):
    """Área estimada con n_puntos al azar."""
    x_min, x_max, y_min, y_max = caja
    aciertos = 0
    for _ in range(n_puntos):
        x = uniform(x_min, x_max)
        y = uniform(y_min, y_max)
        if dentro(x, y, anillos):
            aciertos += 1
    area_caja = (x_max - x_min) * (y_max - y_min)
    return area_caja * aciertos / n_puntos

def area_cordon(anillos):
    """Área exacta del polígono (Shoelace)."""
    suma = 0
    for lado in anillos:
        sig = lado[1:] + lado[:1]
        for (xa, ya), (xb, yb) in zip(lado, sig):
            suma += xa * yb - xb * ya
    return abs(suma) / 2
