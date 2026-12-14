# Módulo gastos

Nivel: completo (`src/dominio/`, `src/aplicacion/`, `src/infraestructura/`, `src/http/`). Ver `docs/decisiones/0003-hexagonal-por-niveles.md`.

## Alcance

Los gastos de cada sede (0022): cargarlos sin cargar dos veces (clave de idempotencia, regla 7),
anularlos con un motivo y verlos por período, con lo gastado. Lo que sale de la sede, no lo que
entra. Y lo que la sede tiene que pagar (Para pagar, 0028): vencimientos con concepto, monto,
día y categoría; pagarlos carga el gasto.

## Fuera de alcance

- Lo que entra (cobros de cuotas): `caja`.
- Calcular el pago a los profes: no lo hace el sistema (0025). Se carga a mano como un gasto
  común, en la categoría que use el centro (por ejemplo `sueldos` u `otros`), con el detalle
  «pago de profes».
- Reportes y el consolidado de varias sedes: el módulo de reportes.

## Depende de

- `@app/nucleo`
- `@app/plataforma`
- `@app/contratos` (rutas HTTP)

## API pública

- `crearGastos(base, { ahora? })`: devuelve `Gastos`. Cada operación recibe el `ContextoCentro`
  de quien la pide y corre en su propia transacción:
  - `cargar(quien, { sedeId, fecha, monto, categoria, medio, descripcion, claveIdempotencia })`:
    devuelve `{ id, repetido }`. El mismo pedido con la misma clave devuelve el gasto que ya se
    cargó; la clave en otro gasto falla con `clave-usada`.
  - `anular(quien, { id, motivo })`: no lo borra.
  - `delPeriodo(quien, { sedeId, desde, hasta, pagina, porPagina })`: los de la sede entre dos
    días (inclusive), el más nuevo primero, y `gastado` (sin los anulados).
  - `cargarVencimiento(quien, { sedeId, concepto, monto, venceEl, categoria })` (`gastos.cargar`):
    lo que hay que pagar y cuándo vence. Devuelve `{ id }`.
  - `paraPagar(quien, { sedeId, pagina, porPagina })` (`gastos.ver`): los pendientes, el más
    próximo primero, `aPagar` (lo que suman) y, en cada uno, `anterior` (`{ monto, venceEl }` del
    último del mismo concepto en la sede, sin importar mayúsculas; null si es el primero). Una
    consulta para la página y otra para el total.
  - `pagarVencimiento(quien, { id, fecha, medio, claveIdempotencia })` (`gastos.cargar`): carga
    el gasto (categoría y concepto del vencimiento) y lo marca pagado en la misma transacción.
    Con la misma clave devuelve `{ gastoId, repetido: true }`; otro pago, `vencimiento-pagado`.
- `rutasDeGastos(gastos)`: `POST /gastos` (`gastos.cargar`; 201, o 200 si se repite),
  `POST /gastos/:id/anulacion` (`gastos.anular`) y `GET /gastos?sede&desde&hasta&pagina`
  (`gastos.ver`). Para pagar: `POST /gastos/vencimientos` (`gastos.cargar`, 201),
  `GET /gastos/vencimientos?sede&pagina` (`gastos.ver`) y `POST /gastos/vencimientos/:id/pago`
  (`gastos.cargar`; 201, o 200 si se repite la clave; 409 si ya estaba pagado).
- `gastadoEnPeriodo(tx, { sedes, desde, hasta })`: para los reportes, con la `Transaccion` de
  `enContexto` (RLS limita a las sedes visibles; el permiso lo controla quien llama). Lo gastado
  en cada sede pedida entre dos días (inclusive), en el orden pedido: `gastado` y `porCategoria`
  sin los anulados, `gastos` vigentes y `anulados`. Una sola consulta para todas las sedes; una
  sede sin gastos o que no se ve da ceros.
- `PERMISOS_GASTOS`: la sección «Gastos» del catálogo (`gastos.ver`, `gastos.cargar`,
  `gastos.anular`).
- `CATEGORIAS` y `MEDIOS_DE_GASTO`.

## Eventos

- Emite: _ninguno por ahora_.
- Escucha: _ninguno por ahora_.

## Invariantes

- **Montos en pesos enteros** (`Dinero`, `bigint`): mayores que cero y con un tope de
  $100.000.000 para frenar un cero de más.
- Cada gasto es de **una sede**: RLS aísla por centro y sedes visibles, y cada permiso se
  controla en la sede del gasto (0007). El encargado de una sede carga y ve solo los suyos.
- **Un gasto no se carga dos veces:** la clave de idempotencia es única por centro (índice único,
  la última barrera).
- La fecha es el día del gasto en la zona del centro (`date`), y no puede ser posterior a mañana.
- Anular no borra: marca `anulado_en` con el motivo y quién lo anuló (restricción en la base: sin
  motivo no hay anulación).
- Cada gasto guarda quién lo cargó (usuario o soporte) y cuándo.

## Glosario

- **Gasto:** plata que sale de la sede (alquiler, luz, insumos, sueldos…).
- **Lo gastado:** la suma de los gastos de un período, sin los anulados.
- **Vencimiento:** algo que la sede tiene que pagar (alquiler, agua…) y el día en que vence.
  Pagado, queda unido a su gasto. No se borra.

## Configuración por centro

_Ninguna por ahora._

## Pendientes

- **[SUPUESTO]** Las categorías (alquiler, servicios, sueldos, insumos, mantenimiento, impuestos y
  otros) y los medios (efectivo y transferencia). Si un centro pide otras, pasan a ser
  configuración (0011). Están repetidas en `@app/contratos`: un test controla que coincidan.
- **[SUPUESTO]** Permisos `gastos.ver`, `gastos.cargar` y `gastos.anular`.
