# Lab 02 — Java Legacy & Refactoring

## Docker-first setup

Prerequisites: Git, Docker with Compose, VS Code and Dev Containers. Java, Maven and PostgreSQL stay inside Docker. Open this Lab in VS Code, run **Dev Containers: Reopen in Container**, then verify `java --version`, `mvn --version` and `docker compose --profile test run --rm test` in the container terminal. The documented baseline is `16 PASS / 13 FAIL`.

## Visual debugging

Open a focused JUnit test and choose **Debug Test** so VS Code launches the exact test JVM. Put the breakpoint in the production method under test and confirm Variables, Watch, Call Stack, Step Over/Into/Out and Continue. For HTTP debugging, select **Lab 02 — Debug Spring** and press `F5`. No JDWP host port or host JDK is used.

## Contrato

Backend monolítico Spring Boot 3.5.4, Java 21, Maven 3.9.9, PostgreSQL 17-alpine, JPA/Flyway, JUnit 5, Mockito y Docker Compose. Investiga, caracteriza y refactoriza incrementalmente; no hagas big-bang rewrite, no cambies contratos HTTP/schema ni uses Error Lens como verdad.

Arquitectura: `HTTP -> PaymentController -> LegacyPaymentProcessor -> repositories -> PostgreSQL`, con auditoría y notificación. Comandos:

```bash
docker compose config
docker compose up --build postgres app       # HTTP 127.0.0.1:18082
docker compose --profile test run --rm test
docker compose --profile dev up --build -d postgres dev
docker compose down
```

`postgres-test` es efímero/aislado; Flyway aplica V1, crea `refund` y carga seed. PostgreSQL no publica puertos.

## Baseline y Easy

Baseline deliberado: **29 tests, 16 PASS, 13 FAIL**: T1 (2), T2 (1), T3 (1), T4 (2) y T6 (7). Los seis ejercicios se juegan también en la web; la guía de cada uno está en `exercises/`.

- **T1 CAPTURED**: comparación de referencias (`==`) en `LegacyPaymentProcessor`; solución validada: `CAPTURED.equals(currentStatus)`.
- **T2 notificación duplicada**: dos llamadas `notifyProcessed`; dejar una (verificar con Mockito).
- **T3 auditoría fallida**: el `catch` deja `processed=true`; no confirmar estado si falla una operación necesaria.
- **T4 merchant inactivo**: ruta legacy muta antes de validar `active=false`; validar merchant primero.

Starting point: ejecuta suite, sigue controller→processor→repository y reproduce con seed/tests. Hints: 1) stack trace/valores, 2) breakpoint en cada `if`, 3) verifica interacciones y estado persistido. Error común: editar el test deliberado.

Guided debugging: reproduce un ticket focalizado, captura stack trace y estado persistido, sigue una llamada completa con el debugger, formula una hipótesis, cambia una sola regla y ejecuta el test focalizado antes de la suite.

## Intermediate — characterization/refactoring

Añade characterization tests para estados, amount, merchant, provider reference, auditoría y notificación antes de mover código. Flujo obligatorio **RED → GREEN → REFACTOR**: cambio mínimo, suite tras cada paso, diff reversible. Extrae validación/decisión/side-effects sin cambiar contratos. Hints: 1) extrae una regla, 2) protege cada extracción, 3) compara HTTP, auditorías, estado e interacciones. No mezcles corrección y reescritura.

## Advanced — Partial Refund y concurrencia

TDD para `POST /api/payments/{paymentId}/refunds`, body `{"amount":25.00}`: solo CAPTURED, amount > 0, suma ≤ captured, primer parcial, segundo hasta completar y over-refund rechazado; cubrir inexistente/no CAPTURED, cero y negativo. Debe demostrarse RED/GREEN/REFACTOR.

Advanced real: caracteriza refunds concurrentes (`RefundTest`) y valida antes de incorporar locking/aislamiento/idempotencia; la invariantes monetaria no puede romperse. Hints: 1) BigDecimal/saldo, 2) persistencia atómica, 3) carrera y reintento. No lo incorpores al baseline sin diseño.

## Learning / Interview / Review

Learning usa hints y debugger; Interview exige explicar evidencia, trade-offs y compatibilidad; Review exige caracterización, diff pequeño, límites transaccionales y matriz verde.

### Mentor / AI spoilers

Raíces verificadas: T1 igualdad de referencias; T2 llamada duplicada; T3 mutación en catch; T4 validación tardía. Con las guías de T1–T4 y T6 pasan los 29 tests. T5/T6 admiten soluciones incrementales múltiples; no cambies challenge tests, schema o contratos.

## Validation matrix y troubleshooting

| Área | Evidencia |
|---|---|
| Compose | `docker compose config`; postgres healthy |
| Compile | Maven compile/testCompile Java 21 |
| App/Flyway | Spring Boot arriba, V1/seed consultables |
| Debugger | Debug Test / Lab 02 — Debug Spring inside the Dev Container |
| Baseline | 29 = 16 PASS + 13 FAIL deliberados |
| Green temporal | T1–T4, characterization y refund pasan |
| Refactor | contratos/schema/comportamiento preservados |

Revisa healthcheck/puertos ante fallos Compose; el warning Byte Buddy dynamic-agent es tooling/JDK, no challenge. Si cambia el conteo, restaura tests deliberados. Elimina solo volúmenes locales del laboratorio si Flyway queda obsoleto.

## Agent Continuity

Alcance exclusivo de este directorio. Mantener baseline 16/29. T1–T4 deliberados; T5 characterization + refactor incremental; T6 Partial Refund TDD; Advanced puede explorar concurrencia/aislamiento. Antes de entregar: suite Docker, `git diff -- lab-02-java-legacy-refactoring` y ausencia de soluciones temporales.

## Acceptance and continuity

Acceptance requires independently reproducible red tests for each ticket, characterization coverage for existing behaviour, refund rules covered by tests, and an explainable repeatable Docker suite. Reproduce with the commands above, inspect controller → processor → repository, and run focused before full tests. If Compose or Maven fails, inspect health, dependencies and Flyway separately from challenge failures.

Agent Continuity: work only in this directory; preserve the deliberate tests; use RED → GREEN → REFACTOR with reversible edits; review HTTP/schema, persisted state, side effects, transaction boundaries and concurrency. Contributors may add further specialised challenges without changing existing contracts.
