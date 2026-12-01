# 0025 — El pago a los profes no lo calcula el sistema

**Fecha:** 01/12/2026 · **Estado:** aceptada · Reemplaza a 0024 y al pago a los profes de 0022.

## Contexto

0022 dejó que a los profes se les paga por clase dictada, con «el monto por clase y los detalles
más adelante». 0024 propuso cómo: tarifas por clase en capas y con vigencia, una liquidación que
genera los gastos, y profes empleados o socios, con dos supuestos a confirmar con Stretch Inn.

Decisión de GREVEX del 01/12: cada centro tiene arreglos distintos con sus profes, y Stretch Inn
nunca pidió nada puntual sobre cómo calcular el pago.

## Decisión

- **El sistema no calcula ni genera el pago a los profes.** No hay tarifas, ni tipo de profe, ni
  liquidación, ni un módulo que cree los gastos de sueldo.
- **El pago se carga a mano** en `gastos`, como un gasto común: en la categoría que use el centro
  (por ejemplo `sueldos` u `otros`), con el detalle «pago de profes». La categoría no la decide el
  sistema.
- **Las clases dictadas por profe se quedan** en `agenda` (`clasesDictadas`, `dictadasPorDia` y el
  reporte de clases dictadas por período): son un dato para los reportes, por ejemplo cuántas
  clases dio cada profe por período y sede. No se usan para calcular pagos.

## Consecuencias

- 0024 queda reemplazada, y con ella sus dos supuestos: ya no hay que confirmarlos con Stretch Inn.
- No se crea el módulo `profesores` para tarifas y liquidaciones.
- `gastos` no cambia: el pago a los profes es un gasto más, con clave de idempotencia como todos.
- Siguen pendientes las pantallas de profes en `agenda`: los profes de cada sede, el profe fijo,
  los reemplazos y las clases dictadas.
- Si un centro pide después que el sistema calcule el pago, se escribe una decisión nueva.
