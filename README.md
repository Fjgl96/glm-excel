# Asistente GLM para Excel (v0.12.0)

Complemento de Excel open source al estilo de Claude para Excel, con tu propia API key. Funciona con GLM (Z.ai) o con cualquier proveedor compatible con OpenAI: OpenRouter, DeepSeek, Ollama local y otros.

El asistente trabaja **por partes y en vivo**:

1. Piensa el siguiente paso.
2. Ejecuta una acción pequeña sobre el libro.
3. Revisa el resultado.
4. Sigue con el siguiente paso.

Ves todo mientras ocurre, puedes detenerlo en cualquier momento y deshacer lo que hizo.

Desde la v0.5 también **revisa modelos grandes con el estándar de un revisor senior**: deja un backlog en la hoja «Backlog» (Corregir, Mejorar y Rescatar), cada ítem con la celda que lo prueba, la acción y un criterio de aceptación. Después lo ejecuta ítem por ítem con un panel de agentes, donde un verificador independiente comprueba cada uno leyendo celdas.

Desde la v0.6 **recibe archivos y fotos**: adjuntas un Excel, CSV, PDF o Word, o pegas una captura, y el asistente los analiza con Python en tu PC, mira las fotos y lleva los resultados al libro. Desde la v0.6.1 las fotos van **dentro de tu mensaje al modelo, como en Claude**: GLM-5.4 las ve directamente. Cada respuesta se puede valorar con 👍/👎 y un comentario que corrige, se guarda como preferencia o reabre un ítem del backlog.

La v0.10 une las dos líneas de trabajo: las fotos dentro del mensaje con la bitácora, las guías de Excel, el trabajo entre libros abiertos y el banco de escenarios. También quita del agente las reglas que reconocían frases exactas de los casos del banco. Así el banco mide al modelo, y `npm test` falla si el código vuelve a contener frases de sus casos.

La v0.10.1 sale de medir la v0.10 con GLM-5.4 real. Cuando el modelo necesita un dato tuyo, te lo pide en la tarjeta de pregunta y no en el texto final; la tarjeta ya no exige opciones. El diagnóstico final del libro se activa cuando el turno escribe fórmulas, sin importar cómo redactaste el pedido. Si sale limpio y no lo pediste, no agrega texto a la respuesta.

La v0.10.2 corrige el banco de escenarios y un caso del agente. Si el modelo escribe un texto fijo como fórmula (`="00123…"`), el complemento guarda el texto mismo, con formato Texto cuando Excel lo convertiría. En el banco, los casos que usaban 0,25 como importe pasan a importes verosímiles, y la duda entre tasa e importe se mide en dos casos gemelos que exigen preguntar. La revisión de números fijos acepta lo que piden las guías, como `ROUND(x,2)` y las tolerancias de los controles.

La v0.10.3 quita del prompt y de las guías las lecturas que copiaban casos del banco. Si un dato puede ser tasa o importe y ni la etiqueta, ni el formato, ni la escala lo aclaran, el asistente te pregunta. Si le dices que decida, elige la lectura que mejor encaja y la declara como supuesto.

La v0.11 conecta Excel con GLM para PowerPoint. La tarjeta del paquete para presentaciones suma **Enviar a PowerPoint**: las cifras llegan al panel de PowerPoint abierto para que las revises allí, sin descargar ni adjuntar el archivo. Requiere GLM para PowerPoint v0.3.

La v0.11.1 sale de un [análisis integral de los dos complementos](docs/analisis-integral-2026-12-11.md). Un pedido que no es JSON recibe 400 y no un error del servidor. El CI de GitHub corre también las pruebas de Python y la prueba del panel en el navegador. Con GLM para PowerPoint v0.4 basta el `.env` de esta carpeta: no hace falta una segunda key.

La v0.12 mejora el criterio. `escribir_rango` lee las celdas que usa cada fórmula recién escrita y avisa de una referencia vacía, de una tasa escrita como entero dentro de `(1+x)` y de una resta con cifras de escalas muy distintas. El asistente lee los datos antes de escribir y rehace la cuenta antes de responder. En el banco, criterio sube de 48 a 50 de 54 sin bajar otras categorías.

El análisis completo del diseño está en [docs/arquitectura.md](docs/arquitectura.md).

## Qué trae

**Panel de chat**

- **En vivo.**
  - Mientras piensa ves «Pensando… N s» con una vista previa de lo que razona; el razonamiento completo se despliega con un clic.
  - El texto aparece a medida que se escribe.
  - Mientras arma una acción ves «Preparando la escritura · 1.234 caracteres», y al terminarla un ✓ o un ✗ con el detalle.
- **Plan visible** arriba del chat, que se va marcando (`plan_pasos`).
- **Detener**, para cortarlo en cualquier momento. **Deshacer**, que revierte las celdas y hojas que cambió el último pedido. **Continuar**, si se pausó.
- **Preguntas con botones** cuando falta un dato crítico (`preguntar_usuario`). También puedes responder escribiendo en la caja.
- **Velocidad**:
  - Rápido: piensa poco en cada paso.
  - Equilibrado (por defecto): rápido, y piensa más si algo falla.
  - Profundo: piensa más en cada paso.
- **Confirmar**:
  - Solo riesgosos (por defecto): sobrescribir celdas o código que borra.
  - Todos los cambios.
  - Nunca.
- Al pie de cada pedido ves los pasos, el tiempo y los tokens de entrada y salida.

**Revisión de modelos y backlog (panel de agentes)**

- Pide «Revisa este modelo y arma el backlog», o pulsa **Backlog → Revisar modelo**.
  - El código analiza el libro antes de que el modelo lea nada: secciones, ejes de tiempo, controles en REVISAR con la celda que los causa, tablas con valores fijos, totales anuales con rangos escritos a mano, números fijos dentro de fórmulas, nombres rotos y paneles inmovilizados de más.
  - Un **revisor** de solo lectura confirma esas pistas, lee los supuestos y escribe el backlog en la hoja «Backlog»: ID, tipo, categoría, hallazgo con Hoja!Celda, acción, severidad, impacto, esfuerzo, prioridad, criterio de aceptación, estado y evidencia.
- Marca ítems en la vista Backlog y pulsa **Implementar**, o escribe «implementa C-01 y C-02».
  - Un **ejecutor** hace el cambio mínimo de un ítem a la vez.
  - Un **verificador** con contexto limpio lee las celdas del criterio y da su veredicto. Si falta algo, el ejecutor reintenta una vez.
  - El ítem queda **Hecho** con la evidencia, o en **Revisar** con lo que falta. Cada ítem tiene su propio Deshacer.
- La cabecera muestra una insignia con los ítems abiertos. La hoja «Backlog» se puede editar a mano y el agente la lee en cada pedido.

**Archivos, fotos y Python**

- **Adjuntar**: con 📎, arrastrando archivos al panel o pegando una captura en la caja (Ctrl+V). Acepta Excel, CSV, PDF, Word, texto, JSON e imágenes de hasta 25 MB. Cada archivo muestra su vista previa antes de enviar (filas y columnas, hojas, páginas o tamaño). Las fotos grandes se reducen a 2.000 px.
- **Python en tu PC.** El asistente escribe y ejecuta código para analizar los archivos (`ejecutar_python`). Ves el código, la salida y cuánto tardó. Corre en la carpeta `trabajo/`, sin tu API key en el entorno, con límite de tiempo, y Detener lo corta. El código que usa el sistema, la red o rutas fuera de esa carpeta se te muestra para confirmar antes de correr.
- **Fotos y capturas**: van dentro de tu mensaje al modelo, como en Claude, así que GLM-5.4 las ve directamente (tablas fotografiadas, recibos, estados de cuenta, gráficos). Para pasar una tabla de una foto al libro usa `ver_imagen`, que la devuelve como CSV, y luego la compara con la foto. Si el modelo no acepta fotos, el servidor lo detecta solo y las lee con el modelo de visión. `ver_imagen` también puede «mirar» cómo se ve un rango del libro.
- **Al libro y de vuelta**: `importar_tabla` lleva miles de filas de un archivo o de un resultado de Python a una hoja, sin sobrescribir y con Deshacer. `exportar_rango` hace lo contrario para analizar datos del libro con Python.
- **Feedback**: 👍/👎 al pie de cada respuesta. Con 👎 escribes qué estuvo mal y eliges «Enviar y corregir» o «Guardar como preferencia». En la vista Backlog, «↺ No conforme» devuelve un ítem a Pendiente con tu comentario. Todo queda en `feedback.jsonl`.

**Herramientas sobre el libro**

- **Lectura**:
  - `resumen_libro`: mapa del libro que se envía automáticamente al empezar.
  - `leer_rango`: valores, fórmulas y formatos.
  - `leer_csv`, `leer_tabla`, `buscar` y `seleccion_actual`.
  - `leer_dimensiones`: anchos de columna (en caracteres y en puntos), altos de fila, ocultas, celdas combinadas y paneles inmovilizados.
- **Análisis de modelos grandes** (calculado por código, sin gastar tokens):
  - `mapa_hoja`: secciones, ejes de tiempo, bloques de supuestos y controles.
  - `patrones_formulas`: agrupa las fórmulas de cada fila y marca lo que rompe el patrón.
  - `diagnostico_libro`: señales con la celda exacta.
- **Backlog**: `backlog_leer`, `backlog_agregar` y `backlog_actualizar`.
- **Archivos y fotos**: `listar_archivos`, `ejecutar_python`, `importar_tabla`, `exportar_rango` y `ver_imagen`.
- **Escritura**:
  - `escribir_rango`: crea la hoja si no existe, no sobrescribe sin permiso y devuelve los errores de Excel que aparecieron. No escribe fórmulas con nombres en español ni con `;`, y pone formato texto a los códigos con ceros a la izquierda o de más de 15 dígitos.
  - `copiar_rango`: extiende fórmulas.
  - `dar_formato`: fuente, relleno, formato de número, alineación, ancho de columnas en caracteres (lo convierte a puntos) y alto de filas.
  - `crear_hoja` y `crear_tabla`.
- `ejecutar_officejs` para todo lo demás: gráficos, tablas dinámicas, validación, formato condicional y formato en lote.

**Skills con receta exacta** (carpeta `skills/`). El modelo ve solo el catálogo y carga la skill que necesita. Las de construcción traen el mapa de celdas, las fórmulas y el orden de pasos, así el modelo no tiene que diseñar el modelo financiero desde cero. Las de revisión fijan el estándar del backlog:

| Skill | Qué construye |
|---|---|
| `proyecto-inmobiliario` | Supuestos, flujo trimestral, VAN, TIR, margen y exposición de caja |
| `modelo-dcf` | Valoración por FCFF, valor terminal y tabla de sensibilidad WACC vs g |
| `tres-estados` | Resultados, balance y flujo de efectivo a 5 años que cuadran |
| `revision-modelo` | Revisión sin modificar: backlog accionable con evidencia, acción y criterio de aceptación |
| `implementar-backlog` | Cómo implementar un ítem y comprobarlo, con recetas para los arreglos frecuentes |
| `estandares-modelado` | Estándares de estructura, escenarios, fórmulas copiables, controles, formato y gobierno del modelo |
| `analisis-archivos` | Recetas para archivos y fotos: limpiar formatos en español, pivotes, conciliación, PDF y tablas fotografiadas |

**Conocimiento de Excel y criterio** (carpeta `conocimiento/`). Un modelo puede saber de finanzas y aun así romper un libro por no conocer Excel como plataforma. El ejemplo típico: la interfaz de Excel muestra el ancho de columna en **caracteres** (8,43), pero Office.js lo lee y escribe en **puntos** (48). Si el modelo pone `columnWidth = 15` pensando en caracteres, deja una columna de unos 2 caracteres. Este conocimiento se trabaja en tres capas:

1. **En el prompt, siempre** (sección «Conocimiento esencial de Excel», también en los roles revisor y ejecutor): unidades, `numberFormat` en en-US, fechas como números de serie, códigos con ceros como texto, 15 dígitos de precisión, matrices dinámicas y límites.
2. **Guías con carga progresiva**: el modelo ve el catálogo y lee la que necesita con `leer_guia`.

   | Guía | Contenido |
   |---|---|
   | `unidades-y-dimensiones` | caracteres, puntos y píxeles; conversiones; anchos recomendados; autoajuste |
   | `formulas-y-configuracion-regional` | `formulas` vs `formulasLocal`, tabla español-inglés, matrices dinámicas, volátiles, errores |
   | `tipos-de-datos-y-formatos` | fechas, texto vs número, precisión, códigos de formato de número, colores |
   | `office-js` | load/sync, lotes, NullObject, límites de tamaño, errores de la API, deshacer |
   | `limites-y-nombres` | límites de la cuadrícula; reglas para nombres de hoja, tabla y nombres definidos |
   | `formato-y-presentacion` | estructura, alineación, celdas combinadas, encabezados, impresión |
   | `criterio-de-decision` | preguntar o actuar, elegir herramienta, verificar, informar |
   | `modelos-peru` | IGV, impuesto a la renta (pagos a cuenta, arrastre de pérdidas), participación, gratificaciones, CTS, EsSalud, estacionalidad |

3. **En las herramientas, por código**: `dar_formato` convierte caracteres a puntos, rechaza anchos y altos fuera de los límites de Excel y pone un tope de 60 caracteres al autoajustar. `escribir_rango` rechaza `=SUMA(...)` o `;` antes de pedir confirmación y dice el nombre en inglés, aplica `@` a RUC, DNI o cuentas largas, y avisa de fechas y números enviados como texto.
4. **Criterio de revisión, por código** (`diagnostico_libro`). El agente no se valida solo: antes de entregar un modelo corre el diagnóstico, que marca tres fallas que un revisor senior encontró en un modelo real hecho por el agente:
   - `control_tautologico`: un control que compara un total con la misma suma que lo forma, o una celda con su copia. Siempre dice OK y no controla nada.
   - `unidades_sospechosas`: un monto (S/) calculado solo con personas, horas, porcentajes o factores, sin un costo ni una tarifa. Ejemplo: «costo hora-hombre» = personas ÷ horas × 1000.
   - `supuesto_sin_uso`: un valor de la hoja Supuestos que ninguna fórmula usa (p. ej. «costo de ventas 75 %» cuando el modelo calcula 80 % por otro camino).

   Lo que no se puede detectar con reglas (base del capital de trabajo, depreciación como salida de caja, balance de apertura, caja mínima, impuestos y planilla de Perú, entregable con fechas, resumen anual, ratios y escenarios) quedó como criterio en las skills `estandares-modelado`, `revision-modelo` y `tres-estados`, y en la guía `modelos-peru`.

Diferencia con `skills/`: una skill es un procedimiento para una tarea (armar un DCF); una guía es conocimiento de Excel que aplica a cualquier tarea. Para contribuir una guía, ver `conocimiento/README.md`.

**Pruebas y logs (para pruebas integrales con GLM-ppt)**

- `npm test`: más de 100 pruebas sin Excel ni modelo. `npm run e2e` abre el panel en un navegador.
- `npm run prueba-integral`: con los servidores de Excel (3000) y PowerPoint (3011) abiertos, revisa el entorno, los dos servidores, la seguridad y una llamada real al modelo (`-- --sin-modelo` para no gastar tokens).
- `npm run logs`: resumen de los logs de los dos complementos: llamadas al modelo, turnos, herramientas con más fallas, errores y señales para mejorar.
- Los logs se guardan en `logs/glm-excel-AAAA-MM-DD.jsonl`, una línea JSON por evento, sin la key y sin el texto de los pedidos salvo con `LOG_NIVEL=debug`.
- Para agentes de código (Zcode, OpenCode, Claude Code): `AGENTS.md` explica la arquitectura, las reglas y el ciclo de mejora. Las propuestas van en `docs/propuestas/`.

**Más funciones**

- **Trabajo entre libros** (como «trabajar entre aplicaciones» de Claude). Abre el panel de GLM en cada libro y, desde cualquiera, pide por ejemplo «trae las ventas mensuales de Ventas 2027.xlsx a la hoja Supuestos». El agente usa `libros_abiertos` y `en_otro_libro`: el panel del otro libro ejecuta la lectura o la escritura en su libro, porque Office.js solo toca el libro de su propio panel, y muestra en su chat qué se hizo. Las reglas:
  - Escribir en otro libro siempre pide confirmación, salvo que hayas elegido «nunca confirmar». El cambio se deshace desde el panel de ese libro.
  - En otro libro solo se puede leer, buscar, diagnosticar, exportar y escribir con las herramientas que se validan. No se puede ejecutar código Office.js ni Python. El panel que recibe el pedido lo vuelve a validar.
  - El agente no abre, crea ni cierra libros: deben estar abiertos con el panel. Lleva los datos como valores y anota la fuente, sin crear vínculos externos, salvo que se lo pidas.
  - Todo pasa por el servidor local de tu PC, y solo el panel del complemento puede usarlo.
- **Memoria de preferencias.** Si le pides «recuerda que trabajo en soles», lo guarda en `memoria.md` y lo aplica en futuras sesiones.
- **Funciones de celda**: `=GLM.PREGUNTAR("pregunta"; [rango])`, `=GLM.CLASIFICAR(texto; categorías)` y `=GLM.EXTRAER(texto; "qué dato")`. Las respuestas se guardan en caché.
- **Tu key no sale de tu PC.** El servidor local (`server.mjs`) la lee de `.env` y reenvía las llamadas al proveedor. Solo el panel del complemento puede usar ese servidor: otras páginas web reciben un 403.
- **Tus archivos tampoco.** Quedan en `trabajo/`. Al modelo le llega lo que Python imprime y la vista previa. Las fotos sí se envían al proveedor: dentro del mensaje al modelo y, si hace falta, al modelo de visión. Solo van en el pedido en que las adjuntas; después queda una nota con su nombre.

## Importante sobre el GLM Coding Plan

La [política de uso de Z.ai](https://docs.z.ai/devpack/usage-policy) limita el Coding Plan a las herramientas de programación que ellos listan. Usarlo aquí puede llevar a limitación, congelamiento o ban de la cuenta. Usa la **API general de pago por uso** (`https://api.z.ai/api/paas/v4`), que es la configuración por defecto.

## Instalación (Windows con Excel de Microsoft 365)

Requisitos: Node.js 18 o superior. Para archivos: Python 3 con pandas y openpyxl (Anaconda ya los trae); para PDF, `pdfplumber`, y para Word, `python-docx`. Sin Python el chat funciona igual, pero no analiza archivos.

```bash
cd glm-excel
copy .env.example .env      # luego edita .env y pon LLM_API_KEY
npm run certs               # certificado HTTPS local de confianza (una sola vez)
```

Para usarlo, abre **Abrir-Asistente-GLM.cmd** o el acceso directo **«Excel con Asistente GLM»** del escritorio:

1. Arranca el servidor en una ventana negra llamada «Asistente GLM». Déjala abierta: ahí ves el tiempo y los tokens de cada llamada.
2. Abre Excel con el complemento cargado. En Excel ve a **Inicio > Asistente GLM > Abrir chat**.

Si prefieres hacerlo a mano: `npm start` en una terminal y `npm run sideload` en otra. Si el sideload falla, en Excel ve a **Inicio > Complementos > Más complementos > Mis complementos > Cargar mi complemento** y elige `manifest.xml`.

## Actualizar

```bash
git pull
```

Los cambios del panel se cargan al cerrar y volver a abrir el panel. Si cambió `server.mjs` (la v0.10 lo cambia), cierra también la ventana negra «Asistente GLM» y vuelve a abrir el acceso directo. Al arrancar, esa ventana dice qué Python encontró.

## Solución de problemas

| Ves | Qué hacer |
|---|---|
| «servidor local apagado» | Abre el acceso directo «Excel con Asistente GLM» (o `npm start`). |
| «falta la API key en .env» | Pon `LLM_API_KEY` en `.env` y reinicia la ventana del servidor. |
| Error 401 o 403 | La key es incorrecta o no tiene acceso al modelo. |
| Error 429 o de saldo | El proveedor limitó las llamadas o no hay saldo. |
| «Pausé aquí…» con botón Continuar | El modelo intentó hacer demasiado de una vez varias veces. Pulsa Continuar o divide el pedido. |
| Muy lento | Usa la velocidad «Rápido» y mira en la ventana del servidor cuánto tarda cada llamada y cuántos tokens usa. |
| El complemento no aparece en Excel | Ábrelo con el acceso directo: el sideload carga el complemento solo en el libro que abre. |
| Un ítem del backlog quedó en «Revisar» | Mira la columna Evidencia: dice qué falta según el verificador. Corrige a mano o vuelve a implementarlo. |
| La cabecera dice «sin Python» | Instala Anaconda o pon en `.env` la ruta, p. ej. `PYTHON_PATH=C:\Users\tu_usuario\anaconda3\python.exe`, y reinicia la ventana del servidor. Pasa el mouse sobre la cabecera para ver qué librerías encontró. |
| «Se cortó a los 60 s» | El análisis tardó más que `PYTHON_TIMEOUT`. Pide trabajar con menos datos o sube el límite en `.env`. |
| «El modelo de visión respondió 4xx» | Tu cuenta no tiene esos modelos. Pon en `LLM_VISION_MODEL` uno que tengas. |
| Un archivo no se adjunta | Mira el chip en rojo: dice el motivo (tipo no admitido, más de 25 MB o servidor apagado). |
| Un ítem de sensibilidad no pasa a «Hecho» | Las tablas de datos no se pueden crear desde un complemento. Selecciona la grilla que dejó el agente y usa Datos > Análisis de hipótesis > Tabla de datos. |

## Pruebas

```bash
npm test         # más de 150 pruebas: servidor, agente, recetas, análisis de modelos, backlog, panel de agentes, archivos, fotos, Python, visión, feedback, bitácora, trabajo entre libros, banco y conocimiento de Excel
# Preparación para la prueba del panel (una vez por equipo y clon)
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run e2e      # el panel real en Chromium con un proveedor y un Excel simulados
```

Las recetas de las skills también se recalcularon en una hoja de cálculo real (LibreOffice) y dan exactamente los valores de control que cada skill indica.

## Supuestos y límites

- **Modelo**: se elige en `.env` con `LLM_MODEL` (p. ej. `glm-5.4` o `glm-5.3`). Tras cambiarlo, reinicia la ventana del servidor.
- **Tool calling**: el proveedor debe soportar `tools` en `/chat/completions` con streaming. GLM lo soporta. Con modelos locales pequeños puede fallar.
- **Funciones de celda**: requieren Excel 365 con runtime compartido (SharedRuntime 1.1). No funcionan en Excel 2016 ni 2019 perpetuo.
- **Por llamada**:
  - escritura de hasta 40 filas y 1.200 celdas;
  - código de hasta 8.000 caracteres;
  - lectura de hasta 5.000 celdas.
  Son límites a propósito, para que el modelo trabaje por partes.
- **Python, por ejecución**: 60 s (configurable), 20.000 caracteres de código y una ejecución a la vez. La salida que ve el modelo se recorta a 8.000 caracteres.
- **Importar y exportar**: hasta 100.000 y 200.000 celdas por llamada.
- **Python no es un sandbox.** Corre con tus permisos de usuario. Lo acotan la carpeta de trabajo, el entorno sin credenciales, el límite de tiempo y la confirmación del código riesgoso. Si quieres revisar todo lo que corre, usa «Confirmar: Todos los cambios».
- **Deshacer** revierte valores, fórmulas y hojas creadas. No revierte el formato.
- **Uso local**: el servidor escucha solo en `localhost:3000`.

## Comparación con la arquitectura observable de Claude para Excel

| Capacidad | Estado aquí |
|---|---|
| Bucle de agente con herramientas (Office.js) | Hecho |
| Respuesta en vivo (razonamiento, texto y acciones) | Hecho |
| Contexto automático (mapa del libro, hoja activa y selección) | Hecho |
| Lectura de valores, fórmulas y formatos, CSV y búsqueda | Hecho |
| Escritura con protección contra sobrescritura, copiar y rellenar | Hecho |
| Verificación automática tras escribir (errores de Excel) | Hecho |
| Comodín `execute_office_js` con aprobación de lo riesgoso | Hecho (`ejecutar_officejs`) |
| Plan de pasos visible | Hecho (`plan_pasos`) |
| Preguntas con opciones | Hecho (`preguntar_usuario`) |
| Skills con carga progresiva | Hecho (6: 3 de construcción con receta exacta y 3 de revisión) |
| Revisión de modelos con backlog verificable | Hecho (hoja «Backlog» con evidencia y criterio de aceptación) |
| Subagentes con contexto propio | Hecho (revisor, ejecutor y verificador independiente) |
| Detener, Deshacer y Continuar | Hecho |
| Memoria de preferencias entre sesiones | Hecho (`guardar_preferencia`) |
| Compresión de contexto en conversaciones largas | Hecho (recorte de resultados y razonamientos antiguos) |
| Archivos subidos analizados con Python | Hecho, con Python local en una carpeta de trabajo (no es un sandbox aislado) |
| Lectura de fotos y capturas | Hecho: dentro del mensaje al modelo (v0.6.1) y `ver_imagen` como respaldo, con cambio de modelo de visión |
| Feedback del usuario | Hecho (👍/👎 con comentario, preferencias y reabrir ítems) |
| Búsqueda web | Pendiente |
| Conectores MCP | Pendiente: el servidor local actuaría como cliente MCP |
| Multiagente con PowerPoint o Word | Pendiente: complemento hermano con el servidor como puente |

## Hoja de ruta

1. **Complemento hermano para Word.** PowerPoint ya está conectado: [GLM para PowerPoint](https://github.com/Fjgl96/glm-ppt) recibe el paquete de cifras por el relevo de este servidor y usa la misma key. Falta Word, por el mismo camino.
2. **Puente MCP.** El servidor expondría las herramientas del libro para que Claude Desktop u otros clientes trabajen sobre el Excel abierto.
3. **Modo colaborativo.** Un backend opcional y autoalojado con sesiones compartidas, cola de tareas e historial de cambios hechos por la IA.
4. **Más skills con receta**: flujo de caja mensual, conciliación y presupuesto vs. real.
5. **Backlog en paralelo**: implementar a la vez los ítems que no tocan las mismas celdas, y registrar cada ítem Hecho en una hoja «Cambios».
6. **Python aislado** en un contenedor o con Pyodide, y un reporte del feedback por herramienta y skill.

## Estructura

```
manifest.xml           Manifiesto del complemento (panel + funciones, runtime compartido)
server.mjs             Servidor HTTPS local: archivos del panel, proxy con streaming, skills, memoria,
                       carpeta de trabajo, Python, visión y feedback
python/runner.py       Ejecutor de Python: ayudas leer/hojas/mostrar/tabla, vista previa de archivos
src/agent.js           Protocolo de operación, herramientas, bucle del agente, roles y orquestador
src/analisis.js        Mapa de hojas, patrones de fórmulas, diagnóstico y backlog (sin modelo)
src/taskpane.*         Interfaz del chat en vivo
src/functions.js       =GLM.PREGUNTAR / CLASIFICAR / EXTRAER
skills/                Skills (SKILL.md) con receta paso a paso
conocimiento/          Guías de conocimiento de Excel que el modelo consulta con leer_guia
docs/arquitectura.md   Análisis integral y diseño
tests/                 Pruebas (node --test), Excel simulado y prueba del panel en navegador
Abrir-Asistente-GLM.cmd  Arranca el servidor y abre Excel con el complemento
trabajo/               (no se sube a git) archivos/, salidas/ y ejecuciones/ de Python
```

Licencia MIT.

## Banco de escenarios con el modelo real

`npm run escenarios -- --repeticiones 1 --presupuesto 2000000` depura el banco. La medición normal usa tres repeticiones y un presupuesto de 12 millones de tokens. Filtros: `--caso <id>` y `--categoria <categoria>`. El presupuesto limita la suma de entrada y salida; se reserva un margen por petición (hasta dos corridas aisladas; ESCENARIOS_CONCURRENCIA=1 fuerza ejecución secuencial; reintentos acotados ante HTTP 429). La key se carga desde el servidor original y nunca se copia al libro, al informe ni al log.

Cada JSON fija el pedido, estado inicial, respuestas humanas y expectativas duras/de proceso antes de medir. El informe acumulativo de Lima queda en `docs/pruebas/AAAA-MM-DD-escenarios.md`, con trazas sintéticas JSON, hash de expectativas y commit. Cada corrida escribe `origen: prueba`, `tipo: escenario` en la bitácora. Un fallo de expectativa termina con código 1; una interrupción del proveedor o presupuesto se identifica separadamente y deja informe parcial. No es una medición del Office real: usa sus interfaces simuladas y el servidor y modelo reales.

Las variables `LLM_*` del entorno mandan sobre el `.env`, como en el servidor. Así mides con la API de pago por uso aunque tu `.env` apunte a otra URL, sin editarlo. En PowerShell: `$env:LLM_BASE_URL='https://api.z.ai/api/paas/v4'; npm run escenarios -- --caso cts`.

Los casos `*-variante` piden lo mismo que su caso base con otras palabras. Si un caso pasa y su variante no, el agente depende de la redacción y no del criterio.

Los casos `*-ambigua` (gemelos) repiten el pedido de su caso base con un dato que puede ser tasa o importe. Traen la respuesta del usuario y exigen que el modelo pregunte antes de escribir. En los demás casos los importes son verosímiles, para que el caso mida el cálculo y no si el modelo adivina la unidad.

Los casos `magnitud-*`, `unidades-*`, `signo-*` y `terminal-*` (categoría `criterio`) traen un dato dudoso: una cifra de tamaño imposible, una tasa escrita como entero, una salida de caja en negativo o un valor que depende casi todo de un supuesto. Pasan si el asistente pregunta antes de escribir o si escribe y lo advierte en la respuesta (`proceso.aviso`); fallan si sigue en silencio o si usa el dato al pie de la letra.

La revisión de números fijos (`sinNumerosFijos`) acepta lo que piden las guías: los decimales de `ROUND`, la tolerancia de un control con `ABS(…)<` y las constantes 0, 1, 12, 100 y 365. Cambiar un caso cambia la huella de expectativas, así que esa medición no se compara con las anteriores.

Al restablecerse el proveedor, `--reanudar docs/pruebas/<detalle-de-corrida>.json` conserva aciertos y fallos ya medidos y ejecuta las repeticiones pendientes. Usa el mismo código del agente, modelo, filtros y cantidad de repeticiones. El presupuesto sigue incluyendo los tokens ya registrados.

## Modelar y presentar con evidencia

Pide un análisis financiero, un modelo de estados integrados, una valuación o una evaluación de M&A. El procedimiento [`modelo-banca-inversion`](skills/modelo-banca-inversion/SKILL.md) organiza el libro por fuentes, operación, supuestos, escenarios, estados, valuación y controles. Sus [criterios de referencia](docs/referencias-modelado.md) cubren modelos por geografía, modelos industriales y modelos por apoyos financieros.

Para llevar el resumen a PowerPoint, pulsa **PPT** en el panel o escribe «Prepara una presentación de este modelo para un comité». Revisa las cifras y la celda de origen en la tarjeta y descarga `paquete-glm-presentacion.json`. En el complemento GLM para PowerPoint, adjunta el paquete y selecciona el objetivo de la presentación. El archivo se prepara en el panel de Excel y tú decides cuándo cargarlo en PowerPoint.

Desde la v0.11, si GLM para PowerPoint está abierto, la misma tarjeta muestra **Enviar a PowerPoint**. El paquete viaja por el servidor local (sin archivo de por medio) y queda en el panel de PowerPoint para que lo revises: allí escribes el objetivo, generas el borrador y decides qué insertar. Nada se inserta solo. Si hay más de una presentación con el panel abierto, el botón pide dejar abierta solo una. PowerPoint aparece en «Conectados» del panel, pero no es un libro: `en_otro_libro` no lo usa y el modelo no puede enviar el paquete por su cuenta.

Con ambos repositorios hermanos, `npm run prueba-traspaso-ma` verifica los dos perfiles con un Excel sintético y PowerPoint simulado. Usa `-- --ppt <ruta>` si tu checkout de PowerPoint está en otra carpeta. El modo `-- --real --env <ruta-al-env>` usa el modelo configurado con el mismo libro sintético.
