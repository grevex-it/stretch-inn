// Menú lateral (0028): marca, centro y sede con los que se trabaja, secciones, quién entró y salir
// (0017). Con un solo centro o una sola sede no hay nada que elegir: se muestra el nombre. En pantallas
// angostas queda arriba solo la marca, y el resto se abre como una hoja desde «Más» (Pestanas).
import type { EstadoDeSesion } from "@app/contratos";
import { useTransicion } from "../recarga-sesion.ts";
import { useElegirCentro, useElegirSede, useSalir } from "../sesion.ts";
import estilos from "./Barra.module.css";
import { Navegacion } from "./Navegacion.tsx";
import { Selector } from "./Selector.tsx";

type CentroActivo = NonNullable<EstadoDeSesion["centroActivo"]>;

interface Props {
  centros: EstadoDeSesion["centros"];
  centro: CentroActivo;
  /** En pantalla angosta el panel se ve solo abierto; en ancha, siempre. */
  angosta: boolean;
  abierto: boolean;
  idPanel: string;
  alElegir: () => void;
}

type Lugar = Pick<Props, "centros" | "centro">;

function SelectorDeSede({ centros, centro }: Lugar) {
  const elegir = useElegirSede();
  const bloqueado = useTransicion().fase !== "lista";
  const [unica] = centro.sedes;
  if (centro.sedes.length === 1 && unica !== undefined) {
    return (
      <span className={estilos.sede}>
        <IconoSede />
        {unica.nombre}
      </span>
    );
  }
  const opciones = [
    { valor: "todas", texto: "Todas mis sedes" },
    ...centro.sedes.map((sede) => ({ valor: sede.id, texto: sede.nombre })),
  ];
  return (
    <Selector
      icono={<IconoSede />}
      etiqueta="Sede"
      ocultarEtiqueta={centros.length <= 1}
      valor={centro.sedeActiva}
      opciones={opciones}
      deshabilitado={bloqueado || elegir.isPending}
      alCambiar={(sede) => {
        elegir.mutate(sede);
      }}
    />
  );
}

function SelectorDeCentro({ centros, centro }: Lugar) {
  const elegir = useElegirCentro();
  const bloqueado = useTransicion().fase !== "lista";
  if (centros.length <= 1) return null;
  return (
    <Selector
      etiqueta="Centro"
      valor={centro.id}
      opciones={centros.map((c) => ({ valor: c.id, texto: c.nombre }))}
      deshabilitado={bloqueado || elegir.isPending}
      alCambiar={(centroId) => {
        elegir.mutate(centroId);
      }}
    />
  );
}

function IconoSede() {
  return (
    <svg
      className={estilos.icono}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

/** «Ana Pérez» → «AP»: las iniciales del avatar del pie. */
function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/);
  const primera = palabras[0]?.[0] ?? "";
  const ultima = palabras.length > 1 ? (palabras.at(-1)?.[0] ?? "") : "";
  return (primera + ultima).toUpperCase();
}

function Salir({ centro }: Pick<Props, "centro">) {
  const salir = useSalir();
  const bloqueado = useTransicion().fase !== "lista";
  return (
    <div className={estilos.pie}>
      <span className={estilos.avatar} aria-hidden="true">
        {iniciales(centro.usuario)}
      </span>
      <span className={estilos.usuario}>{centro.usuario}</span>
      <button
        type="button"
        className={estilos.salir}
        aria-label="Salir"
        title="Salir"
        disabled={bloqueado || salir.isPending}
        onClick={() => {
          salir.mutate();
        }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M13 7V4H4v16h9v-3" />
          <path className={estilos.flecha} d="m12 8 4 4-4 4m4-4H7" />
        </svg>
      </button>
    </div>
  );
}

export function Barra({ centros, centro, angosta, abierto, idPanel, alElegir }: Props) {
  return (
    <header className={estilos.barra}>
      <div className={estilos.cabecera}>
        <p className={estilos.marca}>
          <span className={estilos.nombreMarca}>Stretch Inn</span>
          <span className={estilos.lema}>bienestar postural</span>
        </p>
      </div>
      {(!angosta || abierto) && (
        <div id={idPanel} className={estilos.panel}>
          <div className={estilos.lugar}>
            <SelectorDeCentro centros={centros} centro={centro} />
            <SelectorDeSede centros={centros} centro={centro} />
          </div>
          <Navegacion alElegir={alElegir} />
          <Salir centro={centro} />
        </div>
      )}
    </header>
  );
}
