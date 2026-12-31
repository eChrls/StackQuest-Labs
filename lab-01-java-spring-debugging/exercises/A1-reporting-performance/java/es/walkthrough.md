# Guía: rendimiento de informes en PostgreSQL

## Qué te están preguntando

Mejorar algo que funciona, **con pruebas y sin romperlo**. Decir «ahora va más rápido» no basta: hay que mostrar qué ha cambiado en el trabajo que se hace.

## Diagnóstico

El servicio pide todos los pagos del comercio y los recorre. Hibernate crea un objeto por fila. El coste crece con los pagos, aunque la respuesta siempre tenga tres números.

## Paso 1: Que sume PostgreSQL

Una única consulta calcula las tres cifras con agregados condicionales. El resultado llega en `MerchantTotals`, una interfaz que Spring Data rellena con los alias de la consulta.

Dos detalles:

- `count(case when … then 1 end)` cuenta solo las filas que cumplen, porque ignora los nulos.
- `sum` sin filas devuelve nulo. `coalesce(…, 0)` lo convierte en cero.

Al ser una sola consulta, las tres cifras corresponden al mismo instante.

El test propio que añadiste en I2 cambia: simulaba la lista de pagos y ahora simula los totales. La regla de qué estados cuentan ha pasado a la consulta, y la cubre el test con base de datos.

## Paso 2: Un índice, después de mirar el plan

Con pocas filas, PostgreSQL recorre la tabla entera y hace bien. Para decidir hay que probar con volumen. En el terminal, dentro de `psql`:

```sql
INSERT INTO merchants SELECT 'C' || g, 'Comercio ' || g FROM generate_series(1, 200) g;
INSERT INTO payments
SELECT gen_random_uuid(), 'C' || (g % 200 + 1), 10.00,
       CASE WHEN g % 7 = 0 THEN 'FAILED' ELSE 'CAPTURED' END, 'REF', now()
FROM generate_series(1, 300000) g;
ANALYZE payments;

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FILTER (WHERE status = 'CAPTURED'),
       sum(amount) FILTER (WHERE status = 'CAPTURED'),
       count(*) FILTER (WHERE status = 'FAILED')
FROM payments WHERE merchant_id = 'C7';
```

Aparece un nodo `Aggregate`: la suma se hace en la base de datos. Debajo hay un recorrido secuencial (`Seq Scan`) que lee las 300.000 filas para quedarse con 1.500. Eso sí justifica un índice por comercio.

El índice empieza por `merchant_id`, porque es el filtro, e incluye `status` y `amount` para poder responder sin ir a la tabla. PostgreSQL no crea índices por tener una clave ajena, y por eso faltaba.

Crea el índice a mano en `psql`, ejecuta `VACUUM payments;` y repite el `EXPLAIN`. Ahora aparece un `Index Only Scan`. En nuestra prueba pasó de leer 2.806 bloques a 11.

Sin el `VACUUM`, PostgreSQL aún visita la tabla para comprobar que cada fila es visible, y la mejora es mucho menor: unos 1.510 bloques. En producción lo hace solo, con `autovacuum`.

## Errores habituales

- Hacer tres consultas: más viajes y cifras de momentos distintos.
- Demostrar la mejora con un cronómetro en tu ordenador.
- Añadir el índice sin mirar el plan. Cada índice ocupa espacio y hace más lentas las escrituras.
- Olvidar `coalesce`: un comercio sin pagos devolvería un total nulo.

## Alternativas

Con un volumen muy alto se guardan los totales ya calculados, en una tabla que se actualiza con cada pago o en una vista materializada. A cambio pueden ir con retraso o crear esperas al escribir.

## Preguntas que pueden seguir

- **¿Cuándo no usaría PostgreSQL el índice?** Cuando un comercio tiene una gran parte de la tabla: leerla entera sale más barato.
- **¿Cómo lo crearías en producción?** Con `CREATE INDEX CONCURRENTLY`, para no bloquear las escrituras. No puede ir dentro de una transacción, así que esa migración se configura aparte.
- **¿Cómo lo vigilarías?** Con `pg_stat_statements` y el tiempo del percentil 95 de esta consulta.
