# Subida y bajada

Una campaña funciona si la actividad de un usuario **sube hasta un máximo y después baja**. Marketing quiere medir cuántos días encajan en ese patrón.

Implementa la función: elige días en orden, sin que tengan que ser seguidos, de modo que la actividad suba siempre hasta un pico y luego baje siempre. Devuelve la longitud máxima.

## Ejemplo

| Actividad | Resultado | Un patrón posible |
|---|---|---|
| `3, 9, 5, 12, 7, 15, 4, 2` | `6` | 3, 9, 12, 15, 4, 2 |
| `1, 2, 3, 4` | `4` | solo subida |
| `1, 1, 1` | `1` | un día suelto |

## Reglas

- La subida y la bajada son estrictas: dos valores iguales no cuentan.
- Cualquiera de los dos lados puede faltar: solo subir o solo bajar también vale.
- Una lista vacía devuelve `0`.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- El coste es **O(n²)** o mejor.
- Sabes explicar por qué el pico se resta una vez.
