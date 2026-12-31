# StackQuest Web: diseño

Fecha: 2026-12-26. Estado: aprobado, con la condición de conservar todos los ejercicios y niveles que ya existen.

## Qué es y por qué

StackQuest pasa de ser un repositorio de retos que hay que montar a mano a un juego que se abre en el navegador: eliges ejercicio, pulsas "Empezar" y practicas en un VS Code a pantalla completa y sin IA, como en muchas entrevistas técnicas. Si te atascas, pides pistas. Si te rindes, ves la resolución explicada.

Lo pedido:

1. Lo más portable posible, sin depender del VS Code del usuario ni de su `settings.json`.
2. Editor web a pantalla completa, sin IA, abierto ya en el ejercicio.
3. Bombilla: un comentario ayuda con el siguiente paso.
4. Resolución completa, con comentarios, guía y paso a paso.
5. Los intentos son código de sesión. Guardarlos en local es opcional y git los ignora.
6. Los ejercicios y mejoras de terceros entran por PR.
7. Se conservan todos los ejercicios y niveles que ya tiene cada lab.

## Límites

**Fuera de la primera versión:** usar el VS Code local, web pública, cuentas de usuario, puntuaciones, y pistas que analicen el código escrito.

**No debe ocurrir nunca:**

- que practicar deje cambios pendientes en git;
- que haga falta instalar Java, Node, Python, PHP o VS Code;
- que StackQuest borre recursos de Docker de otros proyectos;
- que la resolución se vea antes de rendirse;
- que un ejercicio publicado sea imposible de aprobar.

## Catálogo que se conserva

Los 67 ejercicios actuales mantienen su lab, su identificador y su nivel. No se elimina ni se fusiona ninguno.

| Lab | Fácil | Intermedio | Avanzado | Total |
|---|---|---|---|---|
| 01 Java/Spring | E1 E2 E3 | I1 I2 | A1 A2 | 7 |
| 02 Java legacy | T1 T2 T3 T4 | T5 | T6 | 6 |
| 03 React + Spring | T1 T2 T3 T4 | T5 T6 T7 | A1 A2 | 9 |
| 04 Angular + Spring | E1 E2 | I1 I2 | | 4 |
| 05 Vue + PHP | E1 E2 | I1 I2 | | 4 |
| 06 Python datos | E1 E2 E3 | I1 I2 I3 | A1 A2 | 8 |
| 07 IA aplicada | E1 E2 E3 | I1 I2 I3 | | 6 |
| 08 AWS/DevOps | E1 E2 E3 | I1 I2 I3 | | 6 |
| 09 Frontend | Landing | Catálogo | Producto | 3 |
| 10 Entrevista | E1 E2 E3 | I1 a I7 | A1 A2 | 12, más SQL S1 y S2 |

El menú los muestra todos desde la primera versión, agrupados por lab y nivel. Los que aún no están convertidos aparecen como "Aún sin versión web" y enlazan a su README. Los que existen en Java y Python dejan elegir lenguaje.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. VS Code web en Docker (elegido)** | Igual para todos; ignora la configuración del usuario | Imágenes grandes la primera vez |
| B. VS Code local con perfil limpio | Más ligero | Depende de la instalación de cada uno |
| C. Web pública | Nada que instalar | Servidores de pago y ejecución de código ajeno |

## Cómo se usa

1. `docker compose up` en la raíz del repo. `start.cmd` y `start.sh` hacen lo mismo y además abren el navegador.
2. El menú muestra los ejercicios por lab, nivel y lenguaje, y las sesiones sin terminar.
3. "Empezar" prepara la sesión y abre el editor en el fichero del ejercicio.

```text
+--------------------------------------------------------------------+
| E1 Pareja de transacciones  12:41  [Probar] [Pista 1/3] [Me rindo] |
+-----------+--------------------------------------+-----------------+
| Ficheros  | def find_pair(amounts, target):      | Enunciado       |
|           |   (pista) ¿Qué necesitas recordar    | Ejemplos        |
|           |           de cada importe ya visto?  | Criterios       |
+-----------+--------------------------------------+-----------------+
```

- **Probar:** ejecuta los tests del ejercicio sobre el código actual y muestra el resultado.
- **Pista:** revela una cada vez. Aparece como comentario anclado a la línea, sin modificar el fichero. Las pistas son fijas y siguen un orden: no leen lo que has escrito.
- **Me rindo:** pide confirmación. Abre la guía y compara tu código con el de cada paso. Se puede aplicar paso a paso; tu versión anterior se conserva en la sesión.
- **Guardar intento:** copia tus ficheros cambiados a `intentos/<fecha>-<ejercicio>/`.
- **Reiniciar / Terminar:** vuelve al inicio, o borra la sesión tras confirmar.

Cerrar el navegador no pierde nada: la sesión sigue en "Continuar".

## Arquitectura

### Lanzador

Un contenedor con un servidor Node pequeño y una página estática. Monta:

- el repo en **solo lectura**, así que practicar no puede ensuciarlo;
- `intentos/` con escritura, incluida en `.gitignore`;
- el socket de Docker, para crear las sesiones.

Publica un único puerto fijo en `127.0.0.1`, configurable con `STACKQUEST_PORT`, y reenvía por él el editor de cada sesión.

### Comprobaciones previas

Antes de crear una sesión revisa la conexión con Docker, la memoria, el disco y las redes. Si Docker no tiene rangos libres, prueba subredes propias que no choquen con las existentes. Si tampoco puede, explica el motivo y no borra nada.

### Sesión

Cada sesión tiene un volumen propio con una copia del ejercicio, un contenedor de trabajo y los servicios que necesite, como PostgreSQL. La copia excluye pistas, resoluciones, `reference/` y los README con spoilers.

El editor, el lenguaje, los tests y el depurador comparten contenedor y ficheros. Así se evita el fallo actual de los labs 04, 05, 07 y 08, donde los tests usan una copia antigua del código.

El control de código fuente del editor queda desactivado: no hay cambios "pendientes de commit".

Las aplicaciones web de los labs se ven en puertos libres publicados solo en `127.0.0.1`.

### Imágenes de trabajo

Cuatro imágenes sobre Debian con code-server: Java y Node, Python, PHP y Node, y web con Playwright. Incluyen las extensiones de Open VSX ya instaladas, la extensión de StackQuest y los ajustes del editor. No instalan nada al abrir una sesión.

La IA se quita con `chat.disableAIFeatures` y eliminando la extensión Copilot que trae code-server. El ajuste va en `Machine/settings.json`: en `User/settings.json` con un directorio propio no se aplicó en las pruebas. Los ajustes se restauran en cada sesión.

### Extensión de StackQuest

Pinta el enunciado, las pistas, los resultados y la guía dentro del editor. Pide cada pista o paso al lanzador en el momento de usarlo, de modo que el contenido no está en la sesión antes.

### Pantalla completa

El navegador solo la permite tras un clic, y ese clic es "Empezar". El editor va incrustado en la página para conservarla al cargar. En Chrome y Edge se captura `Esc` para que no saque de la pantalla completa mientras se programa. Si el navegador la rechaza, se sigue en la ventana normal con un botón para reintentar.

### Seguridad

El socket de Docker da control total sobre Docker en ese equipo. Por eso el lanzador solo escucha en `127.0.0.1`, usa una cookie `SameSite=Strict` con un token por arranque, valida `Host` y `Origin`, y solo acepta ejercicios del catálogo, nunca comandos enviados por el navegador. Los contenedores de sesión no reciben el socket y tienen límite de memoria.

## Formato de un ejercicio

```text
lab-NN-.../exercises/E1-nombre/
  exercise.yaml        título, nivel, minutos, imagen, servicios,
                       fichero inicial, comando de test
  es/statement.md      enunciado, ejemplos y criterios
  <variante>/es/hints.yaml       pistas en orden: texto, fichero y ancla
  <variante>/es/walkthrough.md   guía: diagnóstico, pasos, alternativas, errores
  <variante>/steps/01.patch ...  código comentado de cada paso
```

Una variante es un lenguaje o stack, como `python` o `java`. Todo ejercicio tiene al menos una.

El ancla de una pista es un fragmento de código, no un número de línea. Si el usuario ya lo ha cambiado, la pista se muestra al principio del fichero.

Se amplían los `exercise.yaml` que ya existen en el lab 10.

## Contribuciones

- Todo ejercicio o mejora externa entra por PR.
- `main` se protege exigiendo PR y CI en verde; el propietario conserva la excepción para mantenimiento. Hoy no está protegida. Es un ajuste de GitHub y se pedirá permiso antes de activarlo.
- La CI comprueba en cada ejercicio modificado que sus tests fallan al inicio, que aprueban tras aplicar todos los pasos y que no se rompe ningún otro test. Esto detecta tests imposibles y tests que aprueban con el defecto presente.
- Se actualizan `LAB_SPEC.md`, `CONTRIBUTING.md`, la plantilla de PR, la guía editorial y `workspace-integrity.yml`, que hoy prohíben publicar resoluciones. Siguen prohibidos los intentos personales.
- Los spoilers salen de los README. El del lab 02 explica hoy la causa de T1 a T4 en la parte visible.

## Fases

1. **Base y piloto:** lanzador, sesiones, extensión, CI y dos ejercicios completos: lab 10 E1 (Python y Java) y lab 01 E1 (con PostgreSQL).
2. **Conversión:** labs 01, 02, 03, 06, 07 y el resto del 10.
3. **Reparación y conversión:** labs 04, 05 y 09.
   - 04 y 05: cuatro comprobaciones de frontend con el fallo escrito a mano.
   - 05: un test aprueba con el filtro invertido, y el backend no es Laravel aunque la documentación lo diga.
   - 09: el catálogo Angular no arranca en un clon limpio porque el montaje oculta sus dependencias.
4. **Casos especiales:** lab 08, cuyos retos E1 y E2 tratan de la propia configuración de Compose, y los ejercicios SQL, que no tienen entorno de ejecución.

En la fase 1 se añade también `.gitattributes` para que los scripts funcionen en Linux al clonar desde Windows. Cada fase tiene su propio plan. Los README y el modo actual de uso siguen valiendo hasta que se convierta cada lab.

## Cuándo está lista la fase 1

- En un equipo solo con Docker, git y navegador, `docker compose up` lleva al menú.
- Los dos pilotos se pueden empezar, probar, resolver, reiniciar, guardar y abandonar.
- Editar un fichero cambia el resultado de "Probar" sin reconstruir nada.
- Tras una sesión completa, `git status` sale limpio, también después de guardar el intento.
- No aparece ningún chat, panel ni comando de IA en el editor.
- La sesión no contiene pistas ni resoluciones sin pedir.
- Arranca con los rangos de red de Docker agotados.
- Funciona en Windows y Linux. En macOS y ARM se comprueba antes de anunciar compatibilidad.

## Comprobado y por comprobar

**Comprobado el 2026-12-26 en Windows:** code-server 4.151.0 abre directamente el fichero del ejercicio; el ajuste oculta el chat; se instala la extensión de Python; funciona incrustado en otra página; un contenedor puede usar Docker con el repo en solo lectura; la copia en un volumen es editable; una subred propia evita el error de redes agotadas; la imagen de code-server existe para amd64 y arm64.

**Comprobado después en Chromium 1248:** pantalla completa, captura de `Esc`, editor detrás del puerto único y ausencia de elementos de IA con los ajustes de máquina.

**Por comprobar:** Firefox (no cargó en una prueba automatizada con versiones desparejadas), Safari, y arranque en Linux, macOS y ARM.

## Decisiones propias, a corregir si no encajan

- Pistas y guías primero en español; el formato admite más idiomas.
- Las imágenes se construyen en cada equipo. Publicarlas ya hechas queda para más adelante.
- Las sesiones duran hasta que se terminan a mano.
- Cronómetro y número de pistas usadas son informativos.
- Una sola sesión activa a la vez; las demás quedan paradas para ahorrar memoria.

## A criterio de quien lo construya

Aspecto del menú, estructura interna del servidor, textos de la interfaz y valores de límites de memoria.
