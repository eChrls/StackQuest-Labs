# Guía: eventos equilibrados

## Qué te están preguntando

Es el ejercicio clásico de la **pila**. Se evalúa si reconoces el patrón («lo último que se abre es lo primero que se cierra») y si cubres los casos límite sin que te los recuerden.

Contar no basta: `([)]` tiene una apertura y un cierre de cada tipo y aun así es incorrecta. El número no dice nada del orden.

## Paso 1: Emparejar cada cierre con la última apertura

Se recorre la línea una vez:

- una apertura se guarda en la pila;
- un cierre saca la última apertura y comprueba que sean del mismo tipo;
- cualquier otro carácter se ignora.

Si llega un cierre con la pila vacía, no hay nada que cerrar y la respuesta es falso. Comprobarlo antes de sacar evita además un error en ejecución.

Falta un caso: `((` termina sin ningún cierre incorrecto y se da por buena.

## Paso 2: Comprobar que no queda nada abierto

Al terminar, la pila contiene los bloques sin cerrar. La línea está equilibrada solo si la pila está vacía. Eso resuelve también la línea vacía, sin tratarla aparte.

El coste es **O(n)** en tiempo y, en el peor caso, **O(n)** en memoria: una línea formada solo por aperturas.

## Errores habituales

- Sacar de la pila sin comprobar si está vacía: falla con `)`.
- Olvidar la comprobación final: acepta `((`.
- Usar la clase `Stack`: está sincronizada y su propia documentación recomienda `Deque`.

## Alternativas

Con un solo tipo de símbolo no hace falta pila: basta un contador que nunca baje de cero y termine en cero.

## Preguntas que pueden seguir

- **¿Y si hay que decir dónde está el error?** Guarda en la pila la posición junto al símbolo.
- **¿Y si `<` también puede ser «menor que»?** Los símbolos dejan de bastar: hay que entender la gramática de la línea.
