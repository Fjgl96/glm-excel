# ejecutar_officejs cambia datos sin confirmación ni Deshacer
- Fecha: 2027-01-01 · Autor: Claude (Opus 5.5) · Repos: ambos (el reintento ante 429 y 5xx va en los tres servidores)
- Estado: en curso (rama agente/officejs-lista-blanca, sobre agente/confirmaciones-seguras)
- Prioridad: impacto 3 · esfuerzo 1

## Evidencia
Con el código del PR #17, `requiereConfirmacion("riesgosas", "ejecutar_officejs", …)` devuelve `false` para `copyFrom`, `sort.apply`, `replaceAll`, `autoFill`, `moveTo` y `merge`, y también para `set({ format: {…}, values: … })`, porque la regex corta en la primera llave. Todos cambian o reordenan datos. Además, `ejecutar_officejs` no registraba instantánea: Deshacer no lo revertía.

Por otro lado, ningún servidor reintentaba ante 429 o 5xx del proveedor: el primer límite por minuto terminaba el pedido.

## Problema
La confirmación era una lista negra: deja pasar todo lo que no nombra. Un modelo que ordena una tabla o copia un bloque encima de datos lo hace sin tarjeta y sin forma de volver atrás. Choca con la regla de seguridad «las escrituras riesgosas piden confirmación».

## Cambio propuesto
- `src/agent.js`: `ejecutar_officejs` se confirma si el código llama a un método fuera de `METODOS_SEGUROS` (leer, navegar, dar formato, inmovilizar paneles y métodos de JavaScript). `.add(` solo es seguro en `conditionalFormats`, `charts`, `series`, `names`, `worksheets`, `tables` y `autoFilter`. Se mantienen las palabras prohibidas de antes y los caminos que salen del libro.
- `src/agent.js`: si el código puede cambiar datos, antes de correrlo se guarda una instantánea del rango usado de las hojas que nombra (o de la activa). Deshacer vacía lo nuevo y repone valores y fórmulas. Si una hoja pasa de 20.000 celdas o el código elige hojas por variable, el resultado trae `deshacer: false` y un aviso.
- `src/taskpane.js`: la tarjeta dice qué operaciones no reconocidas usa el código.
- `server.mjs`: `pedirConReintento` reintenta 429 y 5xx hasta dos veces, con Retry-After (máximo 20 s) o 1 s y 3 s. Registra `reintento_proveedor`.

## Cómo se verifica
Pruebas nuevas en `tests/test.mjs`: lista blanca (9 casos que ahora se confirman y 6 de formato que no), Deshacer tras un `ejecutar_officejs` que escribe, y reintento del proxy (429 → 503 → 200, y 401 sin reintento). Las recetas de las skills siguen sin pedir confirmación.

## Riesgos
Toca una regla de seguridad, así que no se une sin revisión humana. Puede aparecer alguna tarjeta nueva donde antes no la había (por ejemplo, ordenar con la guía de Office.js): eso es lo buscado. Conviene correr el banco antes de unir para ver si cambia algún caso.

## Revisión
