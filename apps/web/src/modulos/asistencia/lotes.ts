// Lo marcado de cada fecha y su guardado. Vive por encima de las tarjetas: no se pierde al ver
// otra fecha, al paginar ni si falla una recarga, y un guardado en curso sigue siendo de su fecha.
import {
  pedidoDeAsistencia,
  type PedidoDeAsistencia,
  type PlanillaDeAsistencia,
} from "@app/contratos";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { enviar } from "../../base/api.ts";
import { useClaveDePlanilla } from "./consultas.ts";

export type Estado = PedidoDeAsistencia["marcas"][number]["estado"];

/** El máximo de marcas por pedido que acepta `pedidoDeAsistencia`. */
const MAXIMO = 100;

interface Lote {
  /** Lo marcado y todavía sin guardar, de todas las páginas de la planilla. */
  pendientes: ReadonlyMap<string, Estado>;
  guardando: boolean;
  guardada: boolean;
  error: Error | null;
}

export interface Marcas extends Lote {
  /** Ya no entra otro alumno en el pedido. */
  lleno: boolean;
  marcar: (alumnoId: string, estado: Estado, guardado: Estado | null) => void;
  quitar: (alumnoId: string) => void;
  /** Manda junto lo marcado. Quien no se marcó no viaja: queda como estaba. */
  guardar: () => void;
}

const VACIO: Lote = { pendientes: new Map(), guardando: false, guardada: false, error: null };

type CambiarLote = (fecha: string, cambio: (lote: Lote) => Partial<Lote>) => void;

/** La planilla como va a quedar si se guarda el pedido. */
function conMarcas(planilla: PlanillaDeAsistencia, { marcas }: PedidoDeAsistencia) {
  const nuevos = new Map(marcas.map((marca) => [marca.alumnoId, marca.estado]));
  const marcar = (pagina: PlanillaDeAsistencia["alumnos"]) => ({
    ...pagina,
    elementos: pagina.elementos.map((renglon) => ({
      ...renglon,
      estado: nuevos.get(renglon.alumnoId) ?? renglon.estado,
    })),
  });
  return { ...planilla, alumnos: marcar(planilla.alumnos), recuperan: marcar(planilla.recuperan) };
}

/**
 * Guardar optimista (0013): las marcas se ven en el momento, en todas las páginas ya vistas, y si
 * la API falla vuelve lo que había. Lo marcado se olvida solo cuando se guardó.
 */
function useTomarAsistencia(cambiar: CambiarLote) {
  const cliente = useQueryClient();
  const claveDe = useClaveDePlanilla();
  return useMutation({
    mutationFn: ({ fecha, pedido }: { fecha: string; pedido: PedidoDeAsistencia }) =>
      enviar("PUT", `/asistencia/fechas/${fecha}`, pedidoDeAsistencia.parse(pedido)),
    onMutate: async ({ fecha, pedido }) => {
      const queryKey = claveDe(fecha);
      await cliente.cancelQueries({ queryKey });
      const antes = cliente.getQueriesData<PlanillaDeAsistencia>({ queryKey });
      cliente.setQueriesData<PlanillaDeAsistencia>(
        { queryKey },
        (planilla) => planilla && conMarcas(planilla, pedido),
      );
      return { antes };
    },
    onSuccess: (_respuesta, { fecha }) => {
      cambiar(fecha, () => ({ ...VACIO, guardada: true }));
    },
    onError: (error, { fecha }, contexto) => {
      for (const [clave, planilla] of contexto?.antes ?? []) cliente.setQueryData(clave, planilla);
      cambiar(fecha, () => ({ guardando: false, error }));
    },
    onSettled: (_respuesta, _error, { fecha }) => {
      void cliente.invalidateQueries({ queryKey: claveDe(fecha) });
    },
  });
}

/** Cambiar lo marcado borra el resultado del guardado anterior. */
function conPendiente(alumnoId: string, estado: Estado | null) {
  return ({ pendientes }: Lote): Partial<Lote> => {
    const nuevos = new Map(pendientes);
    if (estado === null) nuevos.delete(alumnoId);
    else nuevos.set(alumnoId, estado);
    return { pendientes: nuevos, guardada: false, error: null };
  };
}

/** Las marcas de cada fecha, para quien muestra las tarjetas. */
export function useLotes() {
  const [lotes, cambiarLotes] = useState<ReadonlyMap<string, Lote>>(new Map());
  const cambiar: CambiarLote = (fecha, cambio) => {
    cambiarLotes((anteriores) => {
      const lote = anteriores.get(fecha) ?? VACIO;
      return new Map(anteriores).set(fecha, { ...lote, ...cambio(lote) });
    });
  };
  const { mutate } = useTomarAsistencia(cambiar);
  return (fecha: string): Marcas => {
    const lote = lotes.get(fecha) ?? VACIO;
    return {
      ...lote,
      lleno: lote.pendientes.size >= MAXIMO,
      // Volver a lo que ya estaba guardado deja de ser un cambio.
      marcar: (alumnoId, estado, guardado) => {
        cambiar(fecha, conPendiente(alumnoId, estado === guardado ? null : estado));
      },
      quitar: (alumnoId) => {
        cambiar(fecha, conPendiente(alumnoId, null));
      },
      guardar: () => {
        const marcas = [...lote.pendientes].map(([alumnoId, estado]) => ({ alumnoId, estado }));
        cambiar(fecha, () => ({ guardando: true, guardada: false, error: null }));
        mutate({ fecha, pedido: { marcas } });
      },
    };
  };
}
