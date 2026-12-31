# Combinación de recompensas

Un programa de fidelización entrega recompensas de valores fijos. Para completar los puntos de un cliente, quieren usar **el menor número posible de recompensas que sume exactamente la cantidad pedida**.

Implementa la función y devuelve ese número.

## Ejemplo

| Recompensas | Puntos | Resultado | Motivo |
|---|---|---|---|
| `1, 5, 10, 25` | `37` | `4` | 25 + 10 + 1 + 1 |
| `1, 3, 4` | `6` | `2` | 3 + 3 |
| `3, 7` | `5` | `-1` | no se puede sumar 5 |

## Reglas

- Cada recompensa se puede usar todas las veces que haga falta.
- La suma debe ser exacta.
- Si no es posible, devuelve `-1`.
- Para `0` puntos no hace falta ninguna: devuelve `0`.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- El coste es proporcional a puntos × recompensas.
- Sabes explicar por qué no sirve elegir siempre la recompensa más grande.
