import estilos from "./Clases.module.css";
import { useState } from "react";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { clasesDictadas } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { usePermiso } from "../../base/sesion.ts";

export function ClasesPorProfe({
  sede,
  desde,
  hasta,
}: {
  sede: string;
  desde: string;
  hasta: string;
}) {
  const permitido = usePermiso("agenda.gestionar");
  const params = new URLSearchParams({ sede, desde, hasta });
  const consulta = useConsultaDelOrigen({
    queryKey: ["clases-dictadas", params.toString()],
    queryFn: (origen) => consultar(`/agenda/clases-dictadas?${params}`, clasesDictadas, origen),
    enabled: permitido && sede !== "todas",
  });
  if (!permitido) return null;
  if (sede === "todas")
    return (
      <section>
        <h2>Clases por profe</h2>
        <p>Elegí una sede para consultar sus clases dictadas.</p>
      </section>
    );
  if (consulta.isPending) return <p role="status">Cargando clases por profe…</p>;
  if (consulta.isError)
    return (
      <section>
        <h2>Clases por profe</h2>
        <p>No se pudieron consultar las clases de esta sede.</p>
      </section>
    );
  return <Detalle key={params.toString()} {...consulta.data} />;
}

function Detalle({ profes, sinProfe }: ReturnType<typeof clasesDictadas.parse>) {
  const [todos, mostrar] = useState(false);
  const maximo = Math.max(1, ...profes.map((p) => p.clases));
  const visibles = todos ? profes : profes.slice(0, 6);
  return (
    <section className={estilos.profes}>
      <h2>Clases por profe</h2>
      <p>Clases terminadas y no canceladas.</p>
      {profes.length === 0 && sinProfe === 0 && <p>No hay clases dictadas en este período.</p>}
      <ul>
        {visibles.map((profe) => (
          <li key={profe.profeId}>
            <span>{profe.nombre}</span>
            <span aria-hidden="true" className={estilos.pista}>
              <span style={{ width: String((100 * profe.clases) / maximo) + "%" }} />
            </span>
            <strong>{profe.clases}</strong>
          </li>
        ))}
      </ul>
      {profes.length > 6 && (
        <button
          type="button"
          aria-expanded={todos}
          onClick={() => {
            mostrar(!todos);
          }}
        >
          {todos ? "Ver menos profes" : `Ver los ${String(profes.length)} profes`}
        </button>
      )}
      <p>
        Sin profe asignado: <strong>{sinProfe}</strong>
      </p>
    </section>
  );
}
