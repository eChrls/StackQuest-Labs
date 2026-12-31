# Guía: el total cobrado no cuadra

## Qué te están preguntando

Es un ejercicio de depuración: el código compila, no lanza errores y devuelve un dato falso. Lo que se valora es que llegues a la causa con pruebas, no probando cambios al azar.

## Diagnóstico

El test espera `150.00` y recibe `0`. Ese cero ya orienta: si fallara el filtro de estados, faltaría o sobraría algún importe. Un cero exacto apunta a que la suma no se guarda.

Con un punto de interrupción dentro del `if` se ve que:

1. Entra dos veces, una por cada pago cobrado. El filtro funciona.
2. `payment.getAmount()` vale 100.00 y luego 50.00. Los datos son correctos.
3. `total` vale 0 antes de la línea y sigue valiendo 0 después. Ahí está el fallo.

## Paso 1: Guardar el resultado de la suma

`BigDecimal` es inmutable. `total.add(x)` no modifica `total`: calcula un objeto nuevo y lo devuelve. El código descartaba ese valor, así que `total` seguía siendo el cero inicial.

Basta con asignar el resultado a la misma variable. Es un cambio de una línea, y así debe ser: no hace falta tocar el controlador, la consulta ni los datos.

## Errores habituales

- Pasar a `double`: el test podría aprobar, pero con dinero real aparecerían errores de redondeo.
- Cambiar el valor esperado del test o devolver 150 fijo: oculta el fallo.
- Reescribir el método entero sin haber localizado la causa.

## Alternativas

Con streams se expresa sin variable mutable: filtrar los pagos cobrados, extraer el importe y reducir con `BigDecimal.ZERO` y `BigDecimal::add`. Es equivalente y evita este fallo.

Con muchos pagos conviene que sume PostgreSQL, con `SUM` y un filtro por estado, para no cargar todas las filas en memoria.

## Preguntas que pueden seguir

- **¿Cómo lo habrías detectado antes?** Las herramientas de análisis estático, como SpotBugs o Error Prone, avisan cuando se ignora el valor devuelto por un objeto inmutable.
- **¿Qué otros tipos se comportan igual?** `String`, `LocalDate` e `Instant`, entre otros.
- **¿Qué pasa si no hay pagos cobrados?** Debe devolver cero, y con este código así ocurre.
