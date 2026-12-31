# Guía: subida y bajada

## Qué te están preguntando

Es la *subsecuencia bitónica más larga*. Parece nuevo, pero es la racha de crecimiento (I1) usada dos veces. Se evalúa si sabes descomponer un problema en otros que ya conoces.

Si se fija un día como pico, lo que pasa antes y lo que pasa después son independientes. Basta con resolver cada lado y probar todos los picos.

## Paso 1: La mejor subida hasta cada día

`rising[i]` es la longitud de la mejor subida que termina en el día `i`. Se obtiene mirando los días anteriores con un valor menor, igual que en I1.

Con solo este lado se resuelven los casos que únicamente suben.

## Paso 2: La mejor bajada desde cada día y la unión

`falling[i]` es la mejor bajada que **empieza** en el día `i`. Es el mismo cálculo mirando hacia delante. Hay que recorrer los días **del último al primero**, porque cada uno depende de los que tiene detrás.

Con `i` como pico, la longitud total es `rising[i] + falling[i] - 1`. El menos uno está porque el pico cuenta en los dos lados.

Los casos con un solo lado salen solos: el lado que falta vale uno, que es el propio pico.

El coste es **O(n²)** en tiempo y **O(n)** en memoria.

## Errores habituales

- No restar el pico: el resultado sale uno más alto.
- Calcular la bajada de izquierda a derecha, usando valores que aún no están listos.
- Buscar el máximo de la lista y usarlo como pico: el mejor pico puede ser otro.

## Alternativas

Cada lado se puede calcular en O(n log n) con la búsqueda binaria del segundo paso de I1.

## Preguntas que pueden seguir

- **¿Y si fuera obligatorio que haya subida y bajada?** Solo valen los picos con los dos lados mayores que uno.
- **¿Y si se permitieran valores iguales?** Cambia la comparación de `<` a `<=` en los dos lados.
