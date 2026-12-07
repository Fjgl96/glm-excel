# El verificador de números fijos contradice las guías del agente
- Fecha: 2026-12-07 · Autor: Claude (Opus 5.5) · Repos: glm-excel
- Estado: implementada en `agente/corregir-banco` (Claude), sin unir
- Prioridad: impacto 2 · esfuerzo 1

## Evidencia
- Hubo 7 fallas por «números fijos» en la corrida completa `2cbca11`: `control-independiente` 3, `tres-estados` 3 y `balance` 1. Todas por el 2 de `ROUND(x,2)`.
- [`conocimiento/tipos-de-datos-y-formatos.md`](../../conocimiento/tipos-de-datos-y-formatos.md) recomienda `ROUND(x,2)` y la tolerancia `ABS(x-y)<0.005` en los controles.
- [`skills/estandares-modelado/SKILL.md`](../../skills/estandares-modelado/SKILL.md) permite 0, 1, 12, 100, 365 y las tolerancias de control.
- Con el verificador nuevo, 6 de esas 7 corridas habrían pasado. La séptima (`tres-estados`, repetición 1) además pasó de 14 pasos.

## Problema
El banco rechazaba lo que las guías del propio agente le piden, así que castigaba un buen control.

## Cambio hecho
`literalesFijos(formula)` en `scripts/escenarios.mjs` devuelve los números escritos en la fórmula que no son referencias. Ignora:
- Los textos entre comillas y los nombres de hoja.
- El último argumento entero de `ROUND`, `ROUNDUP` y `ROUNDDOWN` (los decimales).
- La tolerancia después de `ABS(…)<` o `ABS(…)<=`.
- Las constantes 0, 1, 12, 100 y 365, y 0,01, 0,001, etc.

Todo lo demás sigue contando como número fijo. Por ejemplo, `=B1*1.18` o `B1-(B2+B3)<0.5` sin `ABS`.

## Cómo se verifica
En `tests/test-escenarios.mjs`:
- «números fijos: acepta lo que permiten las guías y marca los supuestos escritos en la fórmula».
- «un control con ROUND(x,2) no cuenta como número fijo al evaluar el caso».

## Riesgos
- Una tolerancia exagerada, como `ABS(x-y)<1000`, pasa. Las guías no fijan un tope y no hay evidencia de que el modelo lo haga.
- Una tasa escrita como 12 o 100 dentro de la fórmula también pasa. Esas constantes se permiten por meses y porcentajes.

## Revisión
