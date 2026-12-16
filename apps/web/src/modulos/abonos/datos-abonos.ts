import { paginaDePlanes, paginaDeImpagas, type Plan, type CuotaImpaga } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";

export function usePlanes() {
  return useConsultaDelOrigen({
    queryKey: ["/abonos/planes", "catalogo"],
    queryFn: async (origen, { signal }) => {
      const planes: Plan[] = [];
      for (let pagina = 1; ; pagina++) {
        const datos = await consultar(
          "/abonos/planes?pagina=" + String(pagina),
          paginaDePlanes,
          origen,
          signal,
        );
        planes.push(...datos.elementos);
        if (planes.length >= datos.total || datos.elementos.length === 0) return planes;
      }
    },
  });
}

export function useCuotas(ruta: string, activo = true) {
  return useConsultaDelOrigen({
    queryKey: [ruta, "todas"],
    enabled: activo,
    queryFn: async (origen, { signal }) => {
      const cuotas: CuotaImpaga[] = [];
      for (let pagina = 1; ; pagina++) {
        const datos = await consultar(
          ruta + "&pagina=" + String(pagina),
          paginaDeImpagas,
          origen,
          signal,
        );
        cuotas.push(...datos.elementos);
        if (cuotas.length >= datos.total || datos.elementos.length === 0) return cuotas;
      }
    },
  });
}
