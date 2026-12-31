# Guía: un pago capturado no se reconoce

## Qué te están preguntando

La diferencia entre **identidad** e **igualdad** en Java, y si sabes investigar un fallo que solo aparece con datos reales.

## Diagnóstico

El depurador muestra `currentStatus = "CAPTURED"` y aun así `currentStatus == CAPTURED` da `false`. Con objetos, `==` no compara el texto: pregunta si las dos variables apuntan al mismo objeto.

¿Por qué funcionaba en los tests hechos a mano? Java guarda una sola copia de los textos escritos en el código. El `"CAPTURED"` del test y el de la constante son el mismo objeto, y `==` acierta por casualidad. El que llega de PostgreSQL se crea al leer la fila: mismo contenido, otro objeto.

## Paso 1: Comparar el contenido

Las dos comparaciones pasan a `CAPTURED.equals(currentStatus)`. Con la constante delante, un estado nulo da `false` en lugar de una excepción. Es la misma forma que ya usaban las demás condiciones de la clase.

Hay que cambiar **las dos**. Si arreglas solo la segunda, los pagos con referencia se procesan por otra ruta y el comercio no recibe el aviso. Si arreglas solo la primera, se rechazan los que no tienen referencia.

## Errores habituales

- Cambiar solo la línea que lanza el error.
- Llamar a `intern()` para que `==` funcione: oculta el problema.
- Culpar a los datos y añadir `trim()` o `toUpperCase()` sin haber visto que hagan falta.
- Quitar la comprobación: se procesarían pagos con estados desconocidos.

## Alternativas

- **Un `enum` para el estado:** cada valor es único, así que `==` es correcto y el compilador detecta los errores de escritura. Es la mejor opción a la larga, pero toca la entidad y su conversión, y no cabe en una corrección urgente.

## Preguntas que pueden seguir

- **¿Cómo lo habrías detectado antes?** Con un test que lea de la base de datos, o con el aviso que dan herramientas como SpotBugs o el propio editor.
- **¿Pasa igual con `Integer`?** Sí, y engaña más: Java reutiliza los valores de -128 a 127, así que `==` parece funcionar con números pequeños.
