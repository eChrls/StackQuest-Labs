# Caracterizar y refactorizar

`LegacyPaymentProcessor` funciona, pero nadie se atreve a tocarlo. Los cuatro fallos anteriores (T1 a T4) ya están corregidos. Ahora toca poder cambiarlo **sin miedo**.

## Qué hay que hacer

1. **Caracterizar.** Escribe en `CharacterizationTest` lo que el procesador hace hoy, aunque te parezca raro. Hay un test de ejemplo y métodos de ayuda.
2. **Refactorizar.** Simplifica `LegacyPaymentProcessor` sin cambiar nada de lo que hace.

## Cómo se comprueba

`RefactoringTest` mira tres cosas:

- **Tus tests sirven.** Los ejecuta contra versiones del procesador estropeadas a propósito. En cada una debe fallar al menos un test tuyo.
- **El comportamiento es el mismo.** Compara tu versión con la original en cientos de casos: resultado, auditorías, avisos y estado del pago.
- **El código es más simple.** `processPayment` tiene como mucho 25 líneas con código, de hasta 120 caracteres, y no quedan métodos privados sin usar.

## Reglas

- El constructor y `processPayment` conservan su firma.
- No edites `RefactoringTest` ni la carpeta `support`.
- Si encuentras algo que parece un error, anótalo. No lo corrijas en la misma tanda.
- Los mensajes del registro no forman parte del contrato.

## Cómo empezar

Escribe primero los tests, con el procesador intacto. Después, cambia una sola cosa cada vez y pulsa **Probar**.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- Puedes nombrar algún comportamiento sorprendente que has conservado.
