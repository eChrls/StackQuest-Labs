# Grupos de fraude

El sistema antifraude pinta los pagos en una cuadrícula: `1` es sospechoso y `0` es limpio. Los sospechosos que se tocan suelen venir del mismo ataque, así que el equipo quiere saber **cuántos grupos distintos hay**.

Implementa la función y devuelve el número de grupos.

## Ejemplo

```text
1 1 0 0
1 1 0 0
0 0 1 0
0 0 0 1
```

Resultado: `3`. El bloque de cuatro es un grupo, y las otras dos celdas solo se tocan en diagonal.

## Reglas

- Dos celdas están unidas si se tocan en horizontal o en vertical, nunca en diagonal.
- Un grupo puede tener cualquier forma, y una celda suelta también es un grupo.
- Una cuadrícula vacía tiene `0` grupos.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- Cada celda se procesa un número fijo de veces: coste **O(filas × columnas)**.
- Sabes explicar cuándo marcas una celda como vista y por qué en ese momento.
