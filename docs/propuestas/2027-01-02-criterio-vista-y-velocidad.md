# Yupana mira lo que hizo, da menos vueltas y edita lo que ya existe

- Fecha: 2027-01-02 · Autor: Claude (Opus 5.6) · Repos: glm-excel, glm-word, glm-ppt, yupana-core
- Estado: propuesta; solo está hecho lo de GLM, OpenRouter y DeepSeek, y el aviso del selector de velocidad (rama local `agente/deepseek`)
- Prioridad: impacto 3 · esfuerzo 3 (se divide en cinco etapas)

## En una página

1. **Yupana trabaja a ciegas.** Casi nunca mira cómo quedó lo que hizo. En una prueba, el modelo de visión que ya usamos encontró 17 de 18 defectos de formato en unos 4 segundos por imagen. Es la mejora de mayor valor.
2. **La demora viene de las dos partes.** Con el mismo modelo, el pedido bajó de 92 a 56 segundos al reducir el razonamiento, y de 56 a 37 al quitar vueltas de nuestra estructura.
3. **Word y PowerPoint llenan moldes.** No leen ni corrigen lo que ya está hecho, aunque Office lo permite.
4. **Cada modelo tiene reglas propias.** GLM directo y los modelos por OpenRouter ya quedaron adaptados en una rama aparte; DeepSeek ya se probó con key real.

## Qué se midió

### Velocidad en Excel

Pedido: agregar margen y total, dar formato y crear un gráfico en una tabla de 6 meses. Modelo real (glm-5.4), Excel simulado.

| Forma de trabajar | Corridas | Mediana | Rango |
|---|---:|---:|---:|
| A. Razonamiento alto, como estaba configurado | 3 | 92 s | 89–118 s |
| B. Razonamiento bajo | 4 | 56 s | 37–100 s |
| C. B + herramientas de tabla y gráfico en un solo paso | 3 | 53 s | 40–67 s |
| D. C + el libro ya leído y la revisión a cargo de la aplicación | 4 | 37 s | 26–68 s |

- Las herramientas nuevas **por sí solas casi no ayudaron** (C contra B). Ayudó quitar las vueltas de leer, verificar y planificar (D).
- Trece de las 14 corridas pasaron una revisión básica de fórmulas, total y gráfico. Falló una de B, sin causa investigada.
- Son pocas corridas y los rangos se cruzan. La dirección es clara; las cifras exactas, no.
- No incluye el tiempo de mirar imágenes, que en esta prueba se simuló.

### Selector de velocidad

`LLM_REASONING_EFFORT=high` en la configuración manda sobre Rápido, Equilibrado y Profundo. Las 24 llamadas registradas el 2 de enero salieron en alto. El panel no lo advierte donde se elige la velocidad.

Más razonamiento tampoco dio mejor criterio cuando se midió en diciembre: 103 de 111 casos contra 108 de 111, con 17 % más tokens.

### Mirar imágenes

Nueve imágenes ficticias: tres correctas y seis con defectos (textos encimados, letra casi invisible, `####`, formatos mezclados, tabla fuera de la hoja, título huérfano).

| Forma de llamar a glm-5.3-flash | Mediana por imagen | Defecto principal encontrado |
|---|---:|---:|
| Como hoy, con razonamiento | 12,7 s | 6 de 6 |
| Sin razonamiento | 3,6 s | 17 de 18 |

- En las imágenes correctas comentó algo en 3 de 9 revisiones, casi siempre sobre gustos o contenido. Hay que filtrar eso para que no «arregle» lo que está bien.
- El defecto que se le escapó, una tabla fuera del margen, se puede detectar midiendo posiciones, sin IA.

## Qué criterios cambian

| Hoy | Propuesta | Motivo |
|---|---|---|
| Verificar que no haya errores | Verificar y **mirar el resultado** antes de decir «listo» | Un libro sin errores puede verse mal |
| Una escritura por respuesta | Agrupar todo lo que ya se puede decidir | Cada vuelta cuesta unos 4 s |
| Pedir al modelo que lea el libro | Enviar de entrada la hoja activa y la selección | Siempre se necesita |
| Cargar una skill y seguirla «al pie de la letra» | Usar skills solo en trabajos especializados y como guía | En pedidos comunes suman pasos y rigidez |
| Plan obligatorio desde 3 acciones | Plan solo en trabajos largos | Actualizarlo también cuesta vueltas |
| El modelo llama al diagnóstico | La aplicación lo ejecuta sola y avisa si hay algo | Tarda poco y no depende de que se acuerde |
| Moldes fijos en Word y PowerPoint | Leer, proponer cambios y editar lo existente | Es lo que se hace con un documento real |

**Se mantienen** las reglas de criterio financiero, los avisos de cifras de ChatGPT/Codex, las confirmaciones y la aprobación antes de escribir en Word y PowerPoint. Ya mostraron valor y no son la causa de la demora.

## Revisión visual: cómo funcionaría

1. **Mirar.** Captura la sección donde está la persona.
2. **Medir.** Comprueba sin IA lo que se puede calcular: elementos fuera de la hoja, cajas encimadas, `####`, textos cortados.
3. **Ver.** El modelo de visión busca lo que solo se nota mirando.
4. **Corregir.** Aplica los arreglos de formato, sin tocar cifras ni textos.
5. **Volver a mirar.** Máximo dos rondas. Si algo sigue mal, lo dice.

Se activaría con un botón «Revisar cómo se ve» y sola después de crear tablas, gráficos o diapositivas. Por defecto corrige lo que Yupana acaba de crear; sobre lo que ya era de la persona, propone y espera su aprobación. Como la captura se envía al proveedor de IA, el panel lo avisa.

| Programa | Cómo se obtiene la imagen | Estado |
|---|---|---|
| PowerPoint | `Slide.getImageAsBase64`, imagen de la diapositiva | Disponible en Office 2504 o posterior; Yupana no lo usa |
| Excel | `Range.getImage`, imagen del rango | Ya se usa; falta comprobar si incluye los gráficos que están encima |
| Word | No hay función directa. Se exporta el documento a PDF y se convierte en imagen la página actual | Documentado por Microsoft; falta probarlo y medirlo con documentos largos |

**Estado: hecho en Excel y PowerPoint, en la rama `agente/deepseek`, y probado en Office real el 2027-01-02 con DeepSeek y archivos de ejemplo.** Una corrida por caso:

- PowerPoint: detectó el texto que se salía, corrigió ese y el encimado en dos rondas, y **Deshacer ajustes** lo devolvió. Dos diapositivas nuevas se revisaron solas en 4,5 s.
- Excel, botón: detectó 7 detalles, los corrigió en 23 s sin tocar cifras y **Deshacer** devolvió formato y anchos.
- Excel, automática: total, formato y gráfico en 23 s; corrigió sola la columna demasiado ancha y terminó sin avisos.
- Ajustes que salieron de la prueba: la captura se ciñe a los datos; sin gráficos se corrige solo con `dar_formato`; se mide el `####` aunque Excel devuelva el texto completo y la columna demasiado ancha; no se repite la mirada si la zona ya se vio bien.
- Límite: en una tabla correcta, 3 de 8 miradas vieron un texto «cortado» que no existía. Por eso el aviso final solo afirma lo medido en las celdas o visto en un gráfico; lo demás queda en el detalle del paso.

Medición con DeepSeek 1214 y sin razonar, sobre imágenes ficticias:

| Prueba | Resultado |
|---|---|
| Excel: 2 hojas con defectos, 3 veces cada una | Los detectó las 6 veces |
| Excel: 1 hoja correcta, 3 veces | Ninguna falsa alarma |
| PowerPoint: 5 diapositivas con defectos, 3 veces cada una | Los detectó las 15 veces; 13 quedaron corregidas en la primera ronda |
| PowerPoint: 3 diapositivas correctas, 3 veces cada una | Ninguna falsa alarma |
| Tiempo por mirada | 1 a 3 s |

Las dos que no quedaron eran un texto más largo que su recuadro. Por eso se agregó una segunda ronda en PowerPoint, probada solo con un modelo simulado.

## Word y PowerPoint

**PowerPoint.** Leer la presentación, cambiar una diapositiva puntual, usar los diseños de la plantilla y crear tablas nativas. Office no tiene una función para crear gráficos en PowerPoint: se insertan desde un archivo generado aparte, editables.

**Word.** Editar solo la parte pedida con control de cambios, responder comentarios, crear tablas y respetar los estilos del documento.

Claude para Office ofrece estas mismas capacidades en sus tres complementos, así que son una referencia razonable.

## Cambiar de modelo: qué puede fallar con cada proveedor

Se leyó la documentación de cada proveedor y se armó un simulador con sus reglas. Por él pasaron tres mensajes seguidos en Excel, una corrección en Word y un borrador en PowerPoint. **Falta confirmarlo con keys reales**, salvo en GLM.

| Modelo | Excel | Word y PowerPoint | Qué pasa |
|---|---|---|---|
| GLM-5.4 | Funciona | Funcionan; **esfuerzo corregido** | Sin indicación razona al máximo |
| DeepSeek V4.1 Flash (1214) | Fallaba desde el segundo mensaje; **corregido** | Funcionan; **esfuerzo corregido** | Exige recibir de vuelta su razonamiento |
| Kimi K3.2 Flash | Responde, sin seguir las indicaciones del proveedor | Funcionan, lentos | Razona al máximo y se pierde su razonamiento anterior; falla si se fija una temperatura |
| Qwen4 Max | Igual que Kimi | Funcionan, lentos | Razona en alto y se pierde su razonamiento anterior |
| MiniMax M4 | Igual que Kimi | Funcionan, lentos | Razona al máximo y se pierde su razonamiento anterior |
| Grok 4.7 | Funciona, lento | Funcionan, lentos | Razona en alto |
| Amazon Ergo | Funciona | Funcionan | No ve imágenes: la revisión visual necesita otro modelo |
| Mistral Large 4 | **Falla** | **Fallan** | Responde en partes y Yupana espera un solo texto |
| OpenAI GPT-6.3 | **Falla** | Word falla; PowerPoint, en parte | Rechaza `max_tokens`; pide `max_completion_tokens` |
| River-1 Base | No sirve | No sirve | Solo continúa textos: no conversa ni usa herramientas |

**Primera etapa: GLM directo y los demás por OpenRouter.** OpenRouter ignora los parámetros que un modelo no acepta y usa una sola key, así que quita las fallas de la causa 3 y debería quitar la 4. No resuelve las causas 1 y 2, que dependen de Yupana. En la rama `agente/deepseek` ya se envía el esfuerzo a GLM, OpenRouter y DeepSeek, y se devuelve el razonamiento a los dos últimos. Probado con seis modelos simulados por OpenRouter y, con key real, con GLM directo y DeepSeek V4.1 Flash (1214).

Mismo pedido de Excel, datos ficticios y Excel simulado. Dos a cuatro corridas por caso; costo a precio de lista y sin descuento por caché:

| Cómo trabaja | GLM-5.4 | DeepSeek 1214 | Costo GLM | Costo DeepSeek |
|---|---:|---:|---:|---:|
| Razonamiento alto | 92 s | 36 s | US$ 0,21 | US$ 0,06 |
| Razonamiento bajo | 54 s | 23 s | US$ 0,15 | US$ 0,04 |
| Bajo y menos vueltas (prototipo) | 39 s | 9 s | US$ 0,11 | US$ 0,01 |
| **Bajo y menos vueltas (implementado)** | **21 s** | **11 s** | sin calcular | sin calcular |

La última fila usa las herramientas definitivas e incluye la revisión final: 6 corridas con GLM (15 a 34 s) y 9 con DeepSeek (8 a 16 s), con 5 pasos de mediana en ambos.

Todas las corridas completaron el pedido. DeepSeek da más pasos que GLM (9 a 24 con razonamiento bajo), por eso gana más al quitar vueltas. En imágenes encontró los 24 defectos puestos; sin razonamiento tardó 1,3 s por imagen y dio una falsa alarma en seis imágenes correctas.

La tabla de arriba describe las conexiones directas.

### Pareto de causas

| Orden | Causa | Modelos afectados | Efecto |
|---:|---|---|---|
| 1 | No se indica cuánto razonar | Kimi, Qwen, MiniMax, Grok, Mistral, Ergo, OpenAI | Lento y caro |
| 2 | No se devuelve el razonamiento anterior | Kimi, Qwen, MiniMax (DeepSeek ya corregido) | Puede perder el hilo |
| 3 | Parámetros que el modelo no acepta | OpenAI, Kimi | Falla |
| 4 | Respuesta en partes | Mistral | Falla |
| 5 | Modelo que no ve imágenes | Ergo | Sin revisión visual |

Las causas 1 y 2 cubren a casi todos los modelos económicos. Para conexiones directas a otros proveedores, conviene resolver las cinco con **una ficha por proveedor en `yupana-core`**: cuánto razonar, si devuelve el razonamiento, qué parámetros acepta, cómo responde y si ve imágenes. Así, agregar un modelo es llenar una ficha y no tocar los tres programas.

Resumir conversaciones largas ahorra tokens, pero no reemplaza la causa 2: estos proveedores piden su razonamiento original mientras el turno con herramientas siga en la conversación.

## Orden de trabajo

| Etapa | Qué incluye | ¿Necesita Office abierto? |
|---|---|---|
| 0 | GLM y OpenRouter, y aviso del selector de velocidad (hecho en `agente/deepseek`, probado con DeepSeek real) | No |
| 1 | Revisión visual en PowerPoint y Excel; después Word | Solo para la prueba final |
| 2 | Excel con menos vueltas (hecho en `agente/deepseek`; probado en Excel real el 2027-01-02 con DeepSeek y un libro de ejemplo: el pedido de referencia tardó 10 s en una corrida; falta el banco con GLM) | Ya no |
| 3 | PowerPoint lee y edita lo existente | Sí, por partes |
| 4 | Word edita con control de cambios, comentarios y tablas | Sí, por partes |

## Cómo se prueba

Diez pedidos cotidianos, iguales antes y después, con glm-5.4 y DeepSeek, tres veces cada uno: cuatro en Excel, tres en PowerPoint y tres en Word. Incluyen corregir algo que ya existe, no solo crear.

| Qué se mide | Meta |
|---|---|
| Pedidos terminados sin ayuda | 9 de 10 |
| Pedido común en Excel | Mediana menor a 40 s |
| Primer avance visible | Menos de 5 s |
| Defectos de formato que quedan al final | Ninguno grave |
| Cambios no pedidos | Ninguno |
| Banco de criterio financiero | No baja frente a la versión actual |

Una persona mira el resultado final de cada pedido en Office. Que pasen las pruebas de código no basta para darlo por bueno. Para comparar criterio entre modelos se usa el piloto que preparó ChatGPT/Codex (9 tareas, evaluación a ciegas).

## Riesgos

- **Menos verificación del modelo** podría bajar el criterio. Por eso la etapa 2 no se une si el banco baja. Con DeepSeek no bajó: 68 de 69 casos antes, 67 de 69 después, y 16 de 24 en ambas versiones al repetir seis veces los cuatro casos con un dato ambiguo. Un caso de adquisición empeoró en proceso, no en cálculo: pasó de 6 de 6 a 2 de 6 porque el banco exige releer la hoja y ahora ya llega con el pedido. **Falta medirlo con GLM.** Después de la corrida completa se agregó una frase al prompt (no sumar formato que nadie pidió) y solo se repitieron los casos afectados.
- **Datos ambiguos.** DeepSeek no siempre pregunta si un valor es importe o tasa (acierta 2 de 3 veces). Ya pasaba antes de este cambio.
- **La visión puede equivocarse.** Solo toca formato, con dos rondas como máximo y posibilidad de deshacer.
- **Deshacer tiene límites.** En Excel de escritorio, renombrar, mover o borrar una hoja vacía el historial de Ctrl+Z. Conviene agrupar cada pedido en un solo Ctrl+Z y avisar antes de esas acciones.
- **Privacidad.** Las capturas pueden mostrar datos que la persona no pidió analizar. Se captura solo la sección actual.

## Fuentes

- [Rendimiento en Excel](https://learn.microsoft.com/office/dev/add-ins/excel/performance), [deshacer en Excel](https://learn.microsoft.com/office/dev/add-ins/excel/excel-add-ins-undo-capabilities), [buenas prácticas de complementos](https://learn.microsoft.com/office/dev/add-ins/concepts/add-in-development-best-practices)
- [Versiones de la API de PowerPoint](https://learn.microsoft.com/javascript/api/requirement-sets/powerpoint/powerpoint-api-requirement-sets), [tablas en PowerPoint](https://learn.microsoft.com/office/dev/add-ins/powerpoint/work-with-tables), [control de cambios en Word](https://learn.microsoft.com/office/dev/add-ins/word/manage-tracked-changes)
- [Skills de Copilot para Excel](https://learn.microsoft.com/office/dev/add-ins/excel/excel-skills)
- Proveedores: [Kimi](https://platform.kimi.ai/docs/guide/use-thinking-models), [GLM](https://docs.z.ai/guides/capabilities/thinking-mode), [Qwen](https://www.alibabacloud.com/help/en/model-studio/deep-thinking), [MiniMax](https://platform.minimax.io/docs/api-reference/text-openai-api), [Grok](https://docs.grok.com/developers/model-capabilities/text/reasoning), [Mistral](https://docs.mistral.ai/inference/conversations/reasoning), [OpenAI](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [OpenRouter](https://openrouter.ai/api/v1/models); Ergo, por fuentes de terceros ([MCP Playground](https://mcpplaygroundonline.com/blog/amazon-ergo-mcp-tool-calling))
- [Razonamiento en DeepSeek](https://api-docs.deepseek.com/guides/thinking_mode/), [modelos y precios](https://api-docs.deepseek.com/quick_start/pricing/), [cambios](https://api-docs.deepseek.com/updates/)
- [Claude para Excel](https://claude.com/docs/office-agents/excel), [PowerPoint](https://claude.com/docs/office-agents/powerpoint) y [Word](https://claude.com/docs/office-agents/word)
