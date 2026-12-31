# StackQuest Web: plan para completarlo

**Objetivo:** que cualquiera empiece un ejercicio con un solo comando y que la experiencia se parezca lo más posible a una prueba técnica de trabajo.

**Diseño de partida:** [StackQuest Web](../specs/2026-12-26-stackquest-web-design.md). Este plan es la hoja de ruta. Cada fase con decisiones de diseño (vista de la app, imagen única y modo entrevista) tendrá su propio detalle antes de programarla.

## Dónde estamos (31-12-2026)

- 23 de 67 ejercicios se juegan en la web: labs 01 y 02 completos y 10 de los 14 del lab 10.
- El lab 05 tiene un ejercicio más, E3, que aún no está en el catálogo. Con él serán 68 y quedan **45 por convertir**.
- Las imágenes de trabajo ocupan 2,7 GB (Java) y 1,75 GB (Python) y se construyen en cada equipo.
- El README dice que solo se pueden jugar dos ejercicios. Está desfasado.
- Las guías existen solo en español: unas 16.000 palabras para 23 ejercicios.

## Principios

1. **Un comando y a jugar.** Sin clonar, sin instalar un editor y sin elegir opciones técnicas.
2. **Dos modos separados.** *Aprender* tiene pistas y guía. *Entrevista* no tiene ninguna ayuda, como en la realidad.
3. **Trabajo real.** Un repositorio desconocido, un síntoma, tests y una explicación al final.
4. **Sin IA en el editor**, como hasta ahora.
5. **Nada se da por bueno sin comprobarlo:** falla al empezar, aprueba con la guía y no rompe otros tests.

## Fase 1: completar el catálogo

Ordenada por la infraestructura que hace falta, para que cada pieza nueva sirva a varios ejercicios.

| Tanda | Ejercicios | Qué hace falta antes |
|---|---|---|
| 1A. Python y datos | Lab 06 (8), lab 07 (6) y lab 10: A1, A2, S1 y S2 (4) | Dependencias en la imagen de Python, Elasticsearch como servicio y quitar del código del lab 10 el modo de referencia, que enseña la solución |
| 1B. Interfaz web | Lab 03 (9), lab 04 (4), lab 05 (5) y lab 09 (3) | Imágenes con Node, PHP y navegador para los tests, y la **vista de la app** |
| 1C. DevOps | Lab 08 (6) | Terraform y comprobaciones sin cuenta de AWS ni acceso a Docker desde la sesión |

**Vista de la app.** En los ejercicios con interfaz, un botón «Ver app» abre la aplicación junto al editor y se actualiza al guardar. Sin ella no se puede practicar frontend de verdad. Pasa por el lanzador, sin abrir más puertos.

**Arreglos incluidos en esta fase:**

- Lab 04, I2: no tiene ningún test. Hay que escribirlos.
- Lab 03, A1 y A2: repiten los del lab 01 (informes en PostgreSQL y cobros idempotentes). Se convierten desde el lado full-stack: A1, una tabla con paginación y filtros en el servidor; A2, una pantalla que no cobra dos veces aunque se pulse dos veces o se reintente.
- Lab 05: la carpeta se llama `lab-05-vue-laravel-php`, pero no usa Laravel. Se quita Laravel de `composer.json` y se renombra a `lab-05-vue-php`.

**Terminada cuando:** los 68 ejercicios pasan la verificación automática y se ha abierto al menos uno de cada lab en el navegador.

## Fase 2: empezar en un minuto

1. **Imágenes publicadas** en GitHub (GHCR), para Intel/AMD y ARM. GitHub las construye y las revisa en cada cambio de `main`. Si no hay conexión con GHCR, se construyen en local como ahora.
2. **Una sola orden, sin clonar.** La imagen del lanzador incluye los ejercicios. Quien quiera contribuir sigue clonando el repositorio.
3. **Descargar solo lo necesario.** Al elegir un ejercicio se baja la imagen de su lenguaje, con el progreso en pantalla. Las imágenes se adelgazan antes de publicarlas.
4. **README nuevo**, en inglés y español. Arriba del todo: un GIF corto hecho con capturas reales (probar, pista y «Me rindo»), la orden para empezar y una infografía de los labs. Los detalles técnicos pasan a otro documento.

**Terminada cuando:** en un equipo limpio, una sola orden lleva al menú. El objetivo es menos de un minuto hasta el menú y menos de tres hasta el primer ejercicio con una conexión de 100 Mb/s. Hoy no está medido; se mide antes y después.

## Fase 3: modo entrevista

**Antes.** Se elige un perfil (backend Java, full-stack, frontend, Python y datos, algoritmos o DevOps) y una duración: 45, 60 o 90 minutos. StackQuest escoge al azar ejercicios que quepan y que no se hayan hecho.

**Durante.**

- Enunciado, editor, tests visibles y cuenta atrás. Sin pistas, sin guía y sin saber la dificultad.
- «Entregar» pasa, además, todos los tests del proyecto, para detectar si se ha roto otra cosa.
- Al acabar el tiempo se entrega lo que haya. Cerrar la pestaña no detiene el reloj.

**Después.**

- Tres preguntas de seguimiento, como haría quien entrevista. Salen de la sección «Preguntas que pueden seguir», que ya tienen las guías. Se responden por escrito y luego se ve una respuesta de referencia para compararse.
- Un informe con tiempo, tests superados, tests rotos, veces que se probó y cambios hechos. Se puede guardar en `intentos/`.
- Se abre la guía completa.

El informe da **hechos, no una nota de «contratable»**: el programa no puede juzgar la calidad del código ni la explicación, y fingirlo engañaría.

**Terminada cuando:** se hace una entrevista completa de 45 minutos, recargando la página a mitad, y el informe coincide con lo ocurrido.

## Fase 4: inglés

- Interfaz, enunciados, pistas y guías en inglés, con selector de idioma. El formato ya separa los textos por idioma.
- Los pasos de código son los mismos; solo se traduce el texto.
- La verificación falla si a un ejercicio le falta un idioma. A quien contribuye se le pide uno y se ayuda con el otro.
- En modo entrevista se puede pedir el enunciado en inglés, algo habitual en procesos reales.

## Fase 5: contenido nuevo

Por orden de prioridad:

| | Qué | Por qué | Tamaño |
|---|---|---|---|
| 1 | **SQL** como lab propio | Solo hay 2 ejercicios. Es una prueba frecuente y barata de montar | 6 ejercicios: joins, agregación, ventanas, duplicados, índices y bloqueos |
| 2 | **Node.js y TypeScript en backend** | TypeScript solo aparece en frontend. Es el hueco de lenguaje más claro | 6 ejercicios sobre una API existente |
| 3 | **Revisión de código** | Es un formato de entrevista que hoy no existe aquí. Se marcan los problemas de un cambio y se comparan con una lista | 4 ejercicios: Java, Python, TypeScript y SQL |
| 4 | **Escribir los tests** | Reutiliza el sistema de T5 del lab 02, que ejecuta tus tests contra código estropeado | 3 ejercicios: Java, Python y TypeScript |
| 5 | **Construir desde cero** | Imita la prueba para casa: requisitos, una carpeta casi vacía y tests de aceptación | 2 ejercicios |
| 6 | **C# y .NET** | Ausente del todo y común en empresas. Va al final porque exige otra imagen y mantenerla | 6 ejercicios |

**Lo que no añadiría ahora:** Go, Rust, móvil ni Kubernetes. Cada uno exige mantenimiento propio, y Java, Python y frontend ya dan para un catálogo sólido. Quedan abiertos a contribuciones.

**Lo que no hace falta ampliar:** Java. Ya es el lenguaje con más ejercicios.

## Orden y entregas

1A → 1B → 1C → 2 → 3 → 4 → 5. Cada tanda se entrega por separado: rama, verificación, revisión en el navegador y subida a `main` con permiso.

Dos excepciones que se adelantan a la primera entrega: corregir el README desfasado y retirar el modo de referencia del lab 10.

## Riesgos

- **Tiempo de verificación en GitHub.** Con 17 ejercicios tardó 12 minutos, y el límite actual es 40. Antes de terminar la fase 1 hay que repartirlo en trabajos paralelos por lab.
- **Memoria.** Java, Node y Elasticsearch juntos pueden no caber en un portátil. Cada ejercicio arranca solo lo que usa.
- **Imágenes grandes.** Si la de Java no baja lo suficiente, el objetivo de tres minutos no se cumple y habrá que decirlo en el README.
- **Acceso a Docker.** El lanzador controla Docker en el equipo. Con una orden que se copia y pega, esa advertencia tiene que seguir a la vista.
