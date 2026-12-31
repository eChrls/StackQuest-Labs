# Guía: recomendación de contenido

## Qué te están preguntando

Es un ejercicio de organización de datos. No hay ningún algoritmo escondido: se evalúa si eliges las estructuras adecuadas antes de ponerte a ordenar.

## Paso 1: Convertir las listas paralelas en mapas

Dos listas paralelas son incómodas: para saber la relevancia de una categoría hay que buscar su posición. Con 200.000 categorías y 200.000 títulos serían hasta 40.000 millones de comparaciones.

Dos `Map` lo resuelven:

- `relevance`: de categoría a relevancia;
- `titlesByCategory`: de categoría a sus títulos.

De momento, las categorías se recorren por orden alfabético. Los títulos ya salen agrupados y ordenados dentro de su categoría, pero falta poner primero lo que interesa a la persona.

## Paso 2: Ordenar las categorías por interés

Solo cambia el orden de las categorías, que ahora se decide en dos niveles:

1. Relevancia descendente. Las no vistas reciben un `0`, y como la relevancia mínima es 1, quedan siempre detrás.
2. Orden alfabético, que solo interviene cuando ninguna de las dos se ha visto, porque las relevancias no se repiten.

El coste es **O(w + v + c log c + v log v)**, con w categorías vistas, v títulos y c categorías disponibles.

## Errores habituales

- Usar `indexOf` o `contains` sobre la lista de categorías vistas.
- Llamar a `reversed()` al final de la cadena: invierte también el orden alfabético.
- Restar relevancias para comparar: con números grandes se puede desbordar. `Integer.compare` no tiene ese problema.

## Alternativas

Se puede ordenar todo el catálogo con un único comparador de relevancia, categoría y título. Es menos código, pero compara más datos en cada paso y mezcla las tres reglas en un solo sitio.

## Preguntas que pueden seguir

- **¿Y si dos categorías tienen la misma relevancia?** Con este comparador se desempata por orden alfabético, así que el resultado sigue siendo estable.
- **¿Y si la relevancia pudiera ser 0 o negativa?** El `0` por defecto dejaría de servir: habría que comparar antes si la categoría está vista.
- **¿Y si solo se muestran 20 títulos?** No hace falta ordenar todos los grupos: basta con llegar a los 20 primeros.
