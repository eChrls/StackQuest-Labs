# Eventos equilibrados

El registro de eventos marca con símbolos dónde empieza y termina cada bloque. Antes de procesar una línea hay que comprobar que **todos los bloques se cierran, y en el orden correcto**.

Implementa la función: devuelve verdadero si la línea está equilibrada y falso si no.

Los pares son `()`, `[]`, `{}` y `<>`.

## Ejemplo

| Línea | Resultado | Motivo |
|---|---|---|
| `PAYMENT[AUTH{OK}]` | equilibrada | cada bloque se cierra dentro del que lo contiene |
| `([)]` | no | los corchetes y los paréntesis se cruzan |
| `((` | no | quedan bloques abiertos |
| *(vacía)* | equilibrada | no hay nada sin cerrar |

## Reglas

- El texto normal se ignora.
- Un cierre debe corresponder al último bloque que sigue abierto.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- La línea se recorre una sola vez: coste **O(n)**.
- Sabes explicar por qué no basta con contar símbolos.
