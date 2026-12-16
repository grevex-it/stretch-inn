// Un botón que abre su contenido en una hoja: desde abajo en el celular y como ventana en la
// compu, como en las apps conocidas. Reemplaza a los desplegables apilados. El contenido se monta
// al abrir (un formulario empieza limpio) y puede cerrar la hoja con la función que recibe.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icono } from "../estructura/Iconos.tsx";
import botones from "./Boton.module.css";
import estilos from "./Hoja.module.css";

interface Props {
  etiqueta: string;
  icono?: ReactNode;
  /** El título de la hoja, si no es la etiqueta del botón. */
  titulo?: string;
  /** La acción principal de la pantalla (crear): botón lleno y con «+». */
  principal?: boolean;
  children: ReactNode | ((cerrar: () => void) => ReactNode);
}

export function AccionEnHoja({
  etiqueta,
  titulo = etiqueta,
  principal = false,
  icono,
  children,
}: Props) {
  const nombre = icono ? etiqueta : undefined;
  const [abierta, setAbierta] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const seAbrio = useRef(false);
  // Al cerrar, el foco vuelve al botón que la abrió.
  useEffect(() => {
    if (abierta) seAbrio.current = true;
    else if (seAbrio.current) boton.current?.focus();
  }, [abierta]);
  function cerrar() {
    setAbierta(false);
  }
  return (
    <>
      <button
        ref={boton}
        type="button"
        className={`${botones.boton} ${botones[principal ? "principal" : "secundario"]} ${estilos.disparador}`}
        aria-label={nombre}
        title={nombre}
        aria-haspopup="dialog"
        aria-expanded={abierta}
        onClick={() => {
          setAbierta(true);
        }}
      >
        {principal && !icono && <Icono nombre="mas" />}
        {icono ?? etiqueta}
      </button>
      {abierta && (
        <Hoja titulo={titulo} alCerrar={cerrar}>
          {typeof children === "function" ? children(cerrar) : children}
        </Hoja>
      )}
    </>
  );
}

export function Hoja({
  titulo,
  alCerrar,
  children,
}: {
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  useEffect(() => {
    const dialogo = ref.current;
    // jsdom y navegadores viejos no tienen showModal: ahí queda abierta sin el fondo.
    if (dialogo === null) return;
    if (typeof dialogo.showModal === "function") {
      if (!dialogo.open) dialogo.showModal();
    } else dialogo.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      open={typeof HTMLDialogElement.prototype.showModal !== "function" || undefined}
      className={estilos.hoja}
      tabIndex={-1}
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        evento.preventDefault();
        alCerrar();
      }}
      onKeyDown={(evento) => {
        if (evento.key === "Escape") alCerrar();
      }}
      onClick={(evento) => {
        // Tocar el fondo (fuera de la hoja) la cierra.
        if (evento.target === evento.currentTarget) alCerrar();
      }}
    >
      <div className={estilos.encabezado}>
        <h2 id={idTitulo} className={estilos.titulo}>
          {titulo}
        </h2>
        <button type="button" className={estilos.cerrar} aria-label="Cerrar" onClick={alCerrar}>
          <Icono nombre="cerrar" />
        </button>
      </div>
      <div className={estilos.contenido}>{children}</div>
    </dialog>
  );
}
