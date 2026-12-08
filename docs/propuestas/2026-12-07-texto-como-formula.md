# Un código escrito como `="…"` queda como fórmula y no como dato
- Fecha: 2026-12-07 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: implementada en `agente/corregir-banco` (Claude), sin unir
- Prioridad: impacto 2 · esfuerzo 1

## Evidencia
En la corrida completa `2cbca11`, `cci` falló una vez. El modelo escribió `="00123456789012345678"` y después le puso formato `@`. La celda siguió con la fórmula:

`A1 esperado "00123456789012345678" observado "=\"00123456789012345678\""`

## Problema
La celda muestra el texto, pero guarda una fórmula de valor fijo donde iba un dato. Quien la edite ve `="…"`, la revisión del libro la cuenta como fórmula y ponerle formato `@` después no la convierte. El usuario pidió registrar el dato, no una fórmula que lo devuelva.

## Cambio hecho
- `src/agent.js`:
  - `textoLiteral(v)` reconoce una fórmula que solo es un texto entre comillas. Deja fuera el texto en blanco y el que empieza con apóstrofo.
  - `revisarEscritura` la devuelve en `literales`. Si Excel convertiría ese texto, también la agrega a `texto` (formato `@`). `excelLoConvierte` cubre número, porcentaje, moneda, fecha, hora, valor lógico o un inicio con `=`, `+`, `-` o `@`.
- `escribir_rango`:
  - Escribe el texto mismo. Pone el formato `@` antes de escribir cuando hace falta.
  - Devuelve `texto_literal` y un aviso para el modelo.
- `escribeFormulas` ya no cuenta esas celdas como fórmulas, así que no activan el diagnóstico final.
- `conocimiento/tipos-de-datos-y-formatos.md` lo explica.

## Cómo se verifica
- `tests/test-conocimiento.mjs`: «revisarEscritura: un ="texto" fijo…» y «escribir_rango: un ="…" queda como texto literal…».
- `tests/test-criterio.mjs`: «un texto fijo escrito como ="…" no cuenta como fórmula para el diagnóstico final».
- `tests/test-escenarios.mjs`: «cci: un código escrito como ="…" queda como texto literal y el caso pasa». Sin el cambio, falla con el mismo error de la medición.

## Riesgos
- Quien escribe `="…"` a propósito para que Excel no convierta el texto obtiene lo mismo con el texto y formato `@`.
- `=""` y `=" "` siguen como fórmula, para la celda que se ve en blanco.
- El formato `@` forzado no entra en el deshacer. Ya pasaba con los códigos con ceros a la izquierda.

## Revisión

Claude (Opus 5.5), 2026-12-07: `cci` salió 3 de 3 en la medición de `d4a7e4f` (GLM-5.4, [informe](../pruebas/2026-12-07-escenarios.md)).
