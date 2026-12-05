# Asistente GLM para Excel (v0.1, prototipo)

Complemento de Excel open source tipo "GPT for Excel", con tu propia API key. Funciona con GLM (Z.ai) o con cualquier proveedor compatible con OpenAI: OpenRouter, DeepSeek, Ollama local, etc.

Qué trae:

- **Panel de chat** que entiende y edita el libro, con el mismo enfoque que los asistentes comerciales:
  - `resumen_libro`: al empezar cada conversación, el modelo recibe un mapa del libro con hojas, encabezados, fórmulas de muestra, tablas, nombres definidos, gráficos y la selección actual.
  - `leer_rango` (valores, fórmulas y formatos), `leer_tabla`, `buscar` (en todo el libro) y `seleccion_actual`.
  - **Contexto automático**: cada mensaje lleva la hoja activa y la selección, así "esto" o "aquí" se refieren a lo que tienes seleccionado.
  - `leer_csv` para tablas grandes.
  - `escribir_rango`, que **no sobrescribe** celdas con contenido salvo que lo autorices. También `copiar_rango` (rellena o arrastra fórmulas y copia formatos), `crear_hoja`, `dar_formato` y `crear_tabla`.
  - `plan_pasos`: el modelo muestra en el panel su lista de pasos y la va marcando.
  - **Skills con carga progresiva** (carpeta `skills/`): el modelo solo ve el nombre y la descripción de cada skill, y carga las instrucciones completas con `leer_skill` cuando el pedido encaja. Incluye `proyecto-inmobiliario`, `modelo-dcf`, `tres-estados` y `auditoria-libro`. Para crear una nueva, añade `skills/<nombre>/SKILL.md` con `name` y `description` en el encabezado.
  - **Base de conocimiento de Excel** (carpeta `conocimiento/`): ver la sección más abajo.
  - `leer_dimensiones` y `dar_formato` con anchos de columna en caracteres (como los muestra Excel) que se convierten a puntos (como los pide Office.js), alto de filas, alineación y ajuste de texto.
  - `ejecutar_officejs`: el modelo escribe código de la API de Excel para lo que no cubren las otras herramientas, como gráficos, tablas dinámicas, validación, formato condicional u ordenar. Ves el código y lo apruebas antes de que se ejecute.
  - Defensa contra *prompt injection*: el contenido de las celdas se trata como dato, nunca como instrucción.
  - Un prompt de sistema con buenas prácticas de modelado financiero: supuestos separados, nada de números fijos en fórmulas, formato de entradas y controles.
  - Antes de cada escritura te pide confirmación (se puede desactivar).
- **Funciones de celda**: `=GLM.PREGUNTAR("pregunta"; [rango])`, `=GLM.CLASIFICAR(texto; categorías)` y `=GLM.EXTRAER(texto; "qué dato")`. Las respuestas se guardan en memoria para no gastar cuota cada vez que Excel recalcula.
- **Tu key no sale de tu PC**. Un servidor local (`server.mjs`) la lee de `.env` y reenvía las llamadas al proveedor. La key nunca llega al navegador del panel ni al archivo de Excel.

## Importante sobre el GLM Coding Plan

La [política de uso de Z.ai](https://docs.z.ai/devpack/usage-policy) limita el Coding Plan a las herramientas de programación que ellos listan. Usarlo aquí puede llevar a limitación, congelamiento o ban de la cuenta. Usa la **API general de pago por uso** (`https://api.z.ai/api/paas/v4`), que es la configuración por defecto.

## Instalación (Windows o Mac con Excel de Microsoft 365)

Requisitos: Node.js 18 o superior.

```bash
cd glm-excel
cp .env.example .env        # en Windows: copy .env.example .env
# Edita .env y pon LLM_API_KEY (y LLM_MODEL si hace falta)
npm run certs               # instala un certificado HTTPS local de confianza (una sola vez)
npm start                   # deja esta ventana abierta mientras usas Excel
```

En otra terminal, para cargar el complemento en Excel:

```bash
npm run sideload
```

Si `sideload` falla, cárgalo a mano. En Excel ve a **Inicio > Complementos > Más complementos > Mis complementos > Cargar mi complemento** y elige `manifest.xml`. En Excel para la web usa la misma ruta.

Luego ve a **Inicio > Asistente GLM > Abrir chat**, o escribe `=GLM.PREGUNTAR("¿qué tendencia ves?"; A1:B13)` en una celda.

## Pruebas

```bash
npm test
```

Las pruebas (25) cubren la conversión de unidades, la revisión de escrituras, las guías de conocimiento, el proxy, las skills (que la key no se filtre, rutas y errores), el bucle del agente con un Excel simulado (incluido el rechazo de cambios) y las funciones de celda.

## Conocimiento de Excel y criterio

Un modelo puede saber de finanzas y aun así romper un libro por no conocer Excel como plataforma. El ejemplo típico: la interfaz de Excel muestra el ancho de columna en **caracteres** (8,43), pero Office.js lo lee y escribe en **puntos** (48). Si el modelo pone `columnWidth = 15` pensando en caracteres, deja una columna de unos 2 caracteres. El complemento trabaja este conocimiento en tres capas:

1. **En el prompt, siempre**: un bloque corto de conocimiento esencial (unidades, fórmulas en inglés con coma, fechas como números de serie, texto con ceros a la izquierda, 15 dígitos de precisión, límites) y de criterio (cuándo preguntar y cuándo decidir, cambio mínimo, respetar el estilo del libro, verificar).
2. **Guías con carga progresiva** (`conocimiento/*.md`): el modelo ve el nombre y la descripción de cada una y la lee con `leer_guia` cuando el tema aplica.

   | Guía | Contenido |
   |---|---|
   | `unidades-y-dimensiones` | caracteres, puntos y píxeles; conversiones; anchos recomendados; autoajuste |
   | `formulas-y-configuracion-regional` | `formulas` vs `formulasLocal`, tabla español-inglés, matrices dinámicas, volátiles, errores |
   | `tipos-de-datos-y-formatos` | fechas, texto vs número, precisión, códigos de formato de número, colores |
   | `office-js` | load/sync, lotes, NullObject, límites de tamaño, errores de la API, deshacer |
   | `limites-y-nombres` | límites de la cuadrícula; reglas para nombres de hoja, tabla y nombres definidos |
   | `formato-y-presentacion` | estructura, alineación, celdas combinadas, encabezados, impresión |
   | `criterio-de-decision` | preguntar o actuar, elegir herramienta, verificar, informar |

3. **En las herramientas, por código** (lo que no conviene dejar a la memoria del modelo):
   - `dar_formato` recibe el ancho en caracteres y lo convierte a puntos; rechaza anchos o altos fuera de los límites de Excel; al autoajustar pone un tope (60 caracteres por defecto).
   - `escribir_rango` no escribe fórmulas con nombres en español (`SUMA`, `BUSCARV`…) ni con `;` como separador, y dice el equivalente en inglés. Aplica formato texto `@` a códigos con ceros a la izquierda o de más de 15 dígitos. Avisa de fechas y números enviados como texto, y tras escribir devuelve las celdas que quedaron con error (`#DIV/0!`, `#REF!`…).

Para añadir conocimiento, crea `conocimiento/<tema>.md` con `name` y `description` en el encabezado (ver `conocimiento/README.md`). Diferencia con `skills/`: una skill es un procedimiento para una tarea (armar un DCF); una guía es conocimiento de Excel que aplica a cualquier tarea.

## Supuestos y límites del prototipo

- **Modelo**: se elige en `.env` con `LLM_MODEL` (p. ej. `glm-5.4`, `glm-5.3`). Tras cambiarlo, cierra la ventana "Asistente GLM" y vuelve a ejecutar `npm start`. Según una fuente externa, `glm-5.4` podría estar disponible solo en el Coding Plan por ahora; si da error, usa `glm-5.3`.
- **Tool calling**: el proveedor debe soportar `tools` en `/chat/completions` (GLM sí). Con modelos locales pequeños el chat puede fallar al usar herramientas.
- **Funciones de celda**: requieren Excel 365 con runtime compartido (SharedRuntime 1.1). No funcionan en Excel 2016/2019 perpetuo.
- **Sin streaming**: la respuesta aparece completa al final.
- **Lectura**: máximo 5.000 celdas por lectura, para no gastar tokens; el modelo debe leer por partes.
- **Uso local**: el servidor escucha solo en `localhost:3000`. Para compartirlo con otras personas habría que publicarlo con HTTPS y autenticación.
- **No probado en un Excel real todavía**: se probó con un Excel simulado y un navegador sin interfaz.

## Comparación con la arquitectura observable de Claude para Excel

| Capacidad | Estado aquí |
|---|---|
| Bucle de agente con herramientas (Office.js) | Hecho |
| Lectura de valores, fórmulas y formatos, CSV y búsqueda | Hecho |
| Escritura con protección contra sobrescritura, copiar y rellenar | Hecho |
| Comodín `execute_office_js` con aprobación | Hecho (`ejecutar_officejs`) |
| Contexto automático (hoja activa y selección) | Hecho |
| Skills con carga progresiva | Hecho (4 incluidas) |
| Panel de pasos (todo) | Hecho (`plan_pasos`) |
| Defensa contra prompt injection y aprobación de acciones | Hecho (prompt + confirmación) |
| Python en sandbox para archivos subidos | Pendiente |
| Búsqueda web | Pendiente (vía proveedor o herramienta en el servidor) |
| Conectores MCP (Snowflake, QuickBooks…) con carga bajo demanda | Pendiente: el servidor local actuaría como cliente MCP |
| Multiagente con PowerPoint o Word | Pendiente: complemento hermano + servidor como puente |
| Memoria de preferencias entre sesiones | Pendiente |
| Compresión de contexto en conversaciones largas | Pendiente |

## Hoja de ruta (ideas para versiones siguientes)

La pieza central es el servidor local (`server.mjs`). Hoy solo reenvía llamadas al modelo. Como todos los complementos hablan con él, puede crecer y convertirse en el punto de coordinación.

1. **Complemento hermano para PowerPoint y Word.** Mismo servidor y misma key, con un manifiesto y herramientas propias (`crear_diapositiva`, `insertar_grafico`). El servidor guarda un "portapapeles de contexto": el panel de Excel publica una tabla o un resumen y el de PowerPoint lo usa. Office no deja que dos complementos se hablen directamente, así que el servidor hace de puente.
2. **Puente con Claude (MCP).** Claude para Excel y Claude para PowerPoint son complementos cerrados de Anthropic, y este complemento no puede hablarles directamente. Lo viable es que el servidor exponga las herramientas del libro como servidor MCP, para que Claude Desktop o Claude Code lean y editen el Excel abierto a través de este complemento. Supuesto: no está verificado todavía.
3. **Modo colaborativo.** Un backend opcional, autoalojado, con autenticación. Tendría endpoints de sesiones compartidas (`/api/salas`), una cola de tareas que un compañero puede tomar, comentarios sobre rangos e historial de cambios hechos por la IA. El servidor local pasaría a ser un cliente de ese backend.
4. **Servidor MCP opcional.** Exponer estas mismas herramientas por MCP para usarlas desde Claude Desktop u otros clientes. No mejora lo que el modelo entiende del libro, porque las herramientas son las mismas.
5. **Otros pendientes.** Streaming de respuestas, registro de consumo de tokens por libro, plantillas de prompts financieros (flujo de caja, conciliación, variaciones) y modo "solo lectura".

## Estructura

```
manifest.xml        Manifiesto del complemento (panel + funciones, runtime compartido)
server.mjs          Servidor HTTPS local: archivos del panel + proxy /api/chat
src/agent.js        Herramientas sobre el libro y bucle del agente
src/functions.js    =GLM.PREGUNTAR / CLASIFICAR / EXTRAER
src/taskpane.*      Interfaz del chat
skills/             Skills (SKILL.md) que el modelo carga bajo demanda
conocimiento/       Guías de conocimiento de Excel que el modelo consulta con leer_guia
tests/test.mjs      Pruebas (node --test)
```

Licencia MIT.
