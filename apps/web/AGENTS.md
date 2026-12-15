# Panel web

El panel del centro: React + TypeScript + Vite + TanStack Router y Query (ver
`docs/decisiones/0004-stack.md`). Visual: `docs/decisiones/0028-identidad-visual-nueva.md` y
`paquetes/ui/AGENTS.md`.

## Estructura

- `src/base/`: sesión, cliente de la API, ruteo, estructura de pantalla y controles comunes. Es
  estructura (0006): no se cambia de paso desde una tarea de negocio.
  - `fuente.ts`: carga Inter (pesos 400, 500 y 600) con `@fontsource/inter`, alojada con el
    panel: sirve sin conexión y sin Google Fonts. `--si-fuente` la toma.
  - `api.ts`: el único lugar que hace `fetch`. `consultar(ruta, esquema)` valida la respuesta
    con el contrato; `enviar` para los cambios y `enviarYLeer` cuando hace falta la respuesta.
    El login y el GET de sesión son independientes del montaje. Los demás pedidos llevan su par
    de sesión y centro (`x-sesion` y `x-centro-origen`, con `sin-centro` en la selección inicial).
  - `origen.ts`: toma el origen de `Puerta` para la clave de la consulta y los datos de cada
    mutación al encolarla. Las respuestas de un montaje descartado no tocan el panel nuevo.
  - `consultas.ts` y `recarga-sesion.ts`: un 401 vuelve al login. Al elegir un centro o una sede,
    o al recibir un 412 por cambio de centro o sesión, se bloquea el panel hasta confirmar con
    GET /sesion.
    Si falla, «Reintentar» repite la lectura. Los resultados de guardados ya enviados esperan esa
    confirmación. Si se conserva el montaje, se muestran al volver al panel.
  - `sesion.ts`: `useSesion`, `usePermiso(permiso)` y las acciones de la sesión (entrar, salir,
    centro, sede, clave). El centro activo trae su `zonaHoraria`: toda fecha de la API viene en
    UTC y se muestra en esa zona, nunca en la del navegador.
  - `estructura/Barra.tsx`: el menú lateral (0028), como el diseño: la marca en texto, centro y
    sede (con el ícono de ubicación), secciones, y abajo quién entró (`usuario` de la sesión, con
    sus iniciales) y salir. En
    una pantalla ancha pero baja (hasta 820px de alto) se compacta para entrar sin desplazarse.
    Por debajo de 1024px (`pantalla.ts`, `useEsAngosta`) arriba queda solo la marca, y el resto
    se abre como una hoja desde abajo con «Más», sobre un fondo que la cierra al tocarlo.
  - `estructura/Pestanas.tsx`: pestañas abajo en pantalla angosta, como en las apps del
    teléfono: Hoy, Alumnos, Asistencia y Caja (cada una con su permiso) y «Más». Elegir una
    sección cierra la hoja.
  - `estructura/Navegacion.tsx`: las secciones del menú, en dos grupos (Gestión y Finanzas); un
    grupo sin secciones visibles no aparece. Cada una se muestra solo con su permiso.
    «Hoy» (`Inicio.tsx`, sin tarjetas de resumen: lo que contaban ya se ve en las clases y en
    Alumnos hoy) muestra las clases de la sede activa (`ClasesDeHoy.tsx`), cada una con su profe,
    su estado según la hora (`estado-de-clase.ts`: terminada, ahora, sigue o cancelada), su
    ocupación y un enlace directo a Asistencia si tiene permiso para verla. A la vista quedan la
    clase en curso (o la que sigue) y todas las que siguen (`partesDelDia`); un solo botón abajo,
    «Ver anteriores (N)» con las horas que ya pasaron, muestra también las anteriores
    (`ProximasDeHoy.tsx`), y si ya terminaron todas lo dice. En la compu cada clase va en una
    fila; en una notebook (ancha y de hasta 800px de alto) Hoy achica sus espacios y pone la fecha al lado del título, para verse entero sin bajar. Abajo, a todo
    el ancho, «Ocupación del día» (`OcupacionDelDia.tsx`; en la compu Hoy llena la pantalla y sus
    barras toman el alto que sobra, hasta 240px): una barra por clase no cancelada con
    «7/8» arriba y la hora abajo; la que está en curso, marcada, y las terminadas, apagadas. Al costado (`AlumnosDeHoy.tsx`, filas que se
    despliegan con `FilaDesplegable.tsx`, con tres a la vista y «Ver N más» para el resto): «Para hacer hoy» (`ParaHacerHoy.tsx`) con «Cobrar hoy», las cuotas
    sin pagar de quienes vienen a clase hoy (`abonos.ver`) y lo que hay que pagar (`gastos.ver`, con «el agua
    aumentó» y cómo viene cada vencimiento, de `modulos/gastos/index.ts`), y «Alumnos hoy» con
    quién falta (« · de viaje» si es por un viaje), quién recupera, «De viaje» (quién y cuándo
    vuelve) y, con `personas.ver`, «Cumpleaños» (quién cumple hoy) y «Faltan datos» (celular o ficha médica) (`datos-de-hoy.ts`). Si
    una de esas consultas falla, Hoy sigue sin ella.
  - `Puerta.tsx`: según la sesión muestra login, clave temporal, elegir centro o el panel. Si la
    sesión pasa a ser otra sin pasar por el login (entraron en otra pestaña), desmonta todo y
    muestra `acceso/SesionCambiada.tsx` (0017, «Sesión por pestaña»). Si cambia el centro, incluso
    con la misma sesión, descarta los borradores, los cambios en pausa y las consultas de ese
    montaje. Una recarga de fondo fallida, sin señal de cambio, conserva el panel y lo pendiente.
  - `rutas.tsx`: las rutas. Cada módulo suma las suyas como hijas de la raíz.
  - `controles/`: campo (obligatorio salvo `opcional`), botón, aviso, formulario y paginación;
    `ListaRemota` y `FormularioRemoto` para listas y formularios contra la API, y
    `BuscarAlumno` para elegir un alumno (un `Campo` de búsqueda y cada resultado como una fila
    que se toca entera). `AccionDeAlumno` busca un alumno y confirma una acción con él (inscribir,
    reservar una recuperación), en una hoja que queda abierta para seguir con otro: al confirmar bien vuelve a empezar, sin búsqueda ni alumno
    elegido, y avisa «Listo: <nombre>.»; si la API lo rechaza, queda como estaba, con el motivo.
    `ListaRemota` muestra `Esqueleto` mientras carga: filas grises con la forma de lo que viene
    y «Cargando…» solo para el lector de pantalla.
    `FormularioRemoto` acepta `alGuardar`, que corre después de guardar bien y de volver a
    consultar los datos.
    `AccionEnHoja` (`Hoja.tsx`) es un botón que abre su contenido en una hoja: desde abajo en el
    celular y como ventana desde 768px. Con `principal` es el botón lleno con «+» (crear). El
    contenido se monta al abrir y recibe `cerrar`; se cierra también con «Cerrar», Escape o
    tocando el fondo, y el foco vuelve al botón. Reemplaza de a poco a `FormularioDesplegable`,
    el desplegable que queda: título de 48px con el aspecto del botón secundario y el contenido en una tarjeta crema que
    ocupa el ancho disponible.
- `src/modulos/<modulo>/`: pantallas de cada módulo. Una carpeta por módulo, como en el backend.
  - `identidad/`: pantalla Equipo (lista, alta, clave temporal, bloqueo). El alta («+ Sumar
    persona») se completa en una hoja; en celular y tablet cada persona es una tarjeta. La clave temporal se
    muestra una sola vez y no se guarda en ninguna consulta. En la fila propia solo está
    «Permisos»: clave temporal y bloqueo no se aplican a uno mismo. Pantalla Roles (`/equipo/roles`,
    enlace desde Equipo con `roles.gestionar`): las plantillas se ven y se duplican; los roles
    propios se editan y se borran. El editor (`MatrizDePermisos.tsx`) tiene un atajo por sección
    (Sin acceso, Ver, Operar o Personalizado, `matriz.ts`) y una casilla por permiso. «Permisos»
    en cada fila abre los roles y el origen de cada permiso de esa persona en una sede
    (`PermisosDeIntegrante.tsx`), con los ajustes destacados; con `usuarios.gestionar`, se suman
    y quitan roles y se ajusta permiso por permiso. Los propios se ven en solo lectura, con un
    aviso: nadie se cambia a sí mismo. Las tablas de cada sección usan los mismos anchos de
    columna. Con una sede activa, si la persona tiene
    permisos en otras sedes, ofrece pasar a «Todas mis sedes».
  - `personas/`: pantalla Alumnos (lista con buscador, alta, edición, baja y reactivación). Con
    `personas.editar` la ficha se abre con «Editar»; con solo `personas.ver`, con «Ver» y en solo
    lectura, pero con todos los datos. La ficha se abre en un `<dialog>` modal. La lista sigue el diseño (0028): arriba el buscador con lupa, «Filtrar» (abre «Mostrar bajas») y el «+»; cada fila se toca entera para abrir la ficha y muestra la inicial del apellido al empezar cada letra, iniciales, celular (o «Falta»), DNI y profe.
    La ficha (`DatosDelAlumno.tsx`) sigue la planilla (0022):
    número de socio (vacío en el alta, lo pone la API), fecha de inicio, profe
    (`ElegirProfe.tsx`: los integrantes activos del equipo, todas las páginas, solo para editar)
    y contacto de emergencia (0019), la casilla «Ficha médica firmada» (el original queda en
    papel; en la ficha, «Falta firmarla» si no está); el email, opcional, al final. Al sumar un alumno su ficha
    queda abierta, para cargar enseguida los antecedentes de salud (`SaludDelAlumno.tsx`: se ven
    con `personas.ver-salud` y se guardan aparte, con su versión, con `personas.editar-salud`; si la API responde 409, muestra lo de ahora y, aparte, «Lo que habías escrito»).
    En las dos se ven las cuotas del alumno (`abonos.ver`) y, en cada cuota pagada, anular su
    pago (`caja.anular`), sin `caja.ver`: ni totales ni caja del día (0019). «Dar de baja» y
    «Reactivar» van al pie de la ficha (`BajaDelAlumno.tsx`) con `personas.dar-de-baja`, con o sin `personas.editar`.
  - `agenda/`: clases de cada sede, alta («+ Nueva clase», la acción principal) y edición en
    hojas, e inscriptos. Los ajustes de la sede (camas y profes) van en una fila de botones. Las camas de la sede
    (`CamasDeLaSede.tsx`, con `agenda.gestionar`): obligatorias desde el panel, son el cupo por
    defecto de una clase nueva. Si bajarlas deja afuera a fijos, lista todas las clases que lo
    impiden (`clases-de-la-sede.ts` recorre todas las páginas).
    En la compu, con una sede, el horario fijo va en grilla (`HorarioFijo.tsx`,
    `GrillaDeHorario.tsx`, `horario.ts`): un día por columna (el domingo solo si tiene clases) y una
    hora por fila, cada clase con «8/8 · llena» y su barra (verde con lugar, ámbar llena). Al lado
    del título, `ResumenDelHorario.tsx` hace de leyenda: «● 0 con lugar ● 45 llenas | 45 clases
    8 camas», cada cuenta con el color de la grilla. Tocar una clase abre al costado (debajo, sin ancho) su panel
    (`PanelDeClase.tsx`): horario, estado, editar, inscribir, los inscriptos fijos (la ✕ saca a uno
    tras confirmar) y «Dar de baja la clase». Con `agenda.gestionar`, un hueco «+» arma la clase
    nueva en ese día y hora. En celular y tablet sigue la lista.
  - `asistencia/`: planilla de una fecha, marcar, avisos y recuperaciones, y las reglas de
    recuperación de la sede (`ReglasDeLaSede.tsx`, con `asistencia.configurar`, 0020), en una hoja.
    Al lado, «Avisar un viaje» (`AvisarViaje.tsx`, con `asistencia.avisar`, 0022): se busca el
    alumno y se eligen Desde y Hasta; avisa cada clase de su horario fijo en la sede y dice cuántas.
    Avisar o anular la ausencia y anular una recuperación también: al confirmar, la hoja se cierra. Como el diseño
    (0028), arriba se elige el día (`ElegirDia.tsx`: flechas y calendario, el mismo de Hamacas) y
    cada clase de ese día es una pestaña (`ClasesDelDia.tsx`: hora, nombre y «7/8», o «Cancelada»);
    arranca en la clase en curso o en la que sigue, y las flechas del teclado pasan de pestaña. La
    planilla (`Planilla.tsx`) se abre en el panel de la pestaña, con el foco en la pestaña, o desde
    Hoy, con el foco en su título.
    Arriba de la lista, `ResumenDePlanilla.tsx` cuenta presentes, ausentes y sin marcar de la página,
    con lo marcado sin guardar, y lo muestra en una barra (0028). Cada alumno (`AlumnoDePlanilla.tsx`)
    lleva sus iniciales y presente y ausente a la vista, como dos botones; el elegido queda apretado. «Marcar todos presentes» completa los estados vacíos, por página si hay varias. Las ausencias
    se pueden marcar por alumno y un solo «Guardar planilla» manda lo que cambió. Lo sin guardar
    se señala, se puede quitar y vive por fecha (`lotes.ts`): no se pierde al ver otra clase u otro
    día ni si falla una recarga; la pestaña dice «1 marca sin guardar» (sí al salir de Asistencia, cambiar de sede o de centro, o si cambia la sesión). Hasta
    100 marcas por pedido.
    El guardado es optimista (0013): lo que viaja se muestra encima de la planilla sin tocar la
    caché (reabrir no lo pisa); si falla, se ven los estados anteriores con el motivo y lo elegido
    queda para reintentar. Con 403 o 404 no se muestra nada de lo cacheado. Las claves de la
    planilla son por visita a la pantalla: un guardado que responde tarde no escribe en otra.
  - `asistencia/Hamacas.tsx` (`/hamacas`, en el menú con `asistencia.ver`): la grilla horario ×
    hamacas del alcance, la que reemplaza la planilla. Las clases del día de la sede por hora, cada
    una con «2 de 4 · 2 libres» y sus hamacas numeradas hasta el cupo: quién viene, «Avisó ·
    libre», «Recupera» o «Libre» (el color acompaña al texto). La cancelada lo dice, sin
    hamacas. Flechas para pasar de día (`ElegirDia.tsx`, `GET /asistencia/grilla`).
  - `abonos/`: planes (con las clases del paquete), precio por sede y generar la cuota (0020).
    «+ Nuevo plan» es la acción principal; editar y generar la cuota se abren en hojas.
    `ciclo.ts` muestra la cuota con su inicio y sus clases («Desde el 30/11/2026 · 4 clases»).
    Ofrece `CuotasDelAlumno`: la lista paginada de cuotas de un alumno, con una acción por cuota
    pagada que decide quien la usa.
  - `reportes/`: tablero por mes de la sede elegida en el menú (0028; la página no tiene selector
    de sede): las pestañas, como botones con ícono en una bandeja (`iconos.tsx`), van en una fila
    con el mes y la descarga. El mes se elige con flechas (`SelectorDeMes.tsx`,
    `periodo.ts`: el actual hasta hoy, los anteriores enteros; no hay mes siguiente al actual). «Descargar reporte» (`Descargar.tsx`, `descarga.ts`) baja el mes elegido
    como CSV para Excel («;» y BOM), una fila por dato y sede, montos en pesos enteros. En
    pestañas (`PestanasDeReportes.tsx`), las del diseño: Resumen con una tarjeta por tema que abre su pestaña
    (`ResumenDeReportes.tsx` y `tarjetas.tsx`: Alumnos activos con los nuevos, Cuotas al día
    con los que deben en rojo y su barra (o Deudores, sin el dato de alumnos), Balance del mes
    resaltada con lo cobrado y gastado, y Recuperaciones) y debajo dos paneles, cada uno con una
    sede: Deudores (`PanelDeDeudores.tsx`, con `abonos.ver`: los seis que deben hace más tiempo y
    «Ver los N», que abre Cobranza) y Ocupación por horario (`PanelDeOcupacion.tsx`, con
    `agenda.ver`: la clase típica de cada horario con su barra en tres niveles, Lleno, Buena y Con
    lugares, y el promedio de la semana, que abre Ocupación). Al cambiar de mes se ve el anterior
    hasta que llega el nuevo, sin descarga. Cobranza (con una sede y `abonos.ver`, arriba «Deudores»,
    `Deudores.tsx`: las cuotas sin pagar, la más vieja primero, con los días desde que empezó cada
    una, en rojo desde 7 y en ámbar antes, y lo que suman; `impagas.ts` es la consulta que comparte
    con el Resumen), Alumnos, Balance, Recuperaciones (asistencia del período; cada una si el
    reporte la trae), Ocupación (si el reporte trae `ocupacion`, arriba «Ocupación y cupos» del período, en
    total y por sede, `OcupacionDelPeriodo` de `Resultados.tsx`; con una sede y `agenda.ver`,
    además `Ocupacion.tsx` y `ocupacion.ts`: la grilla
    horario × día con los fijos sobre el cupo, en cuatro tonos con el número a la vista, el
    promedio de la semana, los horarios siempre llenos y el de más lugares libres; las clases salen
    de `todasLasClases` de `modulos/agenda/index.ts`) y Clases por profe. Balance suma la serie de los últimos seis meses
    (`SerieDeBalance.tsx`, una consulta por mes con `serie.ts`): barras de ingresos y gastos con
    `--si-serie-1` y `--si-serie-2`, y la tabla con el resultado de cada mes. Cada sección solo con las sedes permitidas y alumnos solo del centro.
  - `caja/`: el día de caja de una sede (flechas para pasar de día; el total y lo cobrado por medio
    en tarjetas con su parte del total, `TotalesDeCaja.tsx`; y los movimientos en una tabla con quién
    pagó, `MovimientosDeCaja.tsx`), cobrar una cuota (efectivo o transferencia;
    «+ Cobrar cuota» es la acción principal, junto al título) y anular, las dos en hojas.
    Ofrece `AnularPago`.
  - `gastos/`: como el diseño (0028). A la izquierda, cargar un gasto siempre a la vista
    (`NuevoGasto.tsx`, con `gastos.cargar`): ¿Cuánto?, ¿En qué?, la categoría en botones, el
    medio (efectivo de entrada) y la fecha (hoy); queda vacío para cargar otro, con clave estable
    por contenido para reintentos. A la derecha, «Últimos gastos» de un período (mes actual por
    defecto; «Filtrar» abre Desde y Hasta): el total del período sin anulados y la lista paginada,
    agrupada por día con su total (`GastosPorDia.tsx`). Arriba, «Para pagar» (`ParaPagar.tsx`):
    los vencimientos pendientes de la sede con lo que suman, cada uno con su día y cómo viene
    contra el anterior del mismo concepto (`comparar.ts`: «igual que nov.», «↑ 8% vs nov.»). Con
    `gastos.cargar`, «Sumar vencimiento» y «Pagar» (elige el medio y carga el gasto de hoy, con
    una clave por pago), cada uno en una hoja. Cada gasto muestra el ícono de su
    categoría y de su medio (`iconos.tsx`); «Más acciones» ofrece anular con motivo
    (`gastos.anular`), conservando el historial. El menú y la consulta requieren `gastos.ver`; en
    «Todas mis sedes» pide elegir una sede. El consolidado queda para reportes.

## Reglas

- Los datos se piden siempre con `consultar`/`enviar` de `src/base/api.ts` y TanStack Query.
  Nunca `fetch` directo.
- Los tipos de la API salen de `@app/contratos`. No se redefinen.
- **Las pantallas de un módulo usan las de otro solo por su `index.ts`** (`src/modulos/<modulo>/
index.ts`), como en el backend (regla 4). Ahí se exporta solo lo pensado para otros módulos;
  el resto es interno. Un módulo no sabe quién lo usa: si hace falta algo de otro módulo (como
  anular un pago desde las cuotas), lo recibe por props. Todavía no lo controla `pnpm check`
  (`docs/pendientes.md`).
- Ocultar un botón según el permiso es solo para la experiencia de usuario: **la seguridad la
  aplica la API**. Nunca confíes en el front para eso.
- Confirmar un cambio elegido de centro o de sede remonta el panel antes de volver a pedir sus
  datos.
- Un borrador vive en el estado de React, debajo de `Puerta`: nunca en variables de módulo ni en
  el navegador (`localStorage` y parecidos). Así se descarta solo cuando la sesión cambia.
- Todo cambio se manda con `useMutation` y no se guarda nada desde un `useLayoutEffect` al
  montar: la sesión de la pantalla todavía no está fijada.
- Una mutación hace una sola escritura y sin `retry`. Su origen se fija al encolarla. Las
  escrituras que ya salieron conservan ese origen; el descarte quita las que estaban en pausa.
- Estilos con CSS Modules, un archivo por componente. Nada de CSS global salvo
  `src/base/estilos.css`. Solo variables `--si-…` de `@app/ui`, y solo pares de color que
  controla su test.
- Textos de la interfaz en español con voseo («Guardá», «Elegí la sede»). Los mensajes de error
  de la API ya vienen para el usuario: se muestran tal cual.

## Reglas de diseño (UI/UX)

El panel se tiene que sentir como las apps que el equipo ya usa todos los días (WhatsApp, Mercado
Pago, Instagram, Google Calendar): lo conocido no hay que aprenderlo (ley de Jakob). Antes de
inventar un patrón, buscá el de la app conocida equivalente.

- **Navegación:** en celular, pestañas abajo con lo más usado y «Más» para el resto; en la compu,
  menú lateral fijo. Volver, arriba a la izquierda.
- **Una acción principal por pantalla:** un solo botón lleno (oliva); el resto, secundarios. Crear
  va en un botón «+» y se completa en una hoja desde abajo (celular) o en una ventana (compu); no
  en desplegables apilados.
- **Buscar filtra mientras se escribe**, sin botón «Buscar».
- **Respuesta inmediata:** lo que se marca se ve marcado al instante (optimista) y solo si falla
  se avisa. Para lo reversible, aviso abajo con «Deshacer» en vez de pedir confirmación; lo
  destructivo y sin vuelta, lejos de lo frecuente y con confirmación.
- **Cinco estados diseñados en cada lista o pantalla:** cargando (esqueleto), vacío (qué hacer,
  con su botón), error (qué pasó y cómo seguir), parcial y lleno.
- **Escalas fijas:** espacios de 4 en 4 y la escala tipográfica de `@app/ui`; nada de valores
  sueltos. Más espacio entre grupos que dentro de un grupo.
- **Tocar con el dedo:** blancos de 44×44px como mínimo (48px los controles) y 8px entre ellos.
  Con mouse, en el menú lateral y en los botones de una fila de tabla, alcanzan 36px.
- **Lenguaje del centro y verbos concretos:** «Cobrar $35.000», «Debe», «Recupera el jueves»; no
  «Aceptar» ni «estado: pendiente». Montos y fechas siempre con el mismo formato.
- **Accesibilidad AA:** contraste de 4,5:1 en texto; el color nunca es la única señal; todo se
  usa con teclado, con el foco visible; cada campo con su etiqueta.
- **Responsive de verdad:** cambia la distribución, no solo el tamaño (una tabla pasa a tarjetas
  en el celular). Sin desborde horizontal de 390px a 2560px ni con zoom. Se verifica en 390×844,
  768×1024, 1280×720, 1366×768, 1440×900, 1920×1080 y 2560×1440.
- **Movimiento corto y con sentido** (150 a 300ms), y ninguno con `prefers-reduced-motion`.

## Desarrollo

    pnpm db:levantar     # en otra terminal
    pnpm db:migrar
    pnpm db:semilla      # centro de prueba con dos sedes y un admin
    pnpm dev             # API en :3000 y panel en http://localhost:5173

El panel le habla a la API por `/api`, en su mismo origen: Vite lo redirige a la API (variable
`API_URL`, por defecto `http://localhost:3000`). Así viaja la cookie de sesión y no hace falta
CORS. `ORIGEN_PANEL` de la API tiene que ser `http://localhost:5173`.

## Producción

`servidor/` sirve el panel compilado y pasa `/api` a la API (`servidor/panel.ts`, sin
dependencias): el mismo papel que el proxy de Vite en desarrollo, así el panel y la API comparten
el origen sin dominio propio (0017). En Railway el servicio del panel corre
`pnpm --filter @app/web build` y `pnpm --filter @app/web start`, con `API_URL` apuntando a la API
por la red privada. La API no tiene dominio público: solo se llega por el panel, y su
`ORIGEN_PANEL` es el dominio del panel. Los encabezados viajan tal cual, incluido
`X-Forwarded-For`: la API (`DETRAS_DE_PROXY=1`) confía solo en el salto del panel.

## Tests

Vitest con jsdom y Testing Library, con el panel montado entero (`test/render.tsx`) y un `fetch`
falso (`test/servidor-falso.ts`). Se prueba lo que ve y hace la persona: etiquetas, roles y
textos, no detalles internos.

## Pendientes

- Pasar a un dominio propio cuando se publique el sistema (`docs/pendientes.md`).
- Flujos críticos con Playwright (0004) cuando haya pantallas de negocio.

Agenda ofrece el profe fijo de la sede, reemplazos por fecha y clases dictadas por per?odo con `agenda.gestionar`; el cat?logo paginado de profes lo provee Agenda.
