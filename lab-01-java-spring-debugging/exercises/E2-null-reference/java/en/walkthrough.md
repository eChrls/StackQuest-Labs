# Guía: una referencia nula rompe la respuesta

## Qué te están preguntando

Saber leer una traza y distinguir entre un **dato incorrecto** y un **código que no contempla un dato válido**. Aquí es lo segundo.

## Diagnóstico

La excepción es `NullPointerException`, y la primera línea propia de la traza está en `PaymentMapper.toResponse`. Eso descarta el controlador, la consulta y la base de datos: el pago ya se había leído.

La línea llama a `trim()` sobre `getProviderReference()`. En los pagos cobrados hay texto; en el pendiente hay `null`, y no se puede llamar a un método sobre `null`.

## Paso 1: Aceptar que la referencia puede faltar

Se guarda la referencia en una variable y solo se limpia si existe. Si es nula, la respuesta también queda sin ella, que es justo lo que ocurre en la realidad.

La comprobación va en el conversor porque es quien da por hecho que siempre hay texto. Es un cambio pequeño y no afecta a los demás campos.

## Errores habituales

- Devolver `""` o `"N/A"`: quien consuma la API tendrá que adivinar qué significa.
- Rellenar la referencia en la base de datos: oculta que el pago está pendiente.
- Capturar `NullPointerException`: esconde este fallo y cualquier otro parecido.

## Alternativas

- `Optional.ofNullable(...).map(String::trim).orElse(null)` hace lo mismo. Es cuestión de estilo.
- Limpiar los espacios al **guardar** el pago evita repetirlo en cada lectura, pero los datos antiguos seguirían sin limpiar.

## Preguntas que pueden seguir

- **¿`null` u omitir el campo?** Este proyecto omite los nulos en el JSON. Lo importante es que sea igual en toda la API y esté documentado.
- **¿Cómo evitarías que se repita?** Con anotaciones como `@Nullable` y un análisis estático que avise al compilar.
