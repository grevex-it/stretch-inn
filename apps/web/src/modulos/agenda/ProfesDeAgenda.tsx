import { useConsultaDelOrigen } from "../../base/origen.ts";
import { clasesDictadas, profeDeSede, paginaDeProfes, paginaDeOcurrencias } from "@app/contratos";
import { useState } from "react";
import { consultar, type Origen } from "../../base/api.ts";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { FormularioDesplegable, FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { fechaLocal, ListaRemota, Resultados } from "../../base/controles/ListaRemota.tsx";

async function profes(sede: string, origen: Origen) {
  const pagina = (n: number) =>
    consultar(`/agenda/sedes/${sede}/profes?pagina=${String(n)}`, paginaDeProfes, origen);
  const primera = await pagina(1);
  const resto = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(primera.total / primera.porPagina) - 1) }, (_, i) =>
      pagina(i + 2),
    ),
  );
  return [primera, ...resto].flatMap((p) => p.elementos);
}

function FormularioProfe({
  ruta,
  actual,
  sede,
}: {
  ruta: string;
  actual: string | null;
  sede: string;
}) {
  const consulta = useConsultaDelOrigen({
    queryKey: ["profes-agenda", sede],
    queryFn: (origen) => profes(sede, origen),
  });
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
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta],
    queryFn: (origen) => consultar(ruta, profeDeSede, origen),
  });
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <Aviso tono="error">{mensajeDe(consulta.error)}</Aviso>;
  return (
    <FormularioProfe
      key={consulta.data.profeId}
      ruta={ruta}
      actual={consulta.data.profeId}
      sede={sede}
    />
  );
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
                    sede={sede}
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
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta],
    queryFn: (origen) => consultar(ruta ?? "", clasesDictadas, origen),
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
