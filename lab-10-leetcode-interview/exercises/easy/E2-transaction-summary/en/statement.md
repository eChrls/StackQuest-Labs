# Resumen de transacciones

Cada noche llega un fichero con las transacciones del día y el equipo financiero necesita saber **cuánto dinero aprobado ha movido cada usuario**.

Cada línea tiene cuatro campos separados por `|`:

```text
fecha|usuario|importe|ESTADO
```

Implementa la función y devuelve el total aprobado de cada usuario.

## Ejemplo

| Línea | ¿Cuenta? |
|---|---|
| `2026-08-20T10:00\|user-1\|25.50\|APPROVED` | sí |
| `2026-08-20T10:02\|user-2\|40.00\|DECLINED` | no, está rechazada |
| `2026-08-20T10:05\|user-1\|15.50\|APPROVED` | sí |

Resultado: `user-1` con `41.00`.

## Reglas

- Solo cuentan las líneas con el estado exacto `APPROVED`, en mayúsculas.
- Un usuario sin transacciones aprobadas no aparece en el resultado.
- Una línea mal formada, con otro número de campos o un importe que no es un número, se ignora sin detener el resto.
- El total debe ser exacto: `Decimal` en Python o `BigDecimal` en Java.

## Se considera resuelto cuando

- Todos los tests del ejercicio están en verde.
- El fichero se recorre una sola vez.
- Sabes explicar por qué no usas coma flotante para dinero.
