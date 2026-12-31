# Guía: resumen de transacciones

## Qué te están preguntando

Es un ejercicio de lectura de datos y agregación. Lo que se evalúa es el cuidado: qué haces con los datos sucios, qué tipo eliges para el dinero y si evitas ocultar errores.

Conviene preguntar antes de escribir si una línea incorrecta debe detener el proceso o solo ignorarse. Aquí se ignora.

## Paso 1: Sumar las líneas correctas

Cada línea se separa en campos. Si no son exactamente cuatro, o el estado no es `APPROVED`, se pasa a la siguiente. El resto se acumula en un `Map` de usuario a total.

Como solo se crea una entrada al encontrar un importe aprobado, los usuarios sin ninguno quedan fuera sin tratarlos aparte.

El total usa `BigDecimal`, construido desde el texto. Con coma flotante, `0.1 + 0.2` da `0.30000000000000004`, y en dinero ese error se acumula.

Falla aún un caso: un importe como `abc` detiene todo el lote.

## Paso 2: Ignorar los importes que no son números

La conversión se rodea con `try/catch` de `NumberFormatException`. Se captura **ese** error y no cualquiera: si hay un fallo distinto, interesa verlo.

La suma queda dentro del mismo bloque porque no puede lanzar esa excepción.

El coste es **O(n)** en tiempo, con n líneas, y **O(u)** en memoria, con u usuarios.

## Errores habituales

- Usar `double` para el dinero.
- Escribir `split("|")` sin escapar: separa la línea carácter a carácter.
- Capturar cualquier excepción, con lo que un error de programación parece una línea sucia.
- Comparar el estado sin distinguir mayúsculas: `approved` no es válido.

## Alternativas

Con un fichero enorme no hace falta tenerlo entero en memoria: basta con leerlo línea a línea, porque solo se guardan los totales.

## Preguntas que pueden seguir

- **¿Cómo sabría alguien que se han ignorado líneas?** Contándolas y registrando el número. Ignorar en silencio es peligroso en un proceso financiero.
- **¿Y si hay varias monedas?** La clave pasa a ser usuario y moneda: no se pueden sumar entre sí.
- **¿Y si la misma transacción llega dos veces?** Hace falta un identificador; con estos cuatro campos no se puede distinguir de dos compras iguales.
