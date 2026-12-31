# Reembolso parcial y concurrencia

Un comercio puede devolver un pago en varias veces, pero **nunca más de lo que se cobró**.

## Qué hay que construir

`POST /api/payments/{paymentId}/refunds`

```json
{ "amount": 25.00 }
```

Si se acepta, responde 201 con el reembolso creado: `id`, `paymentId` y `amount`.

## Qué responde

| Situación | Respuesta |
|---|---|
| El importe cabe en lo que queda por devolver | 201 |
| El importe supera lo que queda | 409 |
| El pago no está en estado `CAPTURED` | 409 |
| El pago no existe | 404 |
| El importe falta, es cero o negativo, o tiene más de dos decimales | 400 |

## Reglas

- La suma de los reembolsos nunca supera el importe del pago, **tampoco si llegan varios a la vez**.
- La protección debe seguir funcionando con varias copias de la aplicación en marcha. No vale `synchronized`, aunque el test lo acepte: no puede detectarlo.
- El estado del pago no cambia. Lo devuelto se calcula con la tabla `refund`, que ya existe.

## Cómo empezar

1. Lee `RefundTest`: cubre cada fila de la tabla y lanza ocho reembolsos simultáneos.
2. Haz que pasen los tests de uno en uno. Deja el de concurrencia para el final.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes explicar qué ocurre, paso a paso, cuando dos reembolsos llegan en el mismo instante.
