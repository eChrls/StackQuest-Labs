# El total cobrado no cuadra

Operaciones usa la consulta de **total cobrado** para comprobar que el dinero recibido de los proveedores coincide con la base de datos. Hoy no coincide.

## Qué pasa

El comercio `M1` tiene dos pagos cobrados, de 100,00 y 50,00. Aun así, la consulta responde con un total que no es la suma.

## Qué debería pasar

`GET /api/merchants/M1/captured-total` devuelve exactamente **150.00**. Los pagos fallidos y pendientes no cuentan.

## Reglas

- El dinero se maneja siempre con `BigDecimal`, nunca con `double`.
- No cambies los datos de ejemplo ni los tests.
- No devuelvas un valor fijo.

## Cómo investigar

1. Pulsa **Probar** y lee qué valor se esperaba y cuál ha llegado.
2. Pon un punto de interrupción en `calculateCapturedTotal`.
3. Abre `PaymentBugBigDecimalTest` y usa **Debug Test** para ver cómo cambian las variables.

## Se considera resuelto cuando

- El test del ejercicio está en verde.
- Sabes explicar de dónde salía el valor incorrecto.
