# 0028 — Identidad visual nueva

**Fecha:** 11/12/2026 · **Estado:** aceptada · Reemplaza a 0018.

## Contexto

GREVEX diseñó un frente nuevo para el panel (canvas «Ficha del alumno», 12 pantallas: Hoy,
ficha del alumno, Alumnos, Asistencia, Caja, Gastos y Reportes). Trae otra paleta, otra
tipografía y otra navegación. Ramiro decidió adoptar la identidad del diseño en lugar de adaptar
el diseño a la de 0018.

## Decisión

- **Paleta:** verdes del diseño en lugar del oliva, y fondo gris verdoso claro en lugar del
  crema. Se conservan los nombres de los tokens (`--si-oliva-…`, `--si-crema-…`) para no tocar
  cada pantalla: cambian sus valores. Menú lateral `#2F4A2E`, acción principal `#2F5A2B`, fondo
  `#F4F3EC`, tarjetas blancas, texto `#1C261B`.
- **Tipografía:** Inter (pesos 400, 500 y 600), alojada con el panel con `@fontsource/inter`,
  como antes Jost: sirve sin conexión y sin Google Fonts. `--si-peso-liviano` pasa a 400: Inter
  en 300 se lee mal en texto chico.
- **Navegación:** menú lateral con el nombre de la marca, el centro y la sede, las secciones en
  dos grupos (Gestión y Finanzas; el diseño decía «Centro», pero choca con el selector de
  centro) y la salida abajo. En pantallas angostas se pliega detrás de un
  botón «Menú».
- **Radios:** 8, 12 y 16px.
- **Lo que no se toma del diseño tal cual**, por el piso de accesibilidad de 0018 (que sigue):
  - los enlaces del menú miden 44px de alto, no 36px;
  - el borde de los campos es `#7A8277` (3.97:1), no `#CDD2C4` (1.54:1);
  - el gris `#6B7368` del diseño no se usa sobre el fondo (4.41:1): va `--si-texto-suave`;
  - el naranja de los gráficos `#E08A3C` (2.67:1) se cambia por uno que llegue a 3:1 cuando
    se hagan los reportes.
- Siguen de 0018: tokens solo en `paquetes/ui`, AA como piso controlado por test, controles de
  48px (mínimo 44px), íconos de trazo y sin emojis.

## Consecuencias

- Todo el panel toma la paleta y la fuente nuevas con el cambio de tokens; la estructura de
  cada pantalla se rediseña en PRs aparte, una pantalla o un módulo por vez.
- Los nombres `oliva` y `crema` ya no describen el color. Renombrarlos es un cambio mecánico
  que queda en `docs/pendientes.md`.
- El diseño muestra datos que la API todavía no tiene (sección «Hamacas», constancia de ficha
  médica, totales del día en Hoy, series mensuales de los reportes). No se inventan en el front:
  cada uno se propone en su módulo.
