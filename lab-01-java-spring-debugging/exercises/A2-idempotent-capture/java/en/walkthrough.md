# Guía: cobros concurrentes idempotentes

## Qué te están preguntando

Una operación es **idempotente** si repetirla no cambia nada más. Es un requisito habitual al recibir avisos por red, porque quien envía no puede distinguir «no llegó» de «llegó, pero se perdió la respuesta».

Hay que resolver dos cosas distintas: recordar lo que ya se hizo y evitar que dos avisos simultáneos se cuelen a la vez.

## Paso 1: Recordar cada aviso en la base de datos

La tabla `payment_capture_events` guarda cada aviso con `event_id` como clave primaria. Es una prueba duradera: sobrevive a reinicios y la comparten todas las copias de la aplicación.

`CaptureService.capture` lo hace todo en una transacción:

1. Busca el pago; si no existe, 404.
2. Si el aviso ya está guardado, comprueba que sea para el mismo pago y la misma referencia. Si coincide, responde bien sin hacer nada; si no, 409.
3. Si el pago no está pendiente, 409.
4. Guarda el aviso y marca el pago como cobrado.

El orden de 2 y 3 importa: en una repetición el pago ya está cobrado, y comprobar antes el estado daría un 409 a un aviso correcto.

Los avisos de uno en uno ya funcionan. Los simultáneos no: dos pueden pasar por la comprobación antes de que ninguno haya guardado.

## Paso 2: Hacer esperar al segundo aviso

Ahora el pago se lee con un bloqueo de escritura, que en PostgreSQL es `SELECT … FOR UPDATE`. El segundo aviso se queda esperando en esa línea hasta que el primero confirma. Cuando continúa, encuentra el aviso guardado y sigue el camino de la repetición.

El bloqueo es solo de esa fila: los avisos de otros pagos no esperan.

Queda un caso que el bloqueo no cubre: el mismo `eventId` a la vez para **dos pagos distintos**, que bloquean filas distintas. Ahí actúa la clave primaria: uno de los dos no se puede guardar, su transacción se deshace entera y se responde 409.

Para eso, guardar tiene que **insertar** siempre. Con un identificador puesto a mano, `save()` de Spring Data primero mira si ya existe y, si lo encuentra, lo actualiza: el segundo pago sobrescribiría el aviso del primero y se cobrarían los dos. `CaptureEvent` implementa `Persistable` y se declara siempre nuevo, con lo que `save()` inserta y PostgreSQL puede rechazar el duplicado.

## Errores habituales

- Usar `synchronized` o un mapa en memoria: con dos copias de la aplicación deja de proteger.
- Comprobar y guardar sin bloqueo, confiando en que «casi nunca» coinciden.
- Bloquear después de comprobar: la comprobación ya puede ser falsa.
- Guardar el aviso en otra transacción: si falla el cambio del pago, el aviso queda como aplicado y el cobro se pierde.
- Dar por hecho que `save()` inserta: con identificadores propios puede sobrescribir.
- Probar la concurrencia con llamadas seguidas: nunca coinciden.

## Alternativas

- **Insertar primero:** `INSERT … ON CONFLICT DO NOTHING` y mirar si se insertó. Evita el bloqueo explícito, pero reparte la lógica entre SQL y Java.
- **Bloqueo optimista con `@Version`:** el segundo falla y reintenta. Va mejor cuando los choques son raros.

## Preguntas que pueden seguir

- **¿Y si se guarda todo pero la respuesta no llega?** El proveedor repite, el aviso ya está guardado y recibe un 200. Es justo el caso para el que se diseña.
- **¿Hay que guardar los avisos para siempre?** Al menos durante el plazo en que el proveedor puede repetirlos.
- **¿Cómo sabes que el aviso es del proveedor?** Comprobando su firma. Aquí no se pide, pero en producción es imprescindible.
