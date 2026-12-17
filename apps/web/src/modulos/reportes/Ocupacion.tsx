import { useState } from "react";
// «Ocupación» de Reportes (0028): la grilla horario × día con los fijos sobre el cupo de cada
// clase, y al costado el promedio de la semana, los horarios siempre llenos y el que tiene más
// lugares libres. Necesita una sede y agenda.ver.
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { todasLasClases } from "../agenda/index.ts";
import estilos from "./Ocupacion.module.css";
import {
  DIAS,
  DIAS_LARGOS,
  masLibre,
  ocupacionDe,
  porcentaje,
  siempreLlenos,
  tono,
  type Horario,
  type Ocupacion as Datos,
} from "./ocupacion.ts";

const TONOS = [estilos.tono0, estilos.tono1, estilos.tono2, estilos.tono3];

function Fila({ horario, dias }: { horario: Horario; dias: number[] }) {
  return (
    <tr>
      <th scope="row">
        <span className={estilos.hora}>{horario.hora}</span>{" "}
        <span className={estilos.nombre}>{horario.nombre}</span>
      </th>
      {dias.map((dia) => {
        const celda = horario.dias.get(dia);
        return (
          <td key={dia} data-dia={DIAS[dia]}>
            {celda && (
              <span
                className={`${estilos.celda} ${TONOS[tono(celda)] ?? ""}`}
                title={`${DIAS_LARGOS[dia] ?? ""} ${horario.hora} · ${String(celda.inscriptos)} de ${String(celda.cupo)}`}
              >
                {celda.inscriptos}/{celda.cupo}
              </span>
            )}
          </td>
        );
      })}
      <td className={estilos.promedio} data-dia="Prom.">
        {porcentaje(horario.inscriptos, horario.cupo)}%
      </td>
    </tr>
  );
}

function Grilla({ datos }: { datos: Datos }) {
  const [todos, mostrar] = useState(false);
  const visibles = todos ? datos.horarios : datos.horarios.slice(0, 6);
  return (
    <div className={estilos.desplazable}>
      <table className={estilos.grilla}>
        <caption>
          Ocupación de la semana <span aria-hidden="true">· Horarios fijos actuales</span>
        </caption>
        <thead>
          <tr>
            <th scope="col">Horario</th>
            {datos.dias.map((dia) => (
              <th key={dia} scope="col">
                {DIAS[dia]}
              </th>
            ))}
            <th scope="col">Prom.</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((h) => (
            <Fila key={`${h.hora} ${h.nombre}`} horario={h} dias={datos.dias} />
          ))}
        </tbody>
      </table>
      {datos.horarios.length > 6 && (
        <button
          className={estilos.ver}
          type="button"
          aria-expanded={todos}
          onClick={() => {
            mostrar(!todos);
          }}
        >
          {todos ? "Ver menos horarios" : `Ver los ${String(datos.horarios.length)} horarios`}
        </button>
      )}
    </div>
  );
}

function Dato({ nombre, valor, detalle }: { nombre: string; valor: string; detalle: string }) {
  return (
    <div className={estilos.dato}>
      <span className={estilos.nombreDelDato}>{nombre}</span>
      <strong>{valor}</strong>
      <span className={estilos.detalle}>{detalle}</span>
    </div>
  );
}

function Destacados({ datos }: { datos: Datos }) {
  const llenos = siempreLlenos(datos);
  const libre = masLibre(datos);
  return (
    <div className={estilos.destacados}>
      <Dato
        nombre="Promedio de la semana"
        valor={`${String(porcentaje(datos.inscriptos, datos.cupo))}% ocupado`}
        detalle={`${String(datos.inscriptos)} de ${String(datos.cupo)} lugares`}
      />
      {llenos.length > 0 && (
        <Dato
          nombre="Siempre llenos"
          valor={llenos.join(llenos.length === 2 ? " y " : ", ")}
          detalle="Conviene sumar un horario"
        />
      )}
      {libre && (
        <Dato
          nombre="Más lugares libres"
          valor={`${libre.hora} · ${libre.nombre}`}
          detalle={`${String(libre.cupo - libre.inscriptos)} lugares libres por semana`}
        />
      )}
    </div>
  );
}

export function Ocupacion({ sede }: { sede: string }) {
  const consulta = useConsultaDelOrigen({
    queryKey: ["/agenda/clases", sede, "todas"],
    queryFn: (origen) => todasLasClases(sede, origen),
  });
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <p role="alert">No se pudo cargar la ocupación.</p>;
  const datos = ocupacionDe(consulta.data);
  if (datos.horarios.length === 0) return <p>La sede todavía no tiene clases.</p>;
  return (
    <div className={estilos.ocupacion}>
      <Grilla datos={datos} />
      <Destacados datos={datos} />
    </div>
  );
}
