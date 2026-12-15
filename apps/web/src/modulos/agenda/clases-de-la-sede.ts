// Todas las clases de una sede: recorre todas las páginas de la lista (la API las da de a 50). La
// primera dice cuántas hay y las demás se piden juntas.
import { paginaDeClases, type Clase } from "@app/contratos";
import { consultar, type Origen } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";

export async function todasLasClases(sede: string, origen: Origen): Promise<Clase[]> {
  const pagina = (numero: number) =>
    consultar(`/agenda/clases?sede=${sede}&pagina=${String(numero)}`, paginaDeClases, origen);
  const primera = await pagina(1);
  const cuantas = Math.ceil(primera.total / Math.max(primera.porPagina, 1));
  const resto = await Promise.all(
    Array.from({ length: Math.max(cuantas - 1, 0) }, (_, i) => pagina(i + 2)),
  );
  return [primera, ...resto].flatMap((p) => p.elementos);
}

/** Todas las clases de la sede, en una consulta que comparten la grilla y su resumen. */
export function useClasesDeLaSede(sede: string) {
  return useConsultaDelOrigen({
    queryKey: ["/agenda/clases", sede, "todas"],
    queryFn: (origen) => todasLasClases(sede, origen),
  });
}

/** Las clases con más fijos que unas camas: las que impiden bajarlas. */
export async function clasesQueImpiden(
  sede: string,
  camas: number,
  origen: Origen,
): Promise<Clase[]> {
  return (await todasLasClases(sede, origen)).filter((clase) => clase.inscriptos > camas);
}
