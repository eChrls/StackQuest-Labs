# StackQuest Web, fase 1: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `docker compose up` abre en el navegador un menú con los 67 ejercicios y permite jugar dos completos: lab 10 E1 (Python y Java) y lab 01 E1.

**Architecture:** Un contenedor lanzador (Node) lee el repo en solo lectura, crea sesiones con la CLI de Docker y reenvía el editor por un único puerto. Cada sesión es un volumen, un contenedor de trabajo con code-server y sus servicios. Una extensión propia pinta las pistas y las comparaciones dentro del editor.

**Tech Stack:** Node 24 (ESM, `node:test`), `yaml`, `marked`, Docker CLI, code-server 4.151.0 sobre Debian, API de extensiones de VS Code.

**Spec:** `docs/superpowers/specs/2026-12-26-stackquest-web-design.md`

## Global Constraints

- El usuario solo necesita Docker con Compose v2, git y un navegador.
- El repo se monta en solo lectura; lo único escribible es `intentos/`, ignorado por git.
- Un único puerto en `127.0.0.1`: `STACKQUEST_PORT`, por defecto `17300`.
- El `compose.yml` raíz usa `network_mode: bridge`, para arrancar aunque no queden rangos de red.
- Todo recurso de Docker creado lleva la etiqueta `stackquest=1` y nombre `stackquest-*`. Nunca se borra otro.
- Los contenedores de sesión no reciben el socket de Docker y llevan límite de memoria.
- Los ajustes del editor van en `Machine/settings.json`, con `chat.disableAIFeatures: true` y `git.enabled: false`.
- Los 67 ejercicios conservan lab, identificador y nivel.
- Textos visibles en español. Ninguna ruta versionada contiene `solution`, `solved`, `answer` ni `backup`.

## Review Focus

- Clon de Windows con CRLF: los parches se aplican igual y la sesión recibe LF (tarea 2).
- Rangos de red de Docker agotados: la sesión arranca con una subred propia (tarea 3).
- El usuario cambia o borra la línea ancla: la pista sale al inicio del fichero (tarea 5).
- Código que no compila o test que no termina: "Probar" muestra la salida y corta a los 180 s (tarea 4).
- Reiniciar el lanzador o el PC con una sesión a medias: "Continuar" recupera código, pistas y tiempo (tarea 4).

## File Structure

| Ruta | Responsabilidad |
|---|---|
| `compose.yml`, `start.cmd`, `start.sh` | Arranque |
| `launcher/catalog.yaml` | Los 67 ejercicios: lab, id, nivel, título, `path` si está convertido |
| `launcher/src/catalog.js` | Leer y validar catálogo y ejercicios |
| `launcher/src/staging.js` | Copiar un ejercicio, normalizar finales de línea, aplicar pasos |
| `launcher/src/junit.js` | Interpretar informes de tests |
| `launcher/src/docker.js` | Única puerta a la CLI de Docker; red y comprobaciones previas |
| `launcher/src/sessions.js` | Ciclo de vida y estado de las sesiones |
| `launcher/src/server.js`, `proxy.js` | API, páginas, seguridad y reenvío del editor |
| `launcher/public/` | Menú y pantalla de juego |
| `launcher/bin/verify.js` | Verificación de ejercicios para la CI |
| `workbench/common/` | Ajustes y extensión de StackQuest |
| `workbench/python/`, `workbench/java/` | Imágenes de trabajo |

---

### Task 1: Catálogo

**Files:** Create `launcher/package.json`, `launcher/catalog.yaml`, `launcher/src/catalog.js`; Test `launcher/test/catalog.test.js`

**Interfaces — Produces:**
- `loadCatalog(repoRoot): {labs: [{id, dir, title, exercises: [{key, id, level, title, playable, variants: [{id,label}]}]}]}`; `key` es `lab-10/E1`.
- `loadExercise(repoRoot, key): {key, id, title, level, minutes, dir, statement, variants}`; cada variante: `{id, label, image, source, exclude, open, test, report, env, services, hints: [{text,file,anchor}], walkthrough, steps: [{title, patch}]}`.

- [ ] Tests: hay 67 ejercicios y los recuentos por lab son `7,6,9,4,4,8,6,6,3,14`; las claves son únicas; `level` es `easy|intermediate|advanced|sql`; `loadExercise` rechaza una clave desconocida y una ruta que sale del repo; todo ejercicio con `path` tiene enunciado, al menos 3 pistas, guía y al menos un paso.
- [ ] Ejecutar `npm test` en `launcher/`: falla. Implementar. Repetir: aprueba. Commit.

### Task 2: Preparación de ficheros y resultados

**Files:** Create `launcher/src/staging.js`, `launcher/src/junit.js`; Test `launcher/test/staging.test.js`, `launcher/test/junit.test.js`

**Interfaces — Produces:**
- `stage(repoRoot, variant, destDir): Promise<void>`: copia `source` sin `exclude` ni `.git, target, node_modules, __pycache__, .pytest_cache, .devcontainer, .vscode, compose.yml, Dockerfile, .dockerignore, README*, reference`; convierte CRLF a LF en ficheros de texto.
- `applyStep(destDir, patchText): Promise<string[]>`: aplica con `patch -p1` y devuelve los ficheros cambiados; lanza si no encaja.
- `changedFiles(baseDir, otherDir): Promise<string[]>`.
- `parseJUnit(xml): {total, failed, cases: [{name, status, message}]}`; `status` es `pass|fail|skip`.

- [ ] Tests: un origen CRLF queda en LF; un binario no cambia; `reference/` y README no se copian; un parche CRLF se aplica sobre LF; un parche que no encaja lanza; JUnit de pytest y de Surefire con aprobado, fallo, error y omitido.
- [ ] Ver fallar, implementar, ver aprobar, commit.

### Task 3: Docker

**Files:** Create `launcher/src/docker.js`; Test `launcher/test/docker.test.js` con una función `run` simulada

**Interfaces — Produces:** `createDocker(run)` con `ensureNetwork()`, `preflight(): {ok, problems: string[]}`, `buildImage(name, onLine)`, `startService(sid, service)`, `startWorkbench(sid, opts)`, `writeVolume(volume, dir)`, `readWorkspace(sid, destDir)`, `exec(sid, cmd, timeoutMs)`, `stop(sid)`, `resume(sid)`, `remove(sid)`.

- [ ] Tests: con `all predefined address pools` prueba `10.231.X.0/24`; con `Pool overlaps` pasa al siguiente; si ninguno vale, el mensaje explica cómo liberar redes y no borra nada; todo `run`, `volume create` y `network create` lleva `stackquest=1`; `remove` solo toca nombres de esa sesión.
- [ ] Ver fallar, implementar, ver aprobar, commit.

### Task 4: Sesiones y servidor

**Files:** Create `launcher/src/sessions.js`, `launcher/src/proxy.js`, `launcher/src/server.js`, `launcher/Dockerfile`, `compose.yml`, `start.cmd`, `start.sh`; Modify `.gitignore`, `.gitattributes`; Test `launcher/test/sessions.test.js`, `launcher/test/server.test.js`

**Interfaces — Produces:**
- Estado en `/state/<sid>.json`: `{id, exercise, variant, status, createdAt, elapsedMs, hintsShown, gaveUp, view, lastTest}`; `status` es `preparing|running|stopped|failed`.
- `POST /api/sessions {exercise, variant}` y `POST /api/sessions/:id/{resume|test|hint|give-up|show-step|apply-step|save|reset|finish}`; `GET /api/catalog`, `/api/sessions`, `/api/sessions/:id`.
- `GET /internal/state` y `/internal/file?step=&path=` para la extensión, con cabecera `x-stackquest-token`.
- `/edit/<sid>/` reenvía HTTP y WebSocket al puerto 8080 del contenedor de trabajo.

- [ ] Tests: una pista cada vez y nunca más de las que hay; los pasos no se entregan antes de `give-up`; empezar otra sesión detiene la activa; el estado sobrevive a recrear el gestor; `test` corta a los 180 s y devuelve la salida; `save` escribe solo los ficheros cambiados; `Host` u `Origin` ajenos reciben 403; sin cookie, 403; `/internal` sin token, 403.
- [ ] Ver fallar, implementar, ver aprobar, commit.

### Task 5: Imágenes y extensión

**Files:** Create `workbench/common/settings.json`, `workbench/common/extension/{package.json,extension.js}`, `workbench/python/Dockerfile`, `workbench/java/Dockerfile`; Test `launcher/test/anchor.test.js`

**Interfaces — Produces:** `findAnchor(text, anchor): number` en `workbench/common/extension/anchor.js`, línea basada en 0 y `0` si no aparece. La extensión consulta `/internal/state` cada segundo, crea un hilo de comentario por pista y abre `vscode.diff` cuando cambia `view`.

- [ ] Tests de `findAnchor`: presente, ausente, con distinta sangría, fichero vacío.
- [ ] Construir ambas imágenes con contexto en la raíz. Las dependencias de los pilotos quedan dentro: los tests corren con `--network none` salvo el lab 01, que solo necesita su PostgreSQL.
- [ ] Commit.

### Task 6: Interfaz

**Files:** Create `launcher/public/{index.html,play.html,app.css,menu.js,play.js}`

- [ ] Menú: labs, niveles, filtros por nivel y lenguaje, sesiones por continuar. Los no convertidos muestran "Aún sin versión web" y enlazan a su README en GitHub.
- [ ] Juego: cronómetro, Probar, Pista n/N, Me rindo, Guardar, Reiniciar, Terminar, pantalla completa con `keyboard.lock(['Escape'])`, y panel con enunciado, resultado, pistas y guía. Confirmar antes de rendirse, reiniciar o terminar.
- [ ] Commit.

### Task 7: Pilotos, verificación y CI

**Files:** Modify `lab-10-leetcode-interview/exercises/easy/E1-pair-transactions/exercise.yaml`; Create su contenido y `lab-01-java-spring-debugging/exercises/E1-captured-total/`; Create `launcher/bin/verify.js`, `.github/workflows/exercises.yml`; Modify `docs/LAB_SPEC.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/INTERVIEW_RESEARCH_AND_EDITORIAL_GUIDE.md`, `README.md`, `README.es.md`

- [ ] `verify.js`: por variante, los tests fallan al inicio, aprueban tras los pasos, y los fallos del resto de la suite no aumentan.
- [ ] Contenido en español de los tres pilotos, con código comentado en cada paso.
- [ ] La CI ejecuta los tests del lanzador y `verify.js`.
- [ ] Commit.

### Task 8: Prueba de principio a fin

- [ ] Con Chromium automatizado, en los tres pilotos: empezar, ver el fichero abierto, probar en rojo, pedir pistas, rendirse, aplicar pasos, probar en verde, guardar, reiniciar y terminar.
- [ ] Comprobar: `git status` limpio, ningún elemento ni comando de IA, ni pistas ni pasos en `/workspace`, arranque con las redes agotadas y cero recursos `stackquest-*` tras terminar.
- [ ] Repetir los tests del lanzador en un contenedor Linux sobre un clon con LF.
