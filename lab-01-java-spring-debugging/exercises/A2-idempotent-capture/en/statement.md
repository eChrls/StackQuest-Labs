# Cobros concurrentes idempotentes

El proveedor avisa a la aplicación cuando cobra un pago. Si no recibe respuesta a tiempo, **repite el aviso**, y a veces llegan dos copias a la vez. Cada cobro debe aplicarse una sola vez.

## Qué hay que construir

`POST /api/payments/{paymentId}/capture-callback`

```json
{ "eventId": "evt-123", "providerReference": "PROVIDER-900" }
```

`eventId` identifica el aviso y es el mismo en todas sus repeticiones.

## Qué responde

| Situación | Respuesta |
|---|---|
| Primer aviso de un pago pendiente | 200. El pago pasa a cobrado y guarda la referencia |
| El mismo aviso repetido, también a la vez | 200, sin ningún efecto nuevo |
| El mismo `eventId` con otro pago u otra referencia | 409 |
| Un aviso distinto para un pago que ya no está pendiente | 409 |
| Un pago que no existe | 404 |
| Falta `eventId` o `providerReference` | 400 |

## Reglas

- La protección debe seguir funcionando si la aplicación se reinicia o hay varias copias en marcha. No valen `synchronized` ni un mapa en memoria, aunque los tests los acepten: no pueden detectarlo.
- El aviso recibido y el cambio del pago se guardan juntos, o no se guarda ninguno.

## Cómo empezar

1. Lee `CaptureCallbackTest`: prueba cada fila de la tabla y lanza avisos simultáneos.
2. Resuelve primero los avisos de uno en uno. Después, piensa qué ocurre si dos pasan a la vez por cada comprobación.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes explicar qué impide el doble cobro si llegan dos avisos en el mismo instante.
