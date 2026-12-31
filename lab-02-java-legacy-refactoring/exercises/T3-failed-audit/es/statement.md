# Auditoría fallida

Cada pago procesado debe tener su auditoría. Es un requisito legal: un pago marcado como procesado **sin** auditoría no se puede justificar.

## Qué pasa

Han aparecido pagos procesados sin ninguna auditoría. Coinciden con momentos en los que falló el guardado de auditorías. Todos son pagos sin referencia del proveedor.

## Qué debería pasar

Si la auditoría no se puede guardar, el pago **no** queda como procesado, y así se puede repetir más tarde.

## Reglas

- Cuando la auditoría funciona, todo sigue igual.
- No quites la auditoría ni la hagas opcional.
- Decide tú cómo se entera quien ha llamado. Prepárate para defenderlo.

## Cómo investigar

1. Pulsa **Probar**: el test simula una auditoría que falla.
2. Busca en `processPayment` qué ocurre después de ese fallo.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes explicar qué pasa con la transacción cuando sale una excepción del método.
