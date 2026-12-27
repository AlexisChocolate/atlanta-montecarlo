def dentro(x, y, anillos):
    """True si el punto (x, y) cae en el agua."""
    interior = False
    for borde in anillos:
        xa, ya = borde[-1]
        for xb, yb in borde:
            if (ya > y) != (yb > y):
                avance = (y - ya) / (yb - ya)
                x_corte = xa + (xb - xa) * avance
                if x < x_corte:
                    interior = not interior
            xa, ya = xb, yb
    return interior
