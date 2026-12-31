# Guía: resumen del comercio

## Qué te están preguntando

Añadir una función pequeña a un proyecto ajeno **respetando su estilo**. Se valora que el cambio sea proporcionado, que las reglas estén en su sitio y que cubras los casos que el enunciado deja caer.

## Paso 1: El camino completo, de la consulta a la respuesta

Son tres piezas:

- **`MerchantSummaryResponse`**, un `record` con los cuatro campos. Es el contrato público, separado de la entidad.
- **`MerchantSummaryService`**, que lee los pagos una vez y calcula las tres cifras en un bucle.
- **El método del controlador**, que solo recibe el identificador y delega.

El servicio es una clase nueva porque el resumen es una responsabilidad distinta de crear y listar pagos. Añadirlo a `PaymentService` también sería aceptable en un proyecto tan pequeño.

Un comercio sin pagos da cero sin tratarlo aparte: es el valor inicial.

## Paso 2: Distinguir «sin pagos» de «no existe»

Hasta aquí, un comercio inventado también responde con ceros. Quien escriba mal el identificador creerá que el comercio no vende.

Se comprueba primero si existe. Si no, se lanza `ResourceNotFoundException`, que el proyecto ya convierte en 404.

## Paso 3: Un test propio de las reglas

El test que venía con el ejercicio recorre todo, base de datos incluida. Este prueba solo las reglas con repositorios simulados: tarda milisegundos y, si falla, señala el servicio.

Usa importes de 0,10 y 0,20 a propósito: con `double` sumarían 0,30000000000000004.

## Errores habituales

- Devolver la entidad `Merchant` con campos añadidos.
- Hacer tres consultas separadas: entre una y otra pueden entrar pagos y las cifras no cuadrarían entre sí.
- Responder 200 con ceros para un comercio que no existe.
- Construir un sistema de informes genérico para una sola consulta.

## Alternativas

Que sume PostgreSQL con `COUNT` y `SUM`. Con muchos pagos es lo correcto, y es exactamente el ejercicio A1. Empezar por lo sencillo y medir después es una buena respuesta en una entrevista.

## Preguntas que pueden seguir

- **¿Qué pasa con un comercio de un millón de pagos?** Se cargan todos en memoria para devolver tres números. Es el punto débil de esta versión.
- **¿Y si hay varias monedas?** No se pueden sumar: el resumen tendría un total por moneda.
