# Módulo reportes

Nivel: liviano (`src/datos/`, `src/http/`).

## Alcance

Consolida por período los agregados públicos de caja, gastos, abonos, asistencia y personas.

## Fuera de alcance

No escribe datos de los módulos de negocio ni atribuye alumnos a una sede.

## Depende de

- `@app/abonos`, `@app/asistencia`, `@app/caja`, `@app/gastos`, `@app/personas`
- `@app/identidad`, `@app/nucleo`, `@app/plataforma`, `@app/contratos`

## API pública

- `rutasDeReportes(base)`: GET `/reportes` con `reportes.ver`.
- `PERMISOS_REPORTES`: catálogo del módulo.

## Eventos

- Emite: ninguno.
- Escucha: ninguno.

## Invariantes

El período es inclusivo y de hasta 62 días. El servidor filtra las sedes por el permiso de
reportes y el permiso de cada sección. Alumnos son del centro completo y se entregan solo con
`personas.ver` y `reportes.ver` en todas sus sedes, comprobadas por identidad. La ausencia de
permiso se representa con una sección vacía o `alumnos: null`, nunca como cero autorizado.

## Glosario

- **Saldo:** cobrado menos gastado, únicamente para iguales conjuntos de sedes.

## Configuración por centro

Ninguna por ahora.

## Pendientes

- Ocupación necesita un agregado de cupos y ocupación con definición temporal aprobada.
- Las fuentes de asistencia cuentan fechas ya armadas; los alumnos reactivados no conservan su baja anterior.
