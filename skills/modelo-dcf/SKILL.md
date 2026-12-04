---
name: modelo-dcf
description: Valorizar una empresa por flujo de caja descontado (FCFF, WACC, valor terminal, puente a valor patrimonial y sensibilidad).
---
# Modelo DCF

1. **Supuestos**: crecimiento de ventas por año, margen EBITDA, D&A % ventas, capex % ventas, capital de trabajo % ventas (o días), tasa de impuestos, WACC (o sus insumos: tasa libre de riesgo, beta, prima de mercado, costo de deuda, estructura D/(D+E)), crecimiento a perpetuidad g o múltiplo de salida, deuda neta, acciones en circulación.
2. **Proyección** (5–10 años en columnas): Ventas → EBITDA → D&A → EBIT → impuestos sobre EBIT (NOPAT) → +D&A − Capex − ΔCapital de trabajo = FCFF.
3. **Descuento**: factor = 1/(1+WACC)^t (usa convención de medio año si el usuario lo pide); VP de FCFF.
4. **Valor terminal**: Gordon = FCFF_n×(1+g)/(WACC−g), o múltiplo × EBITDA_n; descuéntalo al año n. Valida WACC > g.
5. **Puente**: Valor empresa = Σ VP FCFF + VP VT; Valor patrimonio = VE − deuda neta; valor por acción.
6. **Sensibilidad**: WACC vs g (o vs múltiplo) sobre valor por acción.
- Reporta qué % del valor viene del terminal (si > 75%, adviértelo).
- Mismas reglas de formato y de no hardcodear números.
