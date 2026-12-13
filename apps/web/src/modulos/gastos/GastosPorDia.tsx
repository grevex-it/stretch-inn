// Los gastos de una página agrupados por día (0028), en el orden en que llegan: el más nuevo
// primero. Cada día dice cuánto se gastó (sin anulados, de lo que se ve en la página) y es una
// lista con su fecha: «Hoy, mar 8 dic», «Ayer, lun 7 dic» o «Dom 6 dic».
import type { Gasto } from "@app/contratos";
import { pesos } from "../../base/controles/ListaRemota.tsx";
import { FilaDeGasto } from "./FilaDeGasto.tsx";
import estilos from "./Gastos.module.css";

function fechaLegible(fecha: string): string {
  const [anio, mes, dia] = fecha.slice(0, 10).split("-");
  return `${dia ?? ""}/${mes ?? ""}/${anio ?? ""}`;
}

const formato = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function nombreDelDia(dia: string, hoy: string): string {
  const fecha = new Date(`${dia}T00:00:00Z`);
  const texto = formato.format(fecha).replace(/[.,]/g, "");
  const ayer = new Date(Date.parse(`${hoy}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  if (dia === hoy) return `Hoy, ${texto}`;
  if (dia === ayer) return `Ayer, ${texto}`;
  return texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1);
}

function agrupar(gastos: Gasto[]): [string, Gasto[]][] {
  const dias = new Map<string, Gasto[]>();
  for (const gasto of gastos) {
    const dia = gasto.fecha.slice(0, 10);
    dias.set(dia, [...(dias.get(dia) ?? []), gasto]);
  }
  return [...dias];
}

function totalDe(gastos: Gasto[]): number {
  return gastos.reduce((total, gasto) => total + (gasto.anuladoEn ? 0 : gasto.monto), 0);
}

export function GastosPorDia({ gastos, hoy }: { gastos: Gasto[]; hoy: string }) {
  return (
    <div className={estilos.dias}>
      {agrupar(gastos).map(([dia, delDia]) => (
        <section key={dia} aria-label={`Día ${fechaLegible(dia)}`}>
          <h3 className={estilos.fecha}>
            <span>{nombreDelDia(dia, hoy)}</span>
            <span className={estilos.totalDelDia}>{pesos.format(totalDe(delDia))}</span>
          </h3>
          <ul className={estilos.lista} aria-label={`Gastos del ${fechaLegible(dia)}`}>
            {delDia.map((gasto) => (
              <FilaDeGasto key={gasto.id} gasto={gasto} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
