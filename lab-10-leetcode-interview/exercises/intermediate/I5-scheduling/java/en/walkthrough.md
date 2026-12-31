# Guía: planificación de ventanas

## Qué te están preguntando

Es la *selección de actividades*. Se evalúa si encuentras el criterio correcto y, sobre todo, si sabes **justificarlo**: hay varios que parecen razonables y fallan.

## Paso 1: Aceptar lo que no choca

Se recorre la lista recordando a qué hora acaba la última ventana aceptada. Si la siguiente empieza en ese momento o después, se acepta.

La comparación es «mayor o igual» porque el fin no está incluido: `0-2` y `2-3` son compatibles.

El resultado depende del orden de llegada. Con `1-10, 2-3, 4-5, 6-7` se acepta la primera y se pierden las demás: da 1 en lugar de 3.

## Paso 2: Atender primero la que antes termina

Basta con ordenar por la hora de fin.

**Por qué funciona:** piensa en cualquier solución óptima y cambia su primera ventana por la que antes termina de todas. No choca con las siguientes, porque acaba igual o antes, y el total no baja. Repitiendo el razonamiento con el resto, la elección es siempre óptima.

Otros criterios fallan:

- *La que antes empieza:* puede durar toda la noche.
- *La más corta:* con `1-5, 4-6, 5-9` elige la del centro y bloquea las otras dos.

El coste es **O(n log n)**, por la ordenación.

## Errores habituales

- Ordenar por inicio.
- Comparar con «mayor» y rechazar ventanas que solo se tocan.
- Ordenar el array recibido: cambia los datos de quien llama. Por eso se ordena una copia.

## Alternativas

Con programación dinámica también sale, pero es más código y no mejora el coste. Hace falta si cada ventana tiene un valor distinto.

## Preguntas que pueden seguir

- **¿Y si cada intervención tiene una prioridad?** El criterio deja de servir: pasa a ser programación dinámica con búsqueda binaria.
- **¿Y si hay varios técnicos?** Se asigna cada ventana al técnico que quede libre más tarde sin llegar a chocar.
- **¿Cuántos técnicos harían falta para atenderlas todas?** Es otro problema: el máximo de ventanas simultáneas.
