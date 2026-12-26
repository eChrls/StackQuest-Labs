# Guía: pareja de transacciones

## Qué te están preguntando

Es el clásico *Two Sum*. En la entrevista importa menos el truco que el camino: decir en voz alta la versión sencilla, ver por qué es lenta y mejorarla con un motivo.

Antes de escribir, conviene confirmar tres dudas: qué devolver si no hay pareja, si puede haber importes repetidos y si importa cuál se elige cuando hay varias. El enunciado las responde, pero preguntarlas demuestra método.

## Paso 1: Una versión sencilla que funcione

Dos bucles `for` con índices prueban cada pareja una sola vez. El segundo empieza en `i + 1`, y con eso se resuelven dos reglas a la vez: ninguna transacción se empareja consigo misma y los índices salen ya ordenados.

Los tests pasan. El problema es el coste: con 200.000 importes serían unos 20.000 millones de comparaciones, es decir, **O(n²)**.

## Paso 2: Recordar lo ya visto

Para cada importe, la pareja que buscas es un número concreto: `objetivo - importe`. El segundo bucle solo servía para encontrarlo, y un `HashMap` responde a esa pregunta en tiempo constante.

El orden dentro del bucle es la clave:

1. Calcula lo que falta.
2. Mira si ya lo habías visto. Si está, has terminado.
3. Solo entonces guarda el importe actual.

Si guardaras antes de mirar, con un importe de 30 y un objetivo de 60 encontrarías el mismo 30 y lo contarías dos veces.

El coste baja a **O(n)** en tiempo, a cambio de **O(n)** en memoria.

## Errores habituales

- Guardar el importe antes de comprobarlo: empareja una transacción consigo misma.
- Olvidar el caso sin pareja: hay que devolver `null` al terminar el bucle.
- Ordenar la lista y perder los índices originales.

## Alternativas

Ordenar y avanzar con dos punteros usa O(n log n) y obliga a guardar los índices originales. Compensa si la lista ya llega ordenada o si la memoria es muy limitada.

## Preguntas que pueden seguir

- **¿Y si los importes tienen decimales?** Con coma flotante, `0.1 + 0.2` no es exactamente `0.3`. Para dinero real usa `BigDecimal` o céntimos en `long`.
- **¿Y si hay importes repetidos?** `putIfAbsent` conserva la primera posición; cualquiera de ellas valdría.
- **¿Y si piden todas las parejas?** Hay que guardar todas las posiciones de cada importe.
