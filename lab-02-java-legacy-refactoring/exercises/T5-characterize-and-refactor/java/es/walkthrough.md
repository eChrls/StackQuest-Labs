# Guía: caracterizar y refactorizar

## Qué te están preguntando

Cómo cambiar un código que no entiendes del todo **sin romper a quien depende de él**. Se valora el método, no solo el resultado.

Un test de caracterización no dice lo que el código *debería* hacer, sino lo que **hace**. Es una red: si una limpieza cambia algo, avisa.

## Paso 1: Describir lo que hace hoy

Los tests salen de una lista de efectos: resultado, estado del pago, auditorías y avisos.

- Los dos caminos que terminan bien, con referencia y sin ella.
- Los cinco rechazos, cada uno con su auditoría y sin aviso.
- La revisión manual y su límite exacto: 10.000 no se revisa y 10.000,01 sí.
- La regla de los comercios cuyo nombre empieza por «Old».

Al escribirlos aparece una sorpresa: un pago de más de 10.000 **con referencia del proveedor** nunca pasa por revisión manual. ¿Es un error o una decisión? No se sabe. Se deja escrito en un test y se pregunta.

En este punto los tests propios ya detectan todas las versiones estropeadas. Solo quedan en rojo las dos comprobaciones de simplicidad.

## Paso 2: Borrar lo que nadie usa

`merchantRoute`, `isHighValue`, `shouldWriteDiagnostic` y `writeDiagnostic` solo se llaman entre sí. Son privados, así que nadie más puede usarlos y se borran sin riesgo.

Se empieza por aquí porque cada línea que desaparece es una menos que entender después.

## Paso 3: Separar la decisión de los efectos

Tres cambios, que en la práctica se hacen de uno en uno:

1. **Los rechazos.** `findRejection` devuelve el motivo, si lo hay, y no cambia nada. `processPayment` audita y lanza el error en un único sitio.
2. **La revisión manual.** La excepción de los pagos con referencia pasa a `requiresManualReview`, a la vista y con un comentario.
3. **El final.** Con esa diferencia aislada, las dos rutas son iguales y queda una sola.

Ahora `processPayment` se lee como un resumen: buscar, rechazar, revisar, avisar, auditar y guardar.

Hay una trampa en los rechazos: el estado se comprueba dos veces, antes y después del importe y del comercio. Parece repetido, pero decide qué motivo se da cuando hay varios. Con un estado desconocido y un comercio inactivo, hoy se responde «Merchant is inactive». Juntar las dos comprobaciones lo cambiaría.

## Errores habituales

- Refactorizar primero y escribir los tests después: ya describen el código nuevo.
- Corregir un comportamiento raro a mitad de la limpieza. Si algo falla luego, no sabrás cuál de los dos cambios fue.
- Reescribir la clase entera de una vez.
- Comprobar solo lo que devuelve el método y olvidar auditorías y avisos.

## Alternativas

- **Una clase por regla de rechazo.** Tiene sentido si las reglas crecen o cambian por cliente. Con cinco condiciones fijas, un método es más fácil de seguir.
- **Comparar con la versión antigua,** como hace `RefactoringTest`. Es muy útil cuando hay demasiadas combinaciones para escribirlas a mano.

## Preguntas que pueden seguir

- **¿Cuándo pararías?** Cuando el siguiente cambio que te piden sea fácil de hacer. No hace falta que quede perfecto.
- **¿Se guardan las auditorías de los rechazos?** En la práctica, no. Después de guardar la auditoría se lanza una excepción, y `@Transactional` lo deshace todo. Los tests con objetos simulados no lo ven. Es un buen hallazgo que comunicar y corregir aparte.
- **¿Cómo lo llevarías a producción?** En varios cambios pequeños, cada uno con los tests en verde y fácil de revertir.
