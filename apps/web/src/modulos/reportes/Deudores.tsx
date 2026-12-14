// «Deudores» de Cobranza (0028): las cuotas sin pagar de la sede, la más vieja primero, con cuántos
// días lleva vencida desde que empezó y cuánto debe; arriba, lo que suman todas. Necesita
// abonos.ver y una sede (GET /abonos/cuotas/impagas).
import { paginaDeImpagas, type PaginaDeImpagas } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./Deudores.module.css";

const DIA = 86_400_000;

/** Días entre dos fechas AAAA-MM-DD, sin horas ni zona. */
function diasEntre(desde: string, hasta: string): number {
  return Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA));
}

type Cuota = PaginaDeImpagas["elementos"][number];

function Deudor({ cuota, hoy }: { cuota: Cuota; hoy: string }) {
  const dias = diasEntre(cuota.desde, hoy);
  const nombre = cuota.alumno
    ? `${cuota.alumno.apellido}, ${cuota.alumno.nombre}`
    : "Alumno que ya no está";
  const etiqueta = dias === 1 ? "Vencida hace 1 día" : `Vencida hace ${String(dias)} días`;
  return (
    <li className={estilos.fila}>
      <span className={estilos.nombre}>{nombre}</span>{" "}
      <span
        role="img"
        aria-label={etiqueta}
        title={etiqueta}
        className={`${estilos.dias} ${dias >= 7 ? estilos.vieja : estilos.nueva}`}
      >
        {String(dias)} d
      </span>{" "}
      <span className={estilos.monto}>{pesos.format(cuota.monto)}</span>
    </li>
  );
}

function ListaDeDeudores({ sede, hoy }: { sede: string; hoy: string }) {
  const ruta = `/abonos/cuotas/impagas?sede=${sede}&pagina=1`;
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta],
    queryFn: (origen) => consultar(ruta, paginaDeImpagas, origen),
  });
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <p role="alert">No se pudieron cargar los deudores.</p>;
  const { elementos, total, adeudado } = consulta.data;
  return (
    <>
      <p className={estilos.total}>{pesos.format(adeudado)}</p>
      {total === 0 ? (
        <p>Nadie debe cuotas en esta sede.</p>
      ) : (
        <ul className={estilos.lista}>
          {elementos.map((cuota) => (
            <Deudor key={cuota.id} cuota={cuota} hoy={hoy} />
          ))}
        </ul>
      )}
      {total > elementos.length && (
        <p className={estilos.mas}>
          Y {String(total - elementos.length)} cuotas más, las más nuevas.
        </p>
      )}
    </>
  );
}

export function Deudores({ sede, hoy }: { sede: string; hoy: string }) {
  const permitido = usePermiso("abonos.ver");
  if (!permitido || sede === "todas") return null;
  return (
    <section aria-labelledby="deudores" className={estilos.deudores}>
      <h2 id="deudores">Deudores</h2>
      <ListaDeDeudores sede={sede} hoy={hoy} />
    </section>
  );
}
