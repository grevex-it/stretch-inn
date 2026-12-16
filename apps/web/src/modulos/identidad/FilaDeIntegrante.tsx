// Una persona del equipo, con sus acciones. Generar una clave nueva y bloquear piden confirmación:
// cortan su acceso en el momento.
import type { PaginaDeEquipo } from "@app/contratos";
import { useState } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { useBloquear, useNuevaClave, useReactivar } from "./consultas.ts";
import estilos from "./FilaDeIntegrante.module.css";

type Integrante = PaginaDeEquipo["elementos"][number];
type AlGenerarClave = (nombre: string, clave: string) => void;

interface Props {
  integrante: Integrante;
  nombresDeSedes: ReadonlyMap<string, string>;
  gestiona: boolean;
  alGenerarClave: AlGenerarClave;
  alVerPermisos: (integrante: Integrante) => void;
}

type Confirmable = "clave" | "bloqueo";

const CONFIRMACIONES = {
  clave: {
    pregunta: (nombre: string) =>
      `¿Generar una clave temporal para ${nombre}? Su contraseña actual deja de servir y se cierra su sesión.`,
    si: "Sí, generar",
  },
  bloqueo: {
    pregunta: (nombre: string) =>
      `¿Bloquear a ${nombre}? Sale del sistema en el momento y no puede volver a entrar a este centro.`,
    si: "Sí, bloquear",
  },
};

function roles(integrante: Integrante, nombresDeSedes: ReadonlyMap<string, string>): string {
  return integrante.asignaciones
    .map((a) => `${a.rol} en ${nombresDeSedes.get(a.sedeId) ?? "otra sede"}`)
    .join(", ");
}

function useAcciones(integrante: Integrante, alGenerarClave: AlGenerarClave) {
  const nuevaClave = useNuevaClave();
  const bloquear = useBloquear();
  const reactivar = useReactivar();
  return {
    ocupado: nuevaClave.isPending || bloquear.isPending || reactivar.isPending,
    error: mensajeDe(nuevaClave.error ?? bloquear.error ?? reactivar.error),
    hacer: (accion: Confirmable) => {
      if (accion === "bloqueo") bloquear.mutate(integrante.id);
      else
        nuevaClave.mutate(integrante.id, {
          onSuccess: ({ claveTemporal }) => {
            alGenerarClave(integrante.nombre, claveTemporal);
          },
        });
    },
    reactivar: () => {
      reactivar.mutate(integrante.id);
    },
  };
}

function Confirmacion(props: {
  accion: Confirmable;
  nombre: string;
  alResponder: (si: boolean) => void;
}) {
  const { pregunta, si } = CONFIRMACIONES[props.accion];
  return (
    <div className={estilos.confirmar}>
      <p className={estilos.pregunta}>{pregunta(props.nombre)}</p>
      <Boton
        alHacerClic={() => {
          props.alResponder(true);
        }}
      >
        {si}
      </Boton>
      <Boton
        variante="secundario"
        alHacerClic={() => {
          props.alResponder(false);
        }}
      >
        Cancelar
      </Boton>
    </div>
  );
}

function Acciones({ integrante, alGenerarClave }: Pick<Props, "integrante" | "alGenerarClave">) {
  const [confirmando, setConfirmando] = useState<Confirmable | null>(null);
  const acciones = useAcciones(integrante, alGenerarClave);
  if (confirmando !== null) {
    const alResponder = (si: boolean) => {
      setConfirmando(null);
      if (si) acciones.hacer(confirmando);
    };
    return (
      <Confirmacion accion={confirmando} nombre={integrante.nombre} alResponder={alResponder} />
    );
  }
  const boton = (texto: keyof typeof trazos, alHacerClic: () => void) => (
    <Accion texto={texto} ocupada={acciones.ocupado} hacer={alHacerClic} />
  );
  return (
    <div className={estilos.acciones}>
      {boton("Nueva clave temporal", () => {
        setConfirmando("clave");
      })}
      {integrante.activo
        ? boton("Bloquear", () => {
            setConfirmando("bloqueo");
          })
        : boton("Reactivar", acciones.reactivar)}
      {acciones.error !== undefined && <Aviso tono="error">{acciones.error}</Aviso>}
    </div>
  );
}

export function FilaDeIntegrante(props: Props) {
  const { integrante, nombresDeSedes, gestiona, alGenerarClave } = props;
  return (
    <tr className={estilos.fila}>
      <th scope="row" className={estilos.nombre}>
        {integrante.nombre}
      </th>
      <td className={estilos.dato} data-etiqueta="Email">
        {integrante.email}
      </td>
      <td className={estilos.dato} data-etiqueta="Roles">
        {roles(integrante, nombresDeSedes)}
      </td>
      <td className={estilos.estado}>
        <span className={integrante.activo ? estilos.activo : estilos.bloqueado}>
          {integrante.activo ? "Activo" : "Bloqueado"}
        </span>
      </td>
      <td className={estilos.celdaAcciones}>
        <div className={estilos.acciones}>
          <Accion
            texto="Permisos"
            hacer={() => {
              props.alVerPermisos(integrante);
            }}
          />
          {gestiona && !integrante.esQuienConsulta && (
            <Acciones integrante={integrante} alGenerarClave={alGenerarClave} />
          )}
        </div>
      </td>
    </tr>
  );
}

const trazos = {
  Permisos: "M12 2 3.5 5.5V11c0 5 3.5 8.5 8.5 11 5-2.5 8.5-6 8.5-11V5.5L12 2Z M8 12l3 3 5-6",
  "Nueva clave temporal": "M14 14a6.5 6.5 0 1 0-4-4L2 18v4h4v-3h3v-3h3z M17 7h.01",
  Bloquear: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  Reactivar: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0 M10 15l2 2 3-3",
};
function Accion({
  texto,
  hacer,
  ocupada,
}: {
  texto: keyof typeof trazos;
  hacer: () => void;
  ocupada?: boolean;
}) {
  return (
    <button
      className={estilos.icono}
      type="button"
      title={texto}
      disabled={ocupada}
      onClick={hacer}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={trazos[texto]} />
      </svg>
      <span>{texto}</span>
    </button>
  );
}
