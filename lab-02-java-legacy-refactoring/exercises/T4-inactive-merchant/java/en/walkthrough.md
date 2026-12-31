# Guía: comercio inactivo

## Qué te están preguntando

El **orden de las validaciones**. Una regla correcta no sirve si otra rama termina el método antes.

## Diagnóstico

Con `merchantIsActive = false` y `hasProviderReference = true`, la condición larga queda así:

```
(… || (true && true)) && (true || …)   →   true
```

El método entra en una ruta antigua, marca el pago como procesado y termina. La comprobación del comercio inactivo está justo debajo y nunca se ejecuta.

## Paso 1: Validar antes de actuar

El rechazo pasa a estar antes de la rama. Desde ese punto se sabe que el comercio está activo, y todo lo que hablaba de comercios inactivos sobra:

- La ruta antigua ya no se puede alcanzar y se borra.
- La condición se queda en «pagado y con referencia».

La regla general es comprobarlo todo primero y cambiar algo solo después. Así, un rechazo nunca deja cambios a medias.

La comparación `currentStatus == CAPTURED` también es sospechosa, pero es otro fallo (T1) y no se toca aquí.

## Errores habituales

- Añadir otra condición a la que ya era ilegible.
- Repetir el rechazo dentro de la rama y dejar el de abajo: dos copias de la misma regla.
- Deshacer el cambio con `setProcessed(false)` en lugar de no hacerlo.

## Alternativas

- **Un método que reúna todas las validaciones** y se llame al principio. Es más claro, y es el camino que sigue T5.

## Preguntas que pueden seguir

- **¿Y si alguien usaba esa ruta antigua?** Hay que preguntarlo antes de borrarla. El registro escribe «old merchant route» cada vez que se usa, así que se puede comprobar en producción.
- **¿Y si el comercio se da de baja mientras se procesa el pago?** La lectura no lo bloquea, así que podría colarse. Si importa, hay que bloquear la fila del comercio o volver a comprobarlo al confirmar.
