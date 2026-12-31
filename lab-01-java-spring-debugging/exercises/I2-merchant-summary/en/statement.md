# Resumen del comercio

Atención al comercio abre cada caso con las mismas preguntas: cuántos pagos se han cobrado, cuánto suman y cuántos han fallado. Quieren verlo **en una sola consulta**.

## Qué hay que construir

`GET /api/merchants/{id}/summary`

Para el comercio `M1`, la respuesta es:

```json
{
  "merchantId": "M1",
  "capturedCount": 2,
  "capturedTotal": 150.00,
  "failedCount": 1
}
```

## Reglas

- Los pagos pendientes y devueltos no cuentan.
- La suma es exacta: `BigDecimal` de principio a fin.
- Un comercio sin pagos responde con todo a cero.
- Un comercio que no existe responde **404**, igual que el resto de la API.
- Las consultas que ya existen no cambian.

## Cómo empezar

1. Lee `MerchantSummaryTest`: es el contrato que debe cumplir.
2. Mira cómo está hecha la consulta de total cobrado y sigue el mismo camino.

El método `calculateCapturedTotal` tiene un fallo conocido, que es el ejercicio E1. No te apoyes en él.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Has añadido al menos un test propio de las reglas.
- Sabes explicar qué decide cada capa.
