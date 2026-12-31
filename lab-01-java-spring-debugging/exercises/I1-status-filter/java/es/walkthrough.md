# Guía: el filtro por estado se ignora

## Qué te están preguntando

Seguir un dato a través de varias capas y encontrar **dónde se pierde**, sin tocar las que funcionan.

## Diagnóstico

1. **Controlador:** recibe `status`, lo convierte y se lo pasa al servicio. Llega bien.
2. **Servicio:** distingue si el estado es nulo, pero en los dos casos llama al mismo método, el que no filtra. Aquí se pierde.
3. **Repositorio:** ya tiene la consulta filtrada, y nadie la usa.

Un test que solo pruebe el repositorio aprueba aunque la aplicación falle. Por eso conviene probar desde la entrada.

## Paso 1: Usar la consulta que filtra

Cuando hay estado, el servicio llama a `findByMerchant_IdAndStatusOrderByCreatedAtDesc`. PostgreSQL devuelve solo las filas necesarias y el orden se mantiene. Sin estado no cambia nada.

## Paso 2: Responder 400 a un estado desconocido

El controlador recibía un texto y lo convertía con `valueOf`, que lanza `IllegalArgumentException`. Nadie la trata, así que el cliente veía un error 500 por un fallo suyo.

Si el parámetro es de tipo `PaymentStatus`, Spring lo convierte y responde 400 cuando no puede. Además desaparece la conversión manual, y la firma del método ya dice qué valores acepta.

## Errores habituales

- Filtrar en memoria con un stream después de cargar todo: el resultado es correcto, pero con miles de pagos es un desperdicio.
- Devolver una lista vacía ante un estado desconocido: el cliente no sabrá que lo ha escrito mal.
- Capturar cualquier `IllegalArgumentException` y convertirla en 400: ocultaría errores internos.

## Alternativas

Una sola consulta con `(:status is null or p.status = :status)` evita la condición en el servicio. A cambio es menos clara y puede dar peores planes de ejecución.

## Preguntas que pueden seguir

- **¿Y si se añaden filtros por fecha e importe?** Un método por combinación no escala: se pasa a `Specification` o a una consulta dinámica.
- **¿Y si un comercio tiene un millón de pagos?** Hace falta paginar, con un índice por comercio, estado y fecha.
