# Comercio inactivo

Un comercio dado de baja no puede procesar pagos.

## Qué pasa

El comercio `M3` está inactivo y, sin embargo, su pago `55555555-…` se procesa. Además, no deja auditoría. Con un pago sin referencia del proveedor, el rechazo sí funciona.

## Qué debería pasar

Si el comercio está inactivo, el pago se rechaza con *«Merchant is inactive»*. El pago no cambia y no se avisa a nadie.

## Reglas

- Los comercios activos siguen funcionando igual, con referencia o sin ella.
- Los demás rechazos conservan su mensaje.

## Cómo investigar

1. La comprobación existe en `processPayment`. Averigua por qué este pago no llega a ella.
2. Apunta cuánto vale cada parte de la condición larga para el pago de `M3`.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- La condición que queda se entiende al leerla una vez.
