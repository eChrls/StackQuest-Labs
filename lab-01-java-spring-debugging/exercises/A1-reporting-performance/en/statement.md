# Rendimiento de informes en PostgreSQL

El resumen del comercio, que construiste en I2 y aquí ya está hecho, funciona. Pero un comercio ha llegado a un millón de pagos y la consulta **carga el millón entero en memoria para devolver tres números**.

## Qué hay que conseguir

- PostgreSQL hace los cálculos y la aplicación recibe solo el resultado.
- La respuesta es exactamente la misma que antes, incluido el 404.

## Reglas

- No cambies el contrato de la API.
- No valen límites de tiempo como prueba: dependen del ordenador. La prueba es cuántos pagos se cargan y qué plan sigue PostgreSQL.
- Añade un índice solo si el plan de ejecución demuestra que ayuda.

## Cómo investigar

1. Pulsa **Probar**: el test cuenta cuántas entidades `Payment` carga la aplicación.
2. Después de probar, la base de datos queda disponible en el terminal del editor. Escribe `psql` para entrar.
3. Usa `EXPLAIN (ANALYZE, BUFFERS)` delante de una consulta para ver cómo se ejecuta.

## Se considera resuelto cuando

- Los tests del ejercicio están en verde.
- Has mirado el plan con muchos datos y sabes explicarlo.
- Sabes justificar si hace falta un índice.
