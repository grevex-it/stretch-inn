// El resumen del horario fijo, al lado del título (0028). Hace también de leyenda: cada cuenta lleva
// el color con que la grilla marca sus clases, así no hace falta explicar los colores aparte.
import { useCamasDeSede } from "./CamasDeLaSede.tsx";
import { useClasesDeLaSede } from "./clases-de-la-sede.ts";
import { contar, cuentasDelHorario } from "./horario.ts";
import estilos from "./ResumenDelHorario.module.css";

export function ResumenDelHorario({ sede }: { sede: string }) {
  const clases = useClasesDeLaSede(sede).data;
  const camas = useCamasDeSede(sede).data?.camas ?? null;
  if (clases === undefined) return null;
  const cuentas = cuentasDelHorario(clases);
  return (
    <ul className={estilos.resumen} aria-label="Resumen del horario">
      <li className={`${estilos.color} ${estilos.conLugar}`}>
        {contar(cuentas.conLugar, "con lugar", "con lugar")}
      </li>
      <li className={`${estilos.color} ${estilos.llenas}`}>
        {contar(cuentas.llenas, "llena", "llenas")}
      </li>
      <li>{contar(cuentas.clases, "clase", "clases")}</li>
      {camas !== null && <li>{contar(camas, "cama", "camas")}</li>}
    </ul>
  );
}
