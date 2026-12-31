# Guía: racha de crecimiento

## Qué te están preguntando

Es la *subsecuencia creciente más larga*. Se evalúa si reconoces la **programación dinámica**: resolver casos pequeños una sola vez y reutilizarlos.

La fuerza bruta probaría cada subconjunto de días, 2ⁿ en total. Y elegir siempre el siguiente mayor falla: con `1, 10, 2, 3, 4` se queda en `1, 10`, cuando la respuesta es `1, 2, 3, 4`.

## Paso 1: La mejor racha que termina en cada día

La clave es elegir bien el caso pequeño: `best[i]` es la longitud de la mejor racha que **termina** en el día `i`.

Para calcularlo se miran los días anteriores con un valor menor. A cualquiera de esas rachas se le puede añadir el día `i`, así que se toma la más larga y se suma uno. Si no hay ninguno, el día forma una racha de uno.

La respuesta es el **máximo** de todos: la racha más larga puede terminar en cualquier día.

Con dos bucles, el coste es **O(n²)** en tiempo y **O(n)** en memoria. Suele bastar para aprobar.

## Paso 2: Llegar a O(n log n)

De todas las rachas de una misma longitud, solo interesa la que acaba en el valor **más bajo**, porque es la más fácil de alargar. `tails[k]` guarda ese valor para las rachas de longitud `k + 1`.

`tails` siempre está ordenada, así que el sitio de cada valor se encuentra con búsqueda binaria:

- si es mayor que todos, se añade al final y la racha máxima crece;
- si no, sustituye al primero que sea mayor o igual, y deja un final más bajo para esa longitud.

Con `7, 2, 8, 3`, `tails` pasa por `[7]`, `[2]`, `[2, 8]` y `[2, 3]`. El resultado es su longitud. **Su contenido no es una racha real**: mezcla finales de rachas distintas.

## Errores habituales

- Devolver el último valor en lugar del máximo.
- Comparar con `<=`: dos valores iguales alargarían la racha.
- Olvidar que `binarySearch` devuelve un número negativo cuando no encuentra el valor.

## Alternativas

La versión O(n²) es más fácil de adaptar, por ejemplo si hay que devolver los días elegidos. Con pocos datos, su sencillez compensa.

## Preguntas que pueden seguir

- **¿Cómo devolverías la racha y no solo su longitud?** Guardando para cada día cuál es el anterior en su mejor racha y recorriéndolos hacia atrás.
- **¿Y si los días tuvieran que ser seguidos?** Mucho más fácil: un contador que vuelve a uno cuando el valor no sube.
