// Lo marcado de cada fecha y su guardado. Vive por encima de las tarjetas: no se pierde al ver
// otra fecha, al paginar ni si falla una recarga, y un guardado en curso sigue siendo de su fecha.
import {
  pedidoDeAsistencia,
  type PedidoDeAsistencia,
  type PlanillaDeAsistencia,
} from "@app/contratos";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useState } from "react";
import { enviar } from "../../base/api.ts";
import { useOrigen, type OrigenDelPanel } from "../../base/origen.ts";
import { useClaveDePlanilla, type PaginaConsultada } from "./consultas.ts";

export type Estado = PedidoDeAsistencia["marcas"][number]["estado"];

/** El máximo de marcas por pedido que acepta `pedidoDeAsistencia`. */
const MAXIMO = 100;

interface Lote {
  /** Lo marcado y todavía sin guardar, de todas las páginas de la planilla. */
  pendientes: ReadonlyMap<string, Estado>;
  /** Marcas del atajo que todavía no se editaron por separado. */
  marcadosEnLote: ReadonlySet<string>;
  /** El pedido que se está guardando. */
  enVuelo: PedidoDeAsistencia | null;
  guardada: boolean;
  error: Error | null;
}

export interface Marcas extends Lote {
  /** Con la que se consulta la planilla de la fecha. */
  clave: QueryKey;
  guardando: boolean;
  /** La planilla con lo que se está guardando encima de lo que haya contestado la API. */
  comoSeVe: (planilla: PlanillaDeAsistencia) => PlanillaDeAsistencia;
  /** Ya no entra otro alumno en el pedido. */
  lleno: boolean;
  espacio: number;
  marcar: (alumnoId: string, estado: Estado, guardado: Estado | null) => void;
  marcarPresentes: (alumnos: readonly Renglon[]) => void;
  deshacerLote: () => void;
  quitar: (alumnoId: string) => void;
  /** Manda junto lo marcado. Quien no se marcó no viaja: queda como estaba. */
  guardar: (completar?: readonly Renglon[]) => void;
}

type Renglon = PlanillaDeAsistencia["alumnos"]["elementos"][number];
const VACIO: Lote = {
  pendientes: new Map(),
  marcadosEnLote: new Set(),
  enVuelo: null,
  guardada: false,
  error: null,
};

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

interface Guardado {
  fecha: string;
  pedido: PedidoDeAsistencia;
  origen: OrigenDelPanel;
}

/**
 * Guardar optimista (0013): mientras viaja, el pedido se muestra encima de la planilla sin tocar la
 * caché, así ninguna consulta lo pisa y, si la API falla, no hay nada que restaurar. Recién cuando
 * se guardó pasa a la caché, solo a las páginas que sigan ahí.
 */
function useTomarAsistencia(cambiar: CambiarLote, claveDe: (fecha: string) => QueryKey) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ fecha, pedido, origen }: Guardado) =>
      enviar("PUT", `/asistencia/fechas/${fecha}`, pedidoDeAsistencia.parse(pedido), origen),
    onSuccess: async (_respuesta, { fecha, pedido, origen }) => {
      if (!origen.activo()) return;
      const queryKey = claveDe(fecha);
      // Una consulta que salió antes de guardar traería lo viejo.
      await cliente.cancelQueries({ queryKey });
      if (!origen.activo()) return;
      cliente.setQueriesData<PaginaConsultada>({ queryKey }, (pagina) =>
        pagina && !("negada" in pagina) ? conMarcas(pagina, pedido) : pagina,
      );
      cambiar(fecha, () => ({ ...VACIO, guardada: true }));
    },
    onError: (error, { fecha, origen }) => {
      if (origen.activo()) cambiar(fecha, () => ({ enVuelo: null, error }));
    },
    onSettled: (_respuesta, _error, { fecha, origen }) => {
      if (origen.vigente()) void cliente.invalidateQueries({ queryKey: claveDe(fecha) });
    },
  });
}

/** Cambiar lo marcado borra el resultado del guardado anterior. */
function conPendiente(alumnoId: string, estado: Estado | null) {
  return ({ pendientes, marcadosEnLote, enVuelo }: Lote): Partial<Lote> => {
    if (estado && (enVuelo || (!pendientes.has(alumnoId) && pendientes.size >= MAXIMO))) return {};
    const nuevos = new Map(pendientes);
    if (estado === null) nuevos.delete(alumnoId);
    else nuevos.set(alumnoId, estado);
    const masivos = new Set(marcadosEnLote);
    masivos.delete(alumnoId);
    return { pendientes: nuevos, marcadosEnLote: masivos, guardada: false, error: null };
  };
}

export function sinMarcar(alumnos: readonly Renglon[], pendientes: ReadonlyMap<string, Estado>) {
  return new Set(
    alumnos
      .filter(
        ({ alumnoId, estado, avisoId }) => !avisoId && estado === null && !pendientes.has(alumnoId),
      )
      .map(({ alumnoId }) => alumnoId),
  );
}

function conPresentes(alumnos: readonly Renglon[]) {
  return ({ pendientes, marcadosEnLote, enVuelo }: Lote): Partial<Lote> => {
    const ids = sinMarcar(alumnos, pendientes);
    if (enVuelo || ids.size === 0 || pendientes.size + ids.size > MAXIMO) return {};
    const nuevos = new Map(pendientes);
    for (const id of ids) nuevos.set(id, "presente");
    return {
      pendientes: nuevos,
      marcadosEnLote: new Set([...marcadosEnLote, ...ids]),
      guardada: false,
      error: null,
    };
  };
}

function sinLote({ pendientes, marcadosEnLote, enVuelo }: Lote): Partial<Lote> {
  if (enVuelo || marcadosEnLote.size === 0) return {};
  const nuevos = new Map(pendientes);
  for (const id of marcadosEnLote) nuevos.delete(id);
  return { pendientes: nuevos, marcadosEnLote: new Set(), guardada: false, error: null };
}

/** Las marcas de cada fecha, para quien muestra las tarjetas. */
export function useLotes() {
  const origen = useOrigen();
  const [lotes, cambiarLotes] = useState<ReadonlyMap<string, Lote>>(new Map());
  const cambiar: CambiarLote = (fecha, cambio) => {
    cambiarLotes((anteriores) => {
      const lote = anteriores.get(fecha) ?? VACIO;
      return new Map(anteriores).set(fecha, { ...lote, ...cambio(lote) });
    });
  };
  const claveDe = useClaveDePlanilla();
  const { mutate } = useTomarAsistencia(cambiar, claveDe);
  return (fecha: string): Marcas => {
    const lote = lotes.get(fecha) ?? VACIO;
    const { enVuelo } = lote;
    return {
      ...lote,
      clave: claveDe(fecha),
      guardando: enVuelo !== null,
      comoSeVe: (planilla) => (enVuelo ? conMarcas(planilla, enVuelo) : planilla),
      lleno: lote.pendientes.size >= MAXIMO,
      espacio: Math.max(0, MAXIMO - lote.pendientes.size),
      // Volver a lo que ya estaba guardado deja de ser un cambio.
      marcar: (alumnoId, estado, guardado) => {
        cambiar(fecha, conPendiente(alumnoId, estado === guardado ? null : estado));
      },
      marcarPresentes: (alumnos) => {
        cambiar(fecha, conPresentes(alumnos));
      },
      deshacerLote: () => {
        cambiar(fecha, sinLote);
      },
      quitar: (alumnoId) => {
        cambiar(fecha, conPendiente(alumnoId, null));
      },
      guardar: (completar = []) => {
        const pendientes = new Map(lote.pendientes);
        for (const id of sinMarcar(completar, pendientes)) pendientes.set(id, "presente");
        if (pendientes.size > MAXIMO) return;
        if (!origen.vigente() || enVuelo || pendientes.size === 0) return;
        const marcas = [...pendientes].map(([alumnoId, estado]) => ({ alumnoId, estado }));
        const pedido = { marcas };
        cambiar(fecha, () => ({ enVuelo: pedido, guardada: false, error: null }));
        mutate({ fecha, pedido, origen });
      },
    };
  };
}
