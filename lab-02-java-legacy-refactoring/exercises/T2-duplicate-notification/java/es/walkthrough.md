# Guía: notificación duplicada

## Qué te están preguntando

Si sabes localizar y comprobar un **efecto secundario**: algo que el método hace y que no se ve en lo que devuelve.

## Diagnóstico

El mensaje de Mockito lo dice casi todo: esperaba una llamada a `notifyProcessed` y hubo dos, en la misma línea del procesador. El servicio de avisos no reenvía nada por su cuenta.

Hay dos caminos. Los pagos sin referencia pasan por `shouldNotifyMerchant` y avisan una vez. Los que tienen referencia entran antes en otra rama, y ahí la llamada está escrita dos veces en una línea con cinco instrucciones.

## Paso 1: Dejar una sola llamada

Se borra la repetición. Es todo el cambio: la rama sigue marcando el pago, avisando, guardando la auditoría y guardando el pago.

Conviene resistirse a reordenar la línea ahora. Una corrección pequeña se revisa en segundos; mezclada con una limpieza, no.

## Errores habituales

- Borrar las dos llamadas o quitar el aviso de la rama equivocada: por eso hay un test para cada camino.
- Filtrar repetidos dentro del servicio de avisos: esconde el fallo y añade estado donde no hacía falta.
- Cambiar el test para que acepte dos llamadas.

## Alternativas

- **Un único punto de aviso** para todos los caminos. Haría imposible este fallo, y es lo que consigue la refactorización de T5. Para hacerla con seguridad, antes hacen falta tests.

## Preguntas que pueden seguir

- **¿Y si el proceso se repite por un reintento?** El pago ya está marcado como procesado y se rechaza, así que no se avisa otra vez.
- **¿Y si el aviso sale pero la transacción se deshace?** El comercio sabría de un pago que no consta como procesado. Se suele resolver guardando el aviso pendiente en la misma transacción y enviándolo después. Se conoce como patrón *outbox*.
