# Guía: auditoría fallida

## Qué te están preguntando

Qué hacer cuando falla una operación **necesaria**. Recoger una excepción es una decisión: hay que saber qué se hace con ella.

## Diagnóstico

`saveAudit` lanza una excepción cuando no puede guardar. El `catch` la recoge, escribe un aviso en el registro, marca el pago como procesado y lo devuelve. Quien llama recibe un éxito.

El fallo no se pierde del todo, porque queda en el registro, pero nadie que use la aplicación puede enterarse.

## Paso 1: Dejar que el error salga

Se quita el `catch`. Si la auditoría falla, la excepción sale de `processPayment` antes de llegar a `setProcessed(true)`.

Como el método es `@Transactional`, Spring deshace la transacción cuando sale una excepción de tipo `RuntimeException`. El pago y su auditoría se guardan juntos, o no se guarda ninguno.

Hay otro motivo para no recogerla. Con JPA, el `INSERT` se suele enviar al confirmar la transacción, cuando el método ya ha terminado. Un `catch` alrededor de `save` ni siquiera vería ese error. La transacción sí protege en los dos casos.

## Errores habituales

- Devolver el pago sin procesar y sin decir nada: el test lo acepta, pero quien llama recibe un 200 y no sabe que debe reintentar.
- Guardar la auditoría en otra transacción: puede quedar una auditoría de un pago que no se procesó.
- Recoger `Exception` «por si acaso».

## Alternativas

- **Recoger y lanzar otra excepción** con un mensaje propio, conservando la original como causa. Es útil si la API necesita responder con un código concreto.
- **Auditoría en diferido:** guardar una tarea pendiente en la misma transacción. Tiene sentido si el sistema de auditoría es externo y falla a menudo.

## Preguntas que pueden seguir

- **¿Por qué `recordAudit` sí ignora el error?** Se usa al rechazar un pago. Ahí se da más importancia a informar del motivo del rechazo que a auditarlo.
- **¿Qué pasa con el aviso al comercio?** Sale antes de guardar la auditoría, y un aviso enviado no se puede deshacer. Habría que enviarlo después de confirmar la transacción.
- **¿Spring deshace con cualquier excepción?** No. Por defecto, solo con las no comprobadas y con `Error`. Para las comprobadas hay que indicarlo con `rollbackFor`.
