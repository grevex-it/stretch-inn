// Menú lateral (0028): marca, centro y sede con los que se trabaja, secciones y salir (0017). Con
// un solo centro o una sola sede no hay nada que elegir: se muestra el nombre. En pantallas
// angostas queda una barra arriba y el resto se pliega detrás de «Menú».
import type { EstadoDeSesion } from "@app/contratos";
import logo from "@app/ui/assets/logo-crema.png";
import { useId } from "react";
import { useTransicion } from "../recarga-sesion.ts";
import { useElegirCentro, useElegirSede, useSalir } from "../sesion.ts";
import estilos from "./Barra.module.css";
import { Icono } from "./Iconos.tsx";
import { Navegacion } from "./Navegacion.tsx";
import { Selector } from "./Selector.tsx";

type CentroActivo = NonNullable<EstadoDeSesion["centroActivo"]>;

interface Props {
  centros: EstadoDeSesion["centros"];
  centro: CentroActivo;
  abierto: boolean;
  alAlternar: () => void;
  alElegir: () => void;
}

type Lugar = Pick<Props, "centros" | "centro">;

function SelectorDeSede({ centros, centro }: Lugar) {
  const elegir = useElegirSede();
  const bloqueado = useTransicion().fase !== "lista";
  const [unica] = centro.sedes;
  if (centro.sedes.length === 1 && unica !== undefined) {
    return <span className={estilos.nombre}>{unica.nombre}</span>;
  }
  const opciones = [
    { valor: "todas", texto: "Todas mis sedes" },
    ...centro.sedes.map((sede) => ({ valor: sede.id, texto: sede.nombre })),
  ];
  return (
    <Selector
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

function Salir({ centro }: Pick<Props, "centro">) {
  const salir = useSalir();
  const bloqueado = useTransicion().fase !== "lista";
  return (
    <div className={estilos.pie}>
      <span className={estilos.centro}>{centro.nombre}</span>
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

export function Barra({ centros, centro, abierto, alAlternar, alElegir }: Props) {
  const idPanel = useId();
  return (
    <header className={estilos.barra}>
      <div className={estilos.cabecera}>
        <img className={estilos.logo} src={logo} alt="Stretch Inn" />
        <button
          type="button"
          className={estilos.menu}
          aria-expanded={abierto}
          aria-controls={idPanel}
          onClick={alAlternar}
        >
          <Icono nombre={abierto ? "cerrar" : "menu"} />
          Menú
        </button>
      </div>
      <div id={idPanel} className={estilos.panel} data-abierto={abierto}>
        <div className={estilos.lugar}>
          <SelectorDeCentro centros={centros} centro={centro} />
          <SelectorDeSede centros={centros} centro={centro} />
        </div>
        <Navegacion alElegir={alElegir} />
        <Salir centro={centro} />
      </div>
    </header>
  );
}
