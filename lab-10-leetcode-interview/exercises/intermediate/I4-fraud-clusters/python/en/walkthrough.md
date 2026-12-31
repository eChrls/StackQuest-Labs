# Guía: grupos de fraude

## Qué te están preguntando

Es el clásico *número de islas*. Se evalúa si ves un **grafo** en una cuadrícula: las celdas son nodos y las que se tocan están conectadas. Contar grupos es contar componentes conectados.

## Paso 1: Recorrer la cuadrícula y recordar lo visto

Dos bucles visitan todas las celdas. Una celda sospechosa que aún no se ha visto inicia un grupo.

De momento se marca solo esa celda, así que cada `1` cuenta como un grupo: el bloque de cuatro del ejemplo suma cuatro en lugar de uno. Falta marcar a sus vecinas.

## Paso 2: Marcar el grupo entero

Al encontrar un grupo nuevo se recorre completo antes de seguir. Una cola guarda las celdas pendientes: se saca una, se miran sus cuatro vecinas y se añaden las que sean sospechosas y nuevas. Cuando la cola se vacía, el grupo está marcado y sus celdas no volverán a contar.

El detalle importante es marcar la celda **al añadirla** a la cola. Si se marcara al sacarla, dos vecinas podrían añadirla antes y se procesaría varias veces.

Cada celda entra en la cola como mucho una vez y mira cuatro vecinas: **O(filas × columnas)** en tiempo y en memoria.

## Errores habituales

- Contar las diagonales como vecinas.
- Olvidar los índices negativos: en Python `grid[-1]` no falla, sino que lee la última fila, y une grupos que no se tocan.
- Comparar con el número 1: las celdas contienen el texto `"1"`.

## Alternativas

- **Recursión:** más corta, pero un grupo muy grande puede agotar la pila de llamadas.
- **Cambiar los `1` por `0` al visitarlos:** ahorra memoria, a cambio de modificar los datos de quien llama. Pregunta antes si es aceptable.

## Preguntas que pueden seguir

- **¿Y si piden el tamaño del grupo mayor?** Cuenta las celdas que salen de la cola en cada grupo.
- **¿Y si las celdas sospechosas llegan de una en una?** Una estructura *union-find* mantiene los grupos sin volver a recorrer todo.
