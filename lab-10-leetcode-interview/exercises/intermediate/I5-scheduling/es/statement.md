# Planificación de ventanas

El equipo de sistemas solo puede atender una intervención a la vez. Con las ventanas solicitadas para la noche, quiere saber **cuántas puede hacer como máximo sin que se solapen**.

Implementa la función. Cada ventana es un inicio y un fin. Devuelve el número máximo de ventanas compatibles.

## Ejemplo

| Ventanas | Resultado | Una selección posible |
|---|---|---|
| `1-3, 2-4, 3-5, 5-7` | `3` | 1-3, 3-5, 5-7 |
| `1-10, 2-3, 4-5, 6-7` | `3` | 2-3, 4-5, 6-7 |
| `0-2, 2-3` | `2` | una empieza justo cuando acaba la otra |

## Reglas

- El inicio está incluido y el fin no: `0-2` y `2-3` son compatibles.
- Las ventanas pueden llegar en cualquier orden.
- Todas valen lo mismo: importa cuántas se hacen, no cuánto duran.
- Sin ventanas, el resultado es `0`.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- El coste es **O(n log n)**.
- Sabes justificar por qué tu criterio de elección siempre da el máximo.
