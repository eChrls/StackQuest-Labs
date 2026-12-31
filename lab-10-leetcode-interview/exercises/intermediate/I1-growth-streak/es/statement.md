# Racha de crecimiento

El equipo de operaciones mira el volumen diario de una métrica y quiere medir su tendencia: **cuántos días se pueden elegir, en orden, de modo que el valor siempre suba**.

Implementa la función y devuelve la longitud de la racha más larga. Los días elegidos no tienen que ser seguidos.

## Ejemplo

| Volúmenes | Resultado | Una racha posible |
|---|---|---|
| `7, 2, 8, 3, 9, 4, 10, 1, 11` | `5` | 7, 8, 9, 10, 11 |
| `9, 7, 5, 3, 1` | `1` | cualquier día suelto |
| `1, 2, 2, 3` | `3` | 1, 2, 3 |

## Reglas

- Se puede saltar días, pero no cambiar su orden.
- Cada valor debe ser estrictamente mayor que el anterior: dos iguales no cuentan.
- Una lista vacía devuelve `0`.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- Tu solución cuesta como mucho **O(n²)**.
- Para subir nota, sabes llegar a **O(n log n)** y explicar por qué funciona.
