# Guía: combinación de recompensas

## Qué te están preguntando

Es el *cambio de monedas* con el mínimo de piezas. Se evalúa si detectas que la idea más natural, coger siempre la más grande, da resultados incorrectos.

Con `1, 3, 4` y 6 puntos, empezar por el 4 obliga a seguir con 1 + 1: tres recompensas. Pero 3 + 3 son dos. Con otros valores, como `1, 5, 10, 25`, la idea sí funciona, y por eso engaña.

## Paso 1: Resolver todas las cantidades, de menor a mayor

`fewest[p]` es el mínimo de recompensas que suman `p` puntos. Para calcularlo se prueba cada recompensa como **última** elegida: si vale `r`, antes había `p - r` puntos, y ese mínimo ya se conoce. Se toma la mejor opción y se suma uno.

El punto de partida es `fewest[0] = 0`: para cero puntos no hace falta nada.

El resto empieza en puntos + 1, un valor que ninguna solución real alcanza. Usar `Integer.MAX_VALUE` sería un error: al sumarle uno se desborda y pasa a ser negativo.

## Paso 2: Reconocer lo imposible

Si la cantidad pedida conserva el valor inicial, ninguna combinación llega a ella y se devuelve `-1`. Comprobarlo al final, y no dentro del bucle, mantiene sencillo el cálculo.

El coste es **O(puntos × recompensas)** en tiempo y **O(puntos)** en memoria.

## Errores habituales

- Elegir siempre la recompensa más grande.
- Probar todas las combinaciones con recursión sin guardar resultados: repite los mismos cálculos miles de veces.
- Olvidar que con 0 puntos la respuesta es 0 y no `-1`.

## Alternativas

La misma idea se puede escribir de forma recursiva guardando los resultados. Es más parecida al razonamiento, pero con muchos puntos puede agotar la pila de llamadas.

## Preguntas que pueden seguir

- **¿Cómo dirías qué recompensas usar?** Guardando para cada cantidad la última elegida y volviendo hacia atrás.
- **¿Y si preguntan de cuántas formas se puede sumar?** Se suman las opciones en lugar de tomar la mínima, y el bucle de recompensas pasa a ser el exterior para no contar el mismo grupo en distinto orden.
- **¿Y si cada recompensa solo se puede usar una vez?** Se recorre la tabla de mayor a menor para cada recompensa.
