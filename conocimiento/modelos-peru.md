---
name: modelos-peru
description: Cómo modelar impuestos y planilla de una empresa en Perú: IGV, impuesto a la renta con pagos a cuenta y arrastre de pérdidas, participación de trabajadores, gratificaciones, CTS, EsSalud y estacionalidad, con su efecto en resultados, balance y caja.
---
# Modelos financieros para empresas en Perú

Tasas y reglas del régimen general, vigentes según la última revisión de esta guía. **Antes de usarlas en un entregable, confirma con el usuario o con SUNAT/MTPE que siguen vigentes** y en qué régimen está la empresa (general, MYPE tributario, REMYPE). Pon cada tasa en Supuestos con su fuente, nunca dentro de una fórmula.

## Regla de oro: devengado vs. caja
El estado de resultados registra el gasto cuando se devenga (cada mes). La caja lo registra cuando se paga. La diferencia es un pasivo en el balance (impuesto por pagar, gratificaciones por pagar, CTS por pagar). Un modelo mensual que paga todo en el mismo mes en que lo registra tiene la caja mal.

## IGV
- Tasa total 18 % (IGV + Impuesto de Promoción Municipal). Existen regímenes especiales (p. ej. tasas reducidas para algunos sectores MYPE): pregúntalo si aplica.
- Ventas y costos van **sin IGV** en el estado de resultados.
- Efecto en caja: cobras las ventas con IGV y pagas las compras con IGV. IGV por pagar del mes = IGV de ventas − IGV de compras (crédito fiscal); se paga el mes siguiente. Si el crédito es mayor, queda saldo a favor que se arrastra.
- Cuentas por cobrar y por pagar comerciales incluyen el IGV.
- Detracciones y percepciones pueden inmovilizar caja en ciertos sectores: menciónalo como simplificación si no lo modelas.

## Impuesto a la renta (tercera categoría)
- Régimen general: 29,5 % de la renta neta. Régimen MYPE tributario: tasa reducida sobre un primer tramo de renta (confirma tramos vigentes).
- **Pagos a cuenta mensuales** sobre los ingresos netos del mes (coeficiente o 1,5 % en el régimen general, según el caso). Van como salida de caja mensual y como crédito contra el impuesto anual.
- **Regularización anual**: impuesto del año − pagos a cuenta = saldo por pagar (o a favor), que se paga en marzo-abril del año siguiente. En el balance: impuesto a la renta por pagar.
- **Arrastre de pérdidas**: sistema A (compensa pérdidas hasta 4 años) o sistema B (sin límite de años, hasta el 50 % de la renta neta de cada año). Un modelo con pérdidas iniciales que paga impuesto cuando vuelve a ganar sin compensarlas está mal.
- Dividendos a personas naturales: retención del 5 %.

## Participación de trabajadores en las utilidades
- Obligatoria en empresas con más de 20 trabajadores. Porcentaje según actividad: 10 % (pesqueras, telecomunicaciones, industriales), 8 % (minería, comercio al por mayor y menor, restaurantes), 5 % (otras).
- Se calcula sobre la renta antes de impuestos y **es deducible**: base del impuesto a la renta = renta neta − participación.
- Se paga después del cierre (alrededor de abril-mayo): pasivo «participaciones por pagar» en el balance hasta entonces.

## Planilla (régimen laboral general)
| Concepto | Monto | Se paga en |
|---|---|---|
| Sueldo | 12 remuneraciones al año | cada mes |
| Gratificaciones | 1 remuneración cada una | julio y diciembre |
| Bonificación extraordinaria | 9 % de la gratificación (6,75 % con EPS) | con la gratificación |
| CTS | ≈ 1 remuneración + 1/6 de gratificación al año, en dos depósitos | mayo y noviembre |
| EsSalud (empleador) | 9 % de la remuneración | mes siguiente |
| Vacaciones | 30 días al año (ya incluidas en las 12 remuneraciones si se gozan) | — |
| Asignación familiar | 10 % de la remuneración mínima vital, si tiene hijos | cada mes |

- Régimen REMYPE: la pequeña empresa paga media gratificación y media CTS y 15 días de vacaciones; la microempresa no paga gratificaciones ni CTS. Pregunta el régimen.
- Las pensiones (ONP o AFP) se retienen al trabajador: no son costo del empleador.
- **Cómo modelarlo**: el gasto mensual incluye la provisión (1/6 de gratificación, 1/12 de CTS, bonificación y EsSalud). La caja paga el sueldo cada mes, las gratificaciones en julio y diciembre y la CTS en mayo y noviembre. La diferencia acumulada va a «beneficios sociales por pagar». Una carga social plana (p. ej. 35 % todos los meses en caja) oculta los picos de julio, noviembre y diciembre, que es cuando la caja suele quedar en negativo.

Si el usuario ya aporta los depósitos de CTS por fecha o los importes de gratificación y bonificación, referencia esos pagos en caja. Dos depósitos identificados se suman para obtener la salida anual. Una respuesta como «decide según el pedido» no confirma una tasa ni una base adicional. Si los datos son contradictorios, aclara su significado antes de escribir.

## Estacionalidad
- Un modelo mensual de consumo masivo sin estacionalidad no es creíble: pon un índice mensual (12 valores que promedian 1) en Supuestos y multiplica las ventas base.
- Ejemplos a validar con datos del usuario: bebidas y helados suben en verano (diciembre a marzo); el consumo en general sube con las gratificaciones (julio y diciembre); campaña escolar en marzo.

## Controles útiles
- Pagos a cuenta del año ≈ impuesto anual (si no, habrá un pago grande en la regularización).
- Beneficios por pagar vuelve a cerca de cero después de diciembre (gratificación) y de noviembre (CTS).
- IGV por pagar nunca negativo: si sale negativo es saldo a favor y debe ir al activo.
