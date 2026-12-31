# Guía: reembolso parcial y concurrencia

## Qué te están preguntando

Dos cosas: si sabes construir una función pequeña guiándote por los tests, y si ves que una regla sobre una **suma** no se cumple sola cuando hay peticiones simultáneas.

## Paso 1: Reembolsar de uno en uno

- `RefundController` recibe la petición. Las anotaciones de `RefundRequest` rechazan con un 400 los importes que faltan, no son positivos o tienen más de dos decimales.
- `RefundService` busca el pago (404), mira su estado (409) y compara el importe con lo que queda (409).
- `totalRefunded` suma en la base de datos. Con `coalesce`, un pago sin reembolsos da cero y no nulo.

El dinero se maneja con `BigDecimal` y se compara con `compareTo`. Con `double` aparecen céntimos fantasma, y `equals` considera distintos 25.0 y 25.00.

Ya pasan todos los tests menos el de concurrencia. Con ocho reembolsos de 25 a la vez ocurre esto:

| Reembolso A | Reembolso B |
|---|---|
| Lee la suma: 75 | |
| | Lee la suma: 75 |
| Cabe, guarda 25 | |
| | Cabe, guarda 25 |

Se han devuelto 125 de un pago de 100. `@Transactional` no lo evita: cada transacción no ve lo que la otra aún no ha confirmado.

## Paso 2: Hacer cola en la fila del pago

`findForUpdate` lee el pago con `SELECT … FOR UPDATE`. El primero bloquea la fila, y los demás esperan en esa línea hasta que confirma. Cuando les toca, leen la suma ya actualizada.

No se puede bloquear «la suma», ni reembolsos que todavía no existen. Se bloquea algo que todos comparten y que siempre está: la fila del pago. Los reembolsos de otros pagos no esperan.

El orden es esencial: **primero bloquear y después leer la suma**.

## Errores habituales

- Bloquear después de calcular lo que queda: el dato ya puede ser viejo.
- Usar `synchronized`: solo protege dentro de una copia de la aplicación.
- Cargar todos los reembolsos en memoria para sumarlos.
- Guardar siempre y corregir después si se ha pasado.

## Alternativas

- **Guardar lo devuelto en el pago** y actualizarlo con una condición: `UPDATE … SET refunded = refunded + :x WHERE refunded + :x <= amount`. Es rápido y seguro, pero añade un dato que hay que mantener igual a la suma.
- **Aislamiento `SERIALIZABLE`:** PostgreSQL detecta el conflicto y cancela una de las transacciones. La aplicación tiene que saber reintentar.
- **Bloqueo optimista con `@Version`:** hay que forzar que cada reembolso cambie la versión del pago, y también reintentar.

## Preguntas que pueden seguir

- **¿Y si el cliente no recibe la respuesta y repite?** Se crearían dos reembolsos válidos. Hace falta una clave de idempotencia por petición, como en el ejercicio A2 del lab 01.
- **¿Puede haber un bloqueo mutuo?** Aquí no, porque cada transacción bloquea una sola fila. Si hubiera que bloquear varias, siempre en el mismo orden.
- **¿Y si el reembolso depende de un proveedor externo?** No se debe llamar por red con la fila bloqueada. Se guarda como pendiente, se confirma la transacción y se envía después.
