# Módulo personas

Nivel: liviano (`src/datos/`, `src/http/`). Ver `docs/decisiones/0003-hexagonal-por-niveles.md`.

## Alcance

Los alumnos del centro: ficha (nombre, apellido, número de socio y, opcionales, celular,
documento, email, fecha de nacimiento, fecha de inicio, contacto de emergencia y notas), lista
con buscador, alta, edición, baja (con su fecha) y reactivación. La ficha sigue la planilla de
Stretch Inn (0022), con la ficha médica firmada (0028: el original queda en papel; el sistema
registra que está). Sus datos de salud (patologías), aparte de la ficha y con permisos propios
(0019).

## Fuera de alcance

- En qué clases está cada alumno y en qué sede: `agenda` (inscripciones).
- Abonos, cobros y asistencia: `abonos`, `caja` y `asistencia`.
- El acceso del alumno al portal (Fase 4).

## Depende de

- `@app/nucleo`
- `@app/plataforma`
- `@app/identidad` (el profe asignado es un usuario del equipo: `obtenerUsuarios` y
  `listarUsuariosActivos`, 0022)
- `@app/centros` (zona horaria, para los días de `alumnosEnPeriodo`)
- `@app/contratos` (rutas HTTP)

## API pública

Las funciones de datos reciben la `Transaccion` de `enContexto` y devuelven `Resultado` cuando
algo puede fallar por una regla.

- `listarAlumnos(tx, { pagina, porPagina, buscar?, conBajas?, incompletos?, cumplen? })`: por apellido y
  nombre. Con `incompletos`, solo los que no tienen celular o ficha médica firmada (para «Faltan
  datos» de Hoy; `GET /alumnos?incompletos=si`).
  Con `cumplen` («MM-DD»), solo los que cumplen años ese día, de cualquier año (para
  «Cumpleaños» de Hoy; `GET /alumnos?cumplen=12-14`).
- `obtenerAlumno(tx, id)` y `obtenerAlumnos(tx, ids)`: hasta 100 ids en una sola consulta, para
  que otro módulo muestre una página con sus alumnos (los inscriptos de una clase) sin N+1. Los
  ids que no son del centro no vuelven.
- `crearAlumno(tx, ficha)` y `editarAlumno(tx, { ...ficha, id, version })`. Sin
  `numeroDeSocio`, el alta toma el siguiente del centro y la edición conserva el que tenía; sin
  `fechaDeInicio`, la edición conserva la que tenía (así el formulario que todavía no los manda no
  los borra). Lo mismo con `profeId`, el profe asignado: un usuario activo del equipo del centro
  (`profe-invalido` si no). Lo mismo con el contacto de emergencia (`emergenciaNombre`, con el
  vínculo dentro del nombre, y `emergenciaTelefono`, con al menos 6 números si se carga; 0019).
  Lo mismo con `fichaMedicaFirmada` (sí o no; sin cargar, no). Cada alumno trae además `bajaEn` y
  `pendienteDeCompletar` (sin celular).
- `GET /alumnos` y `GET /alumnos/:id` traen también `profeNombre`, el nombre del profe asignado
  (un solo `obtenerUsuarios` por página). `GET /alumnos/profes?pagina` (`personas.editar`): los
  integrantes activos del equipo para elegir el profe (`listarUsuariosActivos` de identidad), sin
  pedir `usuarios.ver`.
- `fijarActivo(tx, { id, activo }, alDarDeBaja?)`: baja y reactivación. Al dar de baja corre
  `alDarDeBaja(tx, { alumnoId, ahora })` en la misma transacción: si falla, la baja no queda.
- `rutasDeAlumnos(base, { alDarDeBaja? })`: la API le pasa `liberarLugares` de `agenda`, así la
  baja libera el horario fijo del alumno (0019). Rutas: `GET /alumnos?pagina&buscar&bajas=si` y
  `GET /alumnos/:id` (`personas.ver`); `POST /alumnos` y `PUT /alumnos/:id` (`personas.editar`);
  `PUT`/`DELETE /alumnos/:id/baja` (`personas.dar-de-baja`).
- `obtenerSalud(tx, alumnoId)` y `fijarSalud(tx, { alumnoId, patologias, version })`: los datos
  de salud (hasta 4000 caracteres), con su versión (0 si nunca se cargaron).
- `GET /alumnos/:id/salud` (`personas.ver-salud`) y `PUT /alumnos/:id/salud`
  (`personas.editar-salud`), en `rutasDeAlumnos`.
- `alumnosEnPeriodo(tx, { desde, hasta })`: para los reportes (el permiso lo controla quien
  llama). Altas, bajas y activos al cierre del centro entre dos días (AAAA-MM-DD, inclusive, zona
  del centro), en una sola consulta. El alta es la fecha de inicio o, sin ella, el día en que se
  cargó; la baja, el día de `baja_en`.
- `PERMISOS_PERSONAS`: la sección «Alumnos» del catálogo (0007): `personas.ver`,
  `personas.editar`, `personas.dar-de-baja`, `personas.ver-salud` y `personas.editar-salud`.

## Eventos

- Emite: _ninguno por ahora_.
- Escucha: _ninguno por ahora_.

## Invariantes

- El alumno es del **centro**, no de una sede (0011): RLS aísla solo por centro y cualquier
  usuario con `personas.ver` en alguna sede ve a todos los alumnos del centro.
- La baja no borra: oculta al alumno de la lista habitual y conserva su historia. Libera su
  horario fijo en `agenda` (la reactivación no lo devuelve: hay que volver a inscribirlo).
- Dar de baja y reactivar tienen su permiso propio (`personas.dar-de-baja`), aparte de editar la
  ficha: cada centro decide quién puede.
- Si se carga el documento, no se repite dentro del centro (índice único parcial). Se guarda sin
  puntos ni espacios.
- **El número de socio no se repite dentro del centro** (índice único). Las altas sin número van
  de a una (bloqueo por centro) y toman el último más uno.
- **Sin celular, el alumno queda pendiente de completar** (0022): se carga igual (la planilla
  tiene alumnos sin celular) y no recibe mensajes automáticos hasta que lo tenga. Si se carga,
  tiene al menos 6 números.
- La baja guarda `baja_en`; la reactivación lo borra. La fecha de inicio no puede ser futura.
- Toda edición compara la `version` que vio quien edita (0013).
- La columna `busqueda` (nombre, apellido, documento, dígitos del teléfono y número de socio, en
  minúsculas y sin acentos) la arma la app en cada alta y edición: nunca se escribe a mano.
- Nunca se escriben en un log datos de contacto completos de un alumno (0015).
- **Los datos de salud van aparte de la ficha** (`salud_de_alumnos`, una fila por alumno, RLS por
  centro): ver la ficha no alcanza para verlos (0019: los ven los profes, la contadora no). Son
  datos sensibles (Ley 25.326): nunca van a un log. El consentimiento es la ficha médica firmada
  en papel.

## Glosario

- **Alumno:** persona que toma clases en el centro.
- **Baja:** el alumno dejó de venir; se conserva su ficha.

## Configuración por centro

_Ninguna por ahora._ `recuperarEnOtraSede` (0011) llega con `asistencia`.

## Pendientes

- Importar la planilla de los 277 alumnos (0022).
- **[SUPUESTO]** En `alumnosEnPeriodo`, el alta de un alumno sin fecha de inicio es el día en que
  se cargó: los importados sin fecha cuentan como altas del día de la importación. La reactivación
  borra `baja_en`, así que el reporte no ve las bajas de quien volvió. Los totales son del centro:
  repartirlos por sede necesita el horario fijo de `agenda`.

- Exportar o borrar los datos de un alumno que lo pida (Ley 25.326, derecho de supresión).
- Si un centro llega a decenas de miles de alumnos, el buscador (`like` sobre `busqueda`) va a
  necesitar un índice de trigramas.
