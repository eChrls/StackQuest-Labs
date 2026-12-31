# Un pago capturado no se reconoce

Un pago está **capturado** cuando el cobro se ha hecho. Procesarlo significa marcarlo como procesado, dejar una auditoría y avisar al comercio.

## Qué pasa

`POST /api/payments/{id}/process` rechaza pagos que en la base de datos están capturados. El mensaje dice *«Only captured payments can be processed»*.

Lo raro es que los tests con objetos creados a mano nunca han visto ese error.

## Qué debería pasar

Todo pago con estado `CAPTURED`, de un comercio activo y con importe positivo, se procesa. Da igual que tenga o no referencia del proveedor.

## Reglas

- No cambies los datos ni las reglas: los pagos pendientes, fallidos o devueltos se siguen rechazando.
- En esta clase hay otros fallos. Aquí solo toca este.

## Cómo investigar

1. Pulsa **Probar**. Los tests leen el pago de PostgreSQL.
2. Pon un punto de interrupción en `processPayment` y mira `currentStatus`. El texto es el correcto.
3. Pregúntate qué compara exactamente cada condición.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes explicar por qué fallaba con la base de datos y no con los objetos creados a mano.
