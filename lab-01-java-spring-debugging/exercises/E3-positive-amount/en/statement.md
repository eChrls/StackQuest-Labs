# El importe debe ser positivo

La API permite crear pagos de **cero o de importe negativo**. Un pago negativo resta dinero en los informes sin que nadie haya hecho una devolución.

## Qué pasa

`POST /api/payments` acepta `0.00` y `-10.00`, y los guarda.

## Qué debería pasar

Los dos se rechazan con **HTTP 400** y no se guarda nada. Un importe positivo, por pequeño que sea, se sigue aceptando.

## Reglas

- El importe debe ser estrictamente mayor que cero.
- El rechazo ocurre al recibir la petición, no al guardar.
- La respuesta indica qué campo es incorrecto.

## Cómo investigar

1. Pulsa **Probar** y mira qué código HTTP se esperaba y cuál ha llegado.
2. Mira cómo se rechaza hoy una petición sin comercio o sin estado.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes explicar por qué la regla está ahí y no solo en la base de datos.
