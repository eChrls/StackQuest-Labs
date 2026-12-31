# Guía: el importe debe ser positivo

## Qué te están preguntando

Dónde se colocan las reglas de entrada y si cuidas los **límites**. El caso negativo es evidente; el cero es el que distingue una solución correcta de una casi correcta.

## Diagnóstico

El controlador recibe la petición con `@Valid`, así que la validación funciona: sin comercio ya responde 400. En `PaymentCreateRequest`, el importe solo tiene `@NotNull`. La única regla es que exista, no que tenga sentido.

## Paso 1: Declarar que el importe es positivo

`@Positive` exige un valor estrictamente mayor que cero. Con esa anotación, Spring rechaza la petición antes de llegar al servicio y `RestExceptionHandler` responde 400 con el nombre del campo.

`@NotNull` se conserva: `@Positive` da por bueno un valor nulo, porque cada anotación comprueba una sola cosa.

## Errores habituales

- Usar `@PositiveOrZero` o `@Min(0)`: aceptan el cero.
- Quitar `@NotNull` creyendo que `@Positive` ya lo cubre.
- Usar `@Min(1)`: rechazaría 0,50, que es un pago válido.
- Comprobarlo solo en el servicio con una excepción sin tratar: acabaría en un error 500.

## Alternativas

`@DecimalMin(value = "0.00", inclusive = false)` expresa lo mismo y sirve si el mínimo cambia, por ejemplo a 0,50.

## Preguntas que pueden seguir

- **¿Basta con validar la petición?** Protege esta entrada. Si otro proceso escribe en la tabla, conviene además una restricción `CHECK (amount > 0)` en PostgreSQL.
- **¿Y si llegan tres decimales?** La columna guarda dos y PostgreSQL redondea. `@Digits(integer = 17, fraction = 2)` lo rechazaría en vez de cambiar el importe en silencio.
- **¿Cómo se registra una devolución?** Con su propia operación y estado, no con un importe negativo.
