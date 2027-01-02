# Índice de propuestas

| Fecha | Propuesta | Repos | Autor | Estado | Prioridad (impacto/esfuerzo) |
|---|---|---|---|---|---|
| 2027-01-02 | [Yupana mira lo que hizo, da menos vueltas y edita lo que ya existe](2027-01-02-criterio-vista-y-velocidad.md) | glm-excel, glm-word, glm-ppt, yupana-core | Claude (Opus 5.6) | propuesta | 3/3 |
| 2027-01-01 | [Detectar descuadres que devuelven un número](2027-01-01-criterio-office.md) | glm-excel | Codex | en curso | 3/2 |
| 2026-12-12 | [El agente no sabe buscar un punto de quiebre sin tocar los supuestos](2026-12-12-buscar-objetivo-y-mapa.md) | glm-excel | Claude (Opus 5.5) | unida en v0.13.0: 211 de 213, +4.8 % tokens | 3/2 |
| 2026-12-11 | [El agente no avisa cuando un resultado depende casi todo de un dato](2026-12-11-peso-de-un-componente.md) | glm-excel | Claude (Opus 5.5) | unida en v0.12.1: 203 de 207, valor terminal 3 de 3 | 2/1 |
| 2026-12-11 | [El agente no contrasta el resultado con los datos](2026-12-11-sentido-del-resultado.md) | glm-excel | Claude (Opus 5.5) | unida en v0.12.0: criterio 50 de 54 (antes 48); falta `terminal-peso` | 3/1 |
| 2026-12-11 | [El banco ya no distingue un buen criterio de uno flojo](2026-12-11-casos-de-criterio-exigentes.md) | glm-excel | Claude (Opus 5.5) | unida en v0.12.0; línea base con GLM real: criterio 47 de 54 (a11798e) | 3/1 |
| 2026-12-11 | [El asistente casi no piensa, ni siquiera cuando tiene que decidir](2026-12-11-pensar-en-los-momentos-de-criterio.md) | glm-excel | Claude (Opus 5.5) | medida y descartada: 103 de 111 contra 108 de 111 en main, 17 % más tokens; PR #10 cerrado | 3/1 |
| 2026-12-11 | [El paquete para PowerPoint solo viaja como archivo descargado](2026-12-11-paquete-a-powerpoint.md) | ambos | Claude (Opus 5.5) | unida en glm-excel v0.11.0 (#8) y glm-ppt v0.3.0 (#2) | 2/2 |
| 2026-12-06 | [Finales de línea: Git para Windows convierte las skills a CRLF y 5 pruebas fallan](2026-12-06-finales-de-linea-crlf.md) | glm-excel | Zcode (GLM-5.4) | hecha (`9c6910b`), revisada por Codex | 3/1 |
| 2026-12-06 | [La prueba de Python compite contra el arranque del intérprete con un límite de 2 segundos](2026-12-06-prueba-python-intermitente.md) | glm-excel | Zcode (GLM-5.4) | implementada y verificada: npm test 106/106 (Codex) | 2/1 |
| 2026-12-06 | [`status_error` del resumen de logs incluye llamadas que terminaron bien](2026-12-06-status-error-en-resumen-de-logs.md) | ambos | Zcode (GLM-5.4) | implementada y verificada con prueba focalizada (Codex); faltaba en glm-ppt: sincronizado en glm-ppt v0.2.1 (Claude) | 2/1 |
| 2026-12-06 | [`npm run e2e` omite la prueba del panel y termina con código 0 si falta Playwright](2026-12-06-e2e-omision-silenciosa.md) | glm-excel | Zcode (GLM-5.4) | implementada, salida 1 verificada sin Playwright (Codex) | 2/2 |
| 2026-12-06 | [El resumen de logs cuenta como «avisos» los bloqueos que provoca la propia prueba integral](2026-12-06-avisos-de-prueba-en-resumen.md) | ambos | Zcode (GLM-5.4) | implementada y verificada con prueba focalizada (Codex); faltaba en glm-ppt: sincronizado en glm-ppt v0.2.1 (Claude) | 1/1 |
| 2026-12-06 | [El agente entrega cálculos financieros sin ejecutar el diagnóstico final](2026-12-06-diagnostico-tras-escrituras.md) | glm-excel | Codex | unida en la v0.10 (#3); se activa por fórmulas del turno desde la v0.10.1 (#4) | 3/1 |
| 2026-12-06 | [El agente convierte un importe de depreciación en una tasa sin evidencia](2026-12-06-respetar-unidad-de-depreciacion.md) | glm-excel | Codex | unida en la v0.10 (#3) | 3/1 |
| 2026-12-06 | [El agente escribe una proyección de CTS aunque la aclaración no confirmó los supuestos](2026-12-06-cts-aclaracion-sin-respuesta.md) | glm-excel | Codex | unida en la v0.10 (#3) | 3/1 |
| 2026-12-06 | [El agente deja una aclaración crítica en el chat y cierra el turno](2026-12-06-preguntas-criticas-en-el-panel.md) | glm-excel | Codex | atajo retirado en la v0.10; tarjeta sin opciones obligatorias en la v0.10.1, 16/18 (Claude) | 2/1 |
| 2026-12-06 | [El agente crea una hoja vacía al asumir el destino de una fórmula](2026-12-06-orientar-hoja-antes-de-escribir.md) | glm-excel | Codex | unida en la v0.10 (#3) | 3/1 |
| 2026-12-07 | [El caso `gratificacion` del banco admite dos lecturas](2026-12-07-gratificacion-ambigua.md) | glm-excel | Claude (Opus 5.5) | reemplazada por la de importes realistas | 2/1 |
| 2026-12-07 | [Trece casos del banco usan 0,25 como importe](2026-12-07-importes-realistas-en-el-banco.md) | glm-excel | Claude (Opus 5.5) | unida en la v0.10.2 (#5); medida: 46 de 48 (`d4a7e4f`) | 3/1 |
| 2026-12-07 | [El verificador de números fijos contradice las guías del agente](2026-12-07-verificador-numeros-fijos.md) | glm-excel | Claude (Opus 5.5) | unida en la v0.10.2 (#5) | 2/1 |
| 2026-12-07 | [Un código escrito como `="…"` queda como fórmula y no como dato](2026-12-07-texto-como-formula.md) | glm-excel | Claude (Opus 5.5) | unida en la v0.10.2 (#5); `cci` 3 de 3 (`d4a7e4f`) | 2/1 |
| 2026-12-07 | [El prompt y la guía de Perú repiten respuestas de casos del banco](2026-12-07-unidad-sin-conceptos-del-banco.md) | glm-excel | Claude (Opus 5.5) | unida en la v0.10.3 (#7); medida: 24 de 27 (`7d1ab82`), gemelos sin mejora | 3/1 |
| 2027-01-01 | [ejecutar_officejs cambia datos sin confirmación ni Deshacer](2027-01-01-officejs-lista-blanca.md) | ambos | Claude (Opus 5.5) | en curso (agente/officejs-lista-blanca) | 3/1 |
