def codo(puntos, errores):
    """N más alejado de la recta entre extremos."""
    p_min, p_max = min(puntos), max(puntos)
    e_min, e_max = min(errores), max(errores)
    mejor_n, mejor_score = puntos[0], 0
    for n, e in zip(puntos, errores):
        x = (n - p_min) / (p_max - p_min)
        y = (e - e_min) / (e_max - e_min)
        score = 1 - x - y
        if score > mejor_score:
            mejor_n, mejor_score = n, score
    return mejor_n, mejor_score
