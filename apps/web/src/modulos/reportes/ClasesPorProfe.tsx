import { clasesDictadas } from "@app/contratos";
import { useQuery } from "@tanstack/react-query";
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
  const consulta = useQuery({
    queryKey: ["clases-dictadas", params.toString()],
    queryFn: () => consultar(`/agenda/clases-dictadas?${params}`, clasesDictadas),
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
  return (
    <section>
      <h2>Clases por profe</h2>
      <p>Clases terminadas y no canceladas.</p>
      {consulta.data.profes.map((profe) => (
        <p key={profe.profeId}>
          {profe.nombre}: {profe.clases}
        </p>
      ))}
      <p>Sin profe asignado: {consulta.data.sinProfe}</p>
    </section>
  );
}
