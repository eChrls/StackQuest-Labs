# Notificación duplicada

Al procesar un pago se avisa al comercio **una vez**.

## Qué pasa

Algunos comercios reciben dos avisos del mismo pago. Solo ocurre con los pagos que tienen referencia del proveedor. El pago y su auditoría son correctos.

## Qué debería pasar

Un aviso por pago procesado, con referencia o sin ella.

## Reglas

- No cambies el servicio de avisos: envía lo que se le pide.
- El resto del proceso se queda igual.

## Cómo investigar

1. Pulsa **Probar** y lee el fallo: Mockito dice cuántas llamadas esperaba y dónde se hizo cada una.
2. Sigue el camino de un pago con referencia y el de uno sin ella.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes explicar por qué el resultado del método no permitía ver el fallo.
