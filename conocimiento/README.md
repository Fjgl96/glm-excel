# Base de conocimiento de Excel

Cada archivo `<tema>.md` con encabezado (frontmatter) es una guía que el modelo puede consultar con la herramienta `leer_guia`. Este README no tiene encabezado, así que no se lista.

```markdown
---
name: nombre-de-la-guia
description: Una frase con los temas que cubre; el modelo decide por ella si la lee.
---
# Título
...
```

## Reglas para contribuir
- **Solo hechos verificables.** Cada dato técnico (unidades, límites, nombres de propiedades de Office.js) debe poder comprobarse en la documentación de Microsoft o en un Excel real. Si algo depende de la versión o la plataforma, dilo.
- **Concreto y accionable**: tablas, ejemplos de código y la regla de decisión ("haz X salvo que Y"), no teoría.
- **Corto**: cada guía entra en el contexto del modelo. Apunta a menos de ~1.500 palabras.
- **La descripción importa**: es lo único que el modelo ve antes de decidir si lee la guía.
- Si una regla es crítica y fácil de olvidar, además de documentarla, añádela al bloque CONOCIMIENTO ESENCIAL del prompt (`src/agent.js`) o, mejor aún, hazla cumplir en la herramienta con una prueba en `tests/test.mjs`.
