# Una referencia nula rompe la respuesta

El proveedor asigna una referencia a cada pago cuando lo procesa. Mientras un pago está **pendiente**, esa referencia todavía no existe.

## Qué pasa

`GET /api/merchants/M1/payments` falla con un error interno. El comercio `M1` tiene un pago pendiente, y un solo pago basta para que no se vea ninguno.

## Qué debería pasar

La consulta responde con todos los pagos. En el pendiente, la referencia aparece ausente o como `null`, y el resto conserva la suya.

## Reglas

- No inventes una referencia: ni un texto vacío ni un «N/A».
- La base de datos es correcta: el valor nulo es legítimo.
- No cambies los demás campos de la respuesta.

## Cómo investigar

1. Pulsa **Probar** y busca en la traza la primera línea que pertenece a `com.lab1`.
2. Pon un punto de interrupción en ese método y compara un pago cobrado con el pendiente.

## Se considera resuelto cuando

- El test del ejercicio está en verde.
- Sabes explicar por qué el dato nulo es válido y el código no lo esperaba.
