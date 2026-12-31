# Mezclar una lista de canciones

Cuando una lista tiene muchas canciones del mismo artista, el modo aleatorio aburre. La aplicación quiere **repartirlas para que el mismo artista no suene dos veces seguidas** siempre que haya alternativa.

Implementa `getShuffledPlaylist`. Cada canción es una pareja `[título, artista]`. Devuelve las mismas canciones en el nuevo orden.

## Reglas

En cada paso:

1. Elige el artista con **más canciones pendientes**.
2. Si empatan, el que apareció antes en la lista original.
3. No repitas el artista anterior mientras quede otro con canciones.
4. Si solo queda él, se permite repetir.

Además, las canciones de un mismo artista conservan su orden original y cada canción suena exactamente una vez.

## Ejemplo

| Orden original | Resultado |
|---|---|
| FirstLight, Nova | FirstLight, Nova |
| SecondWind, Nova | BlueSky, Orbit |
| BlueSky, Orbit | SecondWind, Nova |
| NightDrive, Nova | OceanView, Pulse |
| FinalCall, Nova | NightDrive, Nova |
| OceanView, Pulse | FinalCall, Nova |

Las dos últimas repiten artista porque ya solo quedan canciones de Nova.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde, incluido el de 200.000 canciones.
- No recorres todos los artistas para elegir cada canción.
- Sabes explicar qué ocurre con el artista anterior en cada paso.
