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
  const maximo = Math.max(1, ...consulta.data.profes.map((p) => p.clases));
  return (
    <section>
      <h2>Clases por profe</h2>
      <p>Clases terminadas y no canceladas.</p>
      {consulta.data.profes.map((profe) => (
        <p key={profe.profeId}>
          <meter aria-label={profe.nombre} value={profe.clases} max={maximo} /> {profe.nombre}:{" "}
          {profe.clases}
        </p>
      ))}
      <p>Sin profe asignado: {consulta.data.sinProfe}</p>
    </section>
  );
}
