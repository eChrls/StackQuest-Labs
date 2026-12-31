# Recomendación de contenido

Una plataforma de vídeo quiere ordenar su catálogo para cada persona: **primero las categorías que más le interesan y después el resto**.

Implementa `getRecommendations`. Recibe cuatro listas, paralelas de dos en dos:

- las categorías que la persona ya ha visto y la relevancia de cada una;
- los títulos disponibles y la categoría de cada uno.

Devuelve una única lista con los títulos ordenados.

## Ejemplo

| Categoría vista | Relevancia |
|---|---|
| Backend | 300 |
| Music | 120 |

| Título | Docker | Jazz | API | Yoga | Piano | Running |
|---|---|---|---|---|---|---|
| Categoría | Backend | Music | Backend | Fitness | Music | Health |

Resultado: `API, Docker, Jazz, Piano, Yoga, Running`.

## Reglas

- Las categorías vistas van primero, de mayor a menor relevancia.
- Las no vistas van después, en orden alfabético.
- Dentro de cada categoría, los títulos van en orden alfabético.
- Puede haber 200.000 categorías y 200.000 títulos. Las relevancias no se repiten.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde, incluido el de 200.000 elementos.
- No buscas repetidamente en la lista de categorías vistas.
- Sabes explicar el coste de cada ordenación.
