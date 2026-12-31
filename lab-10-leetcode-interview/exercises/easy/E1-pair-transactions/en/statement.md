# Pareja de transacciones

El equipo de conciliación recibe una lista de importes y necesita encontrar **las dos transacciones que suman exactamente un objetivo**.

Implementa la función y devuelve los índices de esas dos transacciones, de menor a mayor. Si no existe ninguna pareja, indica que no hay resultado: `None` en Python o `null` en Java.

## Ejemplo

| Importes | Objetivo | Resultado | Motivo |
|---|---|---|---|
| `20, 70, 110, 150` | `90` | `0, 1` | 20 + 70 = 90 |
| `10, 20, 30` | `100` | sin pareja | ninguna suma da 100 |
| `30, 30, 45` | `60` | `0, 1` | dos importes iguales son dos transacciones |

## Reglas

- No puedes usar la misma transacción dos veces.
- Puede haber importes repetidos y negativos.
- Si hay varias parejas válidas, sirve cualquiera.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- La lista se recorre una sola vez: coste **O(n)** en tiempo.
- Sabes explicar qué guardas en memoria y por qué.
