# Índice de propuestas

| Fecha | Propuesta | Repos | Autor | Estado | Prioridad (impacto/esfuerzo) |
|---|---|---|---|---|---|
| 2026-12-06 | [Finales de línea: Git para Windows convierte las skills a CRLF y 5 pruebas fallan](2026-12-06-finales-de-linea-crlf.md) | glm-excel | Zcode (GLM-5.4) | hecha (`9c6910b`), revisada por Codex | 3/1 |
| 2026-12-06 | [La prueba de Python compite contra el arranque del intérprete con un límite de 2 segundos](2026-12-06-prueba-python-intermitente.md) | glm-excel | Zcode (GLM-5.4) | implementada y verificada: npm test 106/106 (Codex) | 2/1 |
| 2026-12-06 | [`status_error` del resumen de logs incluye llamadas que terminaron bien](2026-12-06-status-error-en-resumen-de-logs.md) | ambos | Zcode (GLM-5.4) | implementada y verificada con prueba focalizada (Codex); faltaba en glm-ppt: sincronizado en glm-ppt v0.2.1 (Claude) | 2/1 |
| 2026-12-06 | [`npm run e2e` omite la prueba del panel y termina con código 0 si falta Playwright](2026-12-06-e2e-omision-silenciosa.md) | glm-excel | Zcode (GLM-5.4) | implementada, salida 1 verificada sin Playwright (Codex) | 2/2 |
| 2026-12-06 | [El resumen de logs cuenta como «avisos» los bloqueos que provoca la propia prueba integral](2026-12-06-avisos-de-prueba-en-resumen.md) | ambos | Zcode (GLM-5.4) | implementada y verificada con prueba focalizada (Codex); faltaba en glm-ppt: sincronizado en glm-ppt v0.2.1 (Claude) | 1/1 |
| 2026-12-06 | [El agente entrega cálculos financieros sin ejecutar el diagnóstico final](2026-12-06-diagnostico-tras-escrituras.md) | glm-excel | Codex | implementada en `agente/referencias-ma` (Codex); se activa por fórmulas del turno en `agente/preguntas-con-tarjeta` (Claude) | 3/1 |
| 2026-12-06 | [El agente convierte un importe de depreciación en una tasa sin evidencia](2026-12-06-respetar-unidad-de-depreciacion.md) | glm-excel | Codex | implementada en `agente/referencias-ma` (Codex) | 3/1 |
| 2026-12-06 | [El agente escribe una proyección de CTS aunque la aclaración no confirmó los supuestos](2026-12-06-cts-aclaracion-sin-respuesta.md) | glm-excel | Codex | implementada en `agente/referencias-ma` (Codex) | 3/1 |
| 2026-12-06 | [El agente deja una aclaración crítica en el chat y cierra el turno](2026-12-06-preguntas-criticas-en-el-panel.md) | glm-excel | Codex | atajo retirado en la v0.10; tarjeta sin opciones obligatorias en la v0.10.1, 16/18 (Claude) | 2/1 |
| 2026-12-06 | [El agente crea una hoja vacía al asumir el destino de una fórmula](2026-12-06-orientar-hoja-antes-de-escribir.md) | glm-excel | Codex | implementada en `agente/referencias-ma` (Codex) | 3/1 |
| 2026-12-07 | [El caso `gratificacion` del banco admite dos lecturas](2026-12-07-gratificacion-ambigua.md) | glm-excel | Claude (Opus 5.5) | reemplazada por la de importes realistas | 2/1 |
| 2026-12-07 | [Trece casos del banco usan 0,25 como importe](2026-12-07-importes-realistas-en-el-banco.md) | glm-excel | Claude (Opus 5.5) | implementada en `agente/corregir-banco` (Claude), sin unir; medida: 46 de 48 (`d4a7e4f`) | 3/1 |
| 2026-12-07 | [El verificador de números fijos contradice las guías del agente](2026-12-07-verificador-numeros-fijos.md) | glm-excel | Claude (Opus 5.5) | implementada en `agente/corregir-banco` (Claude), sin unir | 2/1 |
| 2026-12-07 | [Un código escrito como `="…"` queda como fórmula y no como dato](2026-12-07-texto-como-formula.md) | glm-excel | Claude (Opus 5.5) | implementada en `agente/corregir-banco` (Claude), sin unir; `cci` 3 de 3 (`d4a7e4f`) | 2/1 |
| 2026-12-07 | [El prompt y la guía de Perú repiten respuestas de casos del banco](2026-12-07-unidad-sin-conceptos-del-banco.md) | glm-excel | Claude (Opus 5.5) | implementada en `agente/prompt-sin-banco` (Claude), sin unir; antes: `depreciacion-ambigua` 1 de 3 en `d4a7e4f` | 3/1 |
