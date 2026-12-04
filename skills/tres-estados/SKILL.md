---
name: tres-estados
description: Construir un modelo integrado de tres estados financieros (resultados, balance y flujo de efectivo) que cuadre.
---
# Modelo de 3 estados integrados

1. **Supuestos** por año: crecimiento de ventas, costo de ventas %, gastos operativos %, D&A, capex, días de cobro (DSO), inventario (DIO), pago (DPO), tasa de interés de la deuda, amortizaciones, dividendos % utilidad, tasa de impuestos.
2. **Estado de resultados**: Ventas, Costo, Utilidad bruta, Gastos, EBITDA, D&A, EBIT, Intereses, EBT, Impuestos, Utilidad neta.
3. **Balance**: Caja (sale del flujo), CxC = Ventas×DSO/365, Inventario = Costo×DIO/365, Activo fijo = anterior + capex − D&A; CxP = Costo×DPO/365, Deuda = anterior − amortización + nueva deuda, Patrimonio = anterior + utilidad − dividendos.
4. **Flujo de efectivo**: Utilidad neta + D&A − ΔCxC − ΔInventario + ΔCxP = Flujo operativo; − Capex = inversión; ± deuda − dividendos = financiamiento; Caja final = caja inicial + flujo neto.
5. **Check**: Activo − (Pasivo + Patrimonio) = 0 en cada año; muéstralo en una fila con formato condicional (verde si 0).
- Si hay intereses sobre caja promedio se genera circularidad: evítala usando saldo inicial, salvo que el usuario pida iterativo.
