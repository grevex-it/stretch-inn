// Los gastos de una página agrupados por día (0028), en el orden en que llegan: el más nuevo
// primero. Cada día es una lista con su fecha.
import type { Gasto } from "@app/contratos";
import { FilaDeGasto } from "./FilaDeGasto.tsx";
import estilos from "./Gastos.module.css";

function fechaLegible(fecha: string): string {
  const [anio, mes, dia] = fecha.slice(0, 10).split("-");
  return `${dia ?? ""}/${mes ?? ""}/${anio ?? ""}`;
}

function agrupar(gastos: Gasto[]): [string, Gasto[]][] {
  const dias = new Map<string, Gasto[]>();
  for (const gasto of gastos) {
    const dia = gasto.fecha.slice(0, 10);
    dias.set(dia, [...(dias.get(dia) ?? []), gasto]);
  }
  return [...dias];
}

export function GastosPorDia({ gastos }: { gastos: Gasto[] }) {
  return (
    <div className={estilos.dias}>
      {agrupar(gastos).map(([dia, delDia]) => {
        const nombre = `Gastos del ${fechaLegible(dia)}`;
        return (
          <section key={dia} className={estilos.dia}>
            <h3 className={estilos.fecha}>{fechaLegible(dia)}</h3>
            <ul className={estilos.lista} aria-label={nombre}>
              {delDia.map((gasto) => (
                <FilaDeGasto key={gasto.id} gasto={gasto} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
