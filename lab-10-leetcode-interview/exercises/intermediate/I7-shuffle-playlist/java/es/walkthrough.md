# Guía: mezclar una lista de canciones

## Qué te están preguntando

Es un algoritmo *voraz* con cola de prioridad: en cada paso se elige lo mejor según una regla fija. La regla ya está dada, así que se evalúa si eliges estructuras que la apliquen deprisa y bien.

Ordenar una sola vez no sirve: cada canción que suena cambia cuántas le quedan a su artista, y con ello el orden.

## Paso 1: Agrupar por artista

`ArtistSongs` reúne lo que la regla necesita: el nombre, la primera posición y una cola con las canciones pendientes. La cola conserva su orden original y su tamaño dice cuántas quedan.

Por ahora se devuelven artista por artista. Las canciones están todas y en su orden relativo, pero sin repartir.

## Paso 2: Elegir al que tiene más pendientes

Una `PriorityQueue` da el artista prioritario sin recorrerlos todos. Su orden tiene dos niveles: más canciones pendientes y, si empatan, primera aparición.

En cada paso el artista **sale** de la cola, suena una canción y vuelve a entrar si le quedan más. Ese orden importa: una `PriorityQueue` no se entera de los cambios en los elementos que ya contiene.

Falta la regla 3: un artista con muchas canciones se elige varias veces seguidas.

## Paso 3: No repetir mientras haya alternativa

Si el primero es el artista que acaba de sonar y queda otro, se usa el segundo y el primero vuelve a la cola. Si no queda otro, se repite, como permite la regla 4.

Con n canciones y a artistas, cada paso hace un número fijo de operaciones en la cola: **O(n log a)** en tiempo y **O(n)** en memoria.

## Errores habituales

- Cambiar las canciones pendientes de un artista que sigue dentro de la `PriorityQueue`.
- Olvidar devolver a la cola el artista apartado: se pierden canciones.
- Buscar el máximo recorriendo todos los artistas en cada paso: con muchos artistas es demasiado lento.

## Alternativas

Se puede apartar al artista anterior durante un turno entero y devolverlo después del siguiente. Hace lo mismo con una comparación menos, pero hay que tratar aparte el final.

## Preguntas que pueden seguir

- **¿Esta regla evita todas las repeticiones posibles?** Reduce las repeticiones porque gasta antes al artista dominante. Son inevitables cuando uno tiene más canciones que el resto juntas más una.
- **¿Y si hubiera que separar cada artista al menos k canciones?** Se mantienen apartados los últimos k artistas en una cola de espera.
- **¿Y si tuviera que parecer aleatorio?** Se desempata al azar en lugar de por primera aparición.
