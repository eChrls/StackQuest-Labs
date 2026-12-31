# El filtro por estado se ignora

Operaciones revisa a diario los pagos cobrados de cada comercio. Pide solo los cobrados y **recibe todos**.

## Qué pasa

- `GET /api/merchants/{id}/payments?status=CAPTURED` devuelve también los fallidos y los pendientes.
- `?status=INVENTADO` provoca un error interno.

## Qué debería pasar

- Con `status`, solo llegan los pagos con ese estado.
- Sin `status`, siguen llegando todos.
- Un estado que no existe se rechaza con **HTTP 400**: la petición es incorrecta, el servidor no ha fallado.

## Reglas

- El orden no cambia: primero los más recientes.
- El filtro lo hace la base de datos. No cargues todos los pagos para descartar después.

## Cómo investigar

1. Pulsa **Probar** y mira cuántos pagos se esperaban y cuántos llegan.
2. Sigue el valor de `status` desde el controlador hasta la consulta. ¿En qué punto deja de usarse?

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Sabes señalar la capa exacta donde se perdía el filtro.
