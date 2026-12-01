import { clasesDictadas, profeDeSede, paginaDeProfes, paginaDeOcurrencias } from "@app/contratos";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { consultar } from "../../base/api.ts";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { FormularioDesplegable, FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { fechaLocal, ListaRemota, Resultados } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";

async function profes() {
  const pagina = (n: number) => consultar(`/alumnos/profes?pagina=${String(n)}`, paginaDeProfes);
  const primera = await pagina(1);
  const resto = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(primera.total / primera.porPagina) - 1) }, (_, i) =>
      pagina(i + 2),
    ),
  );
  return [primera, ...resto].flatMap((p) => p.elementos);
}

function FormularioProfe({ ruta, actual }: { ruta: string; actual: string | null }) {
  const permitido = usePermiso("personas.editar");
  const consulta = useQuery({ queryKey: ["profes-agenda"], queryFn: profes, enabled: permitido });
  if (!permitido) return <p>Necesitás permiso para editar alumnos para elegir un profe.</p>;
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <Aviso tono="error">{mensajeDe(consulta.error)}</Aviso>;
  return (
    <FormularioRemoto
      ruta={ruta}
      metodo="PUT"
      cuerpo={(datos) => profeDeSede.parse({ profeId: datos.get("profeId") || null })}
    >
      <label>
        Profe
        <select name="profeId" defaultValue={actual ?? ""}>
          <option value="">Sin profe</option>
          {actual && !consulta.data.some((p) => p.id === actual) && (
            <option value={actual}>Profe actual</option>
          )}
          {consulta.data.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </label>
    </FormularioRemoto>
  );
}

function ProfeFijo({ sede }: { sede: string }) {
  const ruta = `/agenda/sedes/${sede}/profe`;
  const consulta = useQuery({ queryKey: [ruta], queryFn: () => consultar(ruta, profeDeSede) });
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <Aviso tono="error">{mensajeDe(consulta.error)}</Aviso>;
  return <FormularioProfe key={consulta.data.profeId} ruta={ruta} actual={consulta.data.profeId} />;
}

function Reemplazos({ sede, zona }: { sede: string; zona: string }) {
  const [desde, cambiar] = useState(() => fechaLocal(zona));
  const ruta = `/agenda/ocurrencias?sede=${sede}&desde=${desde}`;
  return (
    <>
      <label>
        Semana desde
        <input
          type="date"
          value={desde}
          onChange={(e) => {
            cambiar(e.target.value);
          }}
        />
      </label>
      <p>Sin profe vuelve al profe de la clase.</p>
      {desde && (
        <ListaRemota
          key={ruta}
          ruta={ruta}
          esquema={paginaDeOcurrencias}
          mostrar={(datos, alIrA) => (
            <Resultados
              datos={datos}
              alIrA={alIrA}
              fila={(item) => (
                <li key={item.id}>
                  <p>
                    {item.nombre} · {item.fecha}
                    {item.cancelada ? " · Cancelada" : ""}
                  </p>
                  <FormularioProfe
                    ruta={`/agenda/ocurrencias/${item.id}/profe`}
                    actual={item.profeId}
                  />
                </li>
              )}
            />
          )}
        />
      )}
    </>
  );
}

function Dictadas({ sede, zona }: { sede: string; zona: string }) {
  const [desde, cambiarDesde] = useState(() => fechaLocal(zona));
  const [hasta, cambiarHasta] = useState(() => fechaLocal(zona));
  const [periodo, elegir] = useState<{ desde: string; hasta: string }>();
  const ruta =
    periodo && `/agenda/clases-dictadas?sede=${sede}&desde=${periodo.desde}&hasta=${periodo.hasta}`;
  const consulta = useQuery({
    queryKey: [ruta],
    queryFn: () => consultar(ruta ?? "", clasesDictadas),
    enabled: !!ruta,
  });
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          elegir({ desde, hasta });
        }}
      >
        <label>
          Desde
          <input
            type="date"
            required
            value={desde}
            onChange={(e) => {
              cambiarDesde(e.target.value);
            }}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            required
            value={hasta}
            onChange={(e) => {
              cambiarHasta(e.target.value);
            }}
          />
        </label>
        <button type="submit">Consultar</button>
      </form>
      {consulta.isFetching && <p role="status">Cargando…</p>}
      {consulta.isError && <Aviso tono="error">{mensajeDe(consulta.error)}</Aviso>}
      {consulta.data && <ResultadoDictadas datos={consulta.data} />}
    </>
  );
}

function ResultadoDictadas({ datos }: { datos: import("@app/contratos").ClasesDictadas }) {
  return (
    <>
      <ul>
        {datos.profes.map((p) => (
          <li key={p.profeId}>
            {p.nombre}: {p.clases}
          </li>
        ))}
      </ul>
      <p>Sin profe: {datos.sinProfe}</p>
    </>
  );
}

export function ProfesDeAgenda({ sede, zona }: { sede: string; zona: string }) {
  return (
    <>
      <FormularioDesplegable titulo="Profe fijo de la sede">
        <ProfeFijo sede={sede} />
      </FormularioDesplegable>
      <FormularioDesplegable titulo="Reemplazos por fecha">
        <Reemplazos sede={sede} zona={zona} />
      </FormularioDesplegable>
      <FormularioDesplegable titulo="Clases dictadas">
        <Dictadas sede={sede} zona={zona} />
      </FormularioDesplegable>
    </>
  );
}
