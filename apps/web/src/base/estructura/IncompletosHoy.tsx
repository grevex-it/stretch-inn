import { useState } from "react";
import type { PaginaDeAlumnos } from "@app/contratos";
import { useIncompletos } from "./datos-de-hoy.ts";
import estilos from "./AlumnosDeHoy.module.css";

function queFalta(alumno: PaginaDeAlumnos["elementos"][number]): string {
  const falta = [
    alumno.telefono === null ? "celular" : null,
    alumno.fichaMedicaFirmada ? null : "ficha médica",
  ].filter((dato) => dato !== null);
  return falta.join(" y ");
}

const POR_VISTA = 3;
export function IncompletosHoy({ primera }: { primera: PaginaDeAlumnos }) {
  const [vista, cambiar] = useState(0);
  const { total } = primera;
  const desde = Math.min(vista, Math.floor((total - 1) / POR_VISTA)) * POR_VISTA;
  const hasta = Math.min(desde + POR_VISTA, total);
  const { alumnos, falla } = useTramo(primera, desde, hasta);
  return (
    <div className={estilos.incompletos}>
      {alumnos ? (
        <ul>
          {alumnos.map((a) => (
            <li key={a.id}>
              <span>
                {a.apellido}, {a.nombre}
              </span>
              <small>{queFalta(a)}</small>
            </li>
          ))}
        </ul>
      ) : falla ? (
        <button
          type="button"
          onClick={() => {
            void falla.refetch();
          }}
        >
          Reintentar
        </button>
      ) : (
        <p>Cargando…</p>
      )}
      <Controles {...{ total, desde, hasta, cambiar }} />{" "}
    </div>
  );
}

function useTramo(primera: PaginaDeAlumnos, desde: number, hasta: number) {
  const { porPagina } = primera;
  const pagina = Math.floor(desde / porPagina) + 1;
  const inicio = desde % porPagina;
  const cruza = hasta > pagina * porPagina;
  const actual = useIncompletos(pagina > 1, pagina);
  const siguiente = useIncompletos(cruza, pagina + 1);
  const datos = pagina === 1 ? primera : actual.data;
  const alumnos = combinar(datos, cruza ? siguiente.data : null, inicio);
  const falla =
    pagina > 1 && actual.isError ? actual : cruza && siguiente.isError ? siguiente : null;
  return { alumnos, falla };
}
function Controles({
  total,
  desde,
  hasta,
  cambiar,
}: {
  total: number;
  desde: number;
  hasta: number;
  cambiar: (n: number) => void;
}) {
  if (total <= POR_VISTA) return null;
  return (
    <div className={estilos.controles}>
      <span aria-live="polite">
        {desde + 1 === hasta ? String(hasta) : String(desde + 1) + "–" + String(hasta)} de {total}
      </span>
      <button
        type="button"
        aria-label="Alumnos anteriores"
        disabled={desde === 0}
        onClick={() => {
          cambiar(Math.floor(desde / POR_VISTA) - 1);
        }}
      >
        ‹
      </button>
      <button
        type="button"
        aria-label="Alumnos siguientes"
        disabled={hasta >= total}
        onClick={() => {
          cambiar(Math.floor(desde / POR_VISTA) + 1);
        }}
      >
        ›
      </button>
    </div>
  );
}

function combinar(
  datos: PaginaDeAlumnos | undefined,
  siguiente: PaginaDeAlumnos | null | undefined,
  inicio: number,
) {
  if (!datos || siguiente === undefined) return null;
  return [...datos.elementos, ...(siguiente?.elementos ?? [])].slice(inicio, inicio + POR_VISTA);
}
