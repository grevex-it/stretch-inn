// Cada montaje conserva el par con que nació. El test de vigencia distingue dos visitas a A.
import {
  useMutation,
  useQuery,
  type QueryFunctionContext,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { createContext, useContext } from "react";
import type { Origen } from "./api.ts";
import { useTransicion } from "./recarga-sesion.ts";

export interface OrigenDelPanel extends Origen {
  readonly clave: readonly [sesionId: string, centroId: string | null, revision: number];
  readonly activo: () => boolean;
  readonly vigente: () => boolean;
  readonly esperarConfirmacion: () => Promise<void>;
}

export const ContextoDelOrigen = createContext<OrigenDelPanel | undefined>(undefined);

export function useOrigen() {
  const origen = useContext(ContextoDelOrigen);
  if (origen === undefined) throw new Error("Falta el origen del panel.");
  return origen;
}

type Consulta<T> = Omit<UseQueryOptions<T>, "queryFn" | "enabled"> & {
  enabled?: boolean;
  queryFn: (origen: OrigenDelPanel, contexto: QueryFunctionContext) => Promise<T>;
};

export function useConsultaDelOrigen<T>(opciones: Consulta<T>) {
  const origen = useOrigen();
  const transicion = useTransicion();
  return useQuery({
    ...opciones,
    queryKey: [...opciones.queryKey, origen.clave],
    enabled: transicion.fase === "lista" && opciones.enabled !== false,
    queryFn: (contexto) => {
      // TanStack descarta esta generación si cambia el montaje, aunque fetch aún esté en curso.
      contexto.signal.throwIfAborted();
      return opciones.queryFn(origen, contexto);
    },
  });
}

type Cambiar<Datos, Resultado> = (datos: Datos, origen: OrigenDelPanel) => Promise<Resultado>;
type Efectos<Resultado> = {
  onSuccess?: (resultado: Resultado) => unknown;
  onError?: (error: Error) => void;
};

export function useMutacionDelOrigen<Datos, Resultado>({
  mutationFn,
  onSuccess,
  onSettled,
}: {
  mutationFn: Cambiar<Datos, Resultado>;
  onSuccess?: Efectos<Resultado>["onSuccess"];
  onSettled?: () => unknown;
}) {
  const origen = useOrigen();
  const mutacion = useMutation({
    mutationFn: (variables: { datos: Datos; origen: OrigenDelPanel }) =>
      mutationFn(variables.datos, variables.origen),
    onSuccess: async (resultado, { origen }) => {
      await origen.esperarConfirmacion();
      return origen.vigente() ? onSuccess?.(resultado) : undefined;
    },
    onSettled: (_datos, _error, variables) => {
      return variables.origen.activo() ? onSettled?.() : undefined;
    },
  });

  return {
    ...mutacion,
    mutate: (datos: Datos, efectos?: Efectos<Resultado>) => {
      if (!origen.vigente()) return;
      mutacion.mutate(
        { datos, origen },
        {
          onSuccess: (resultado) => {
            // Puede empezar otra transición mientras se invalidan las consultas. El resultado
            // ya confirmado puede quedar en el montaje oculto hasta que vuelva a mostrarse.
            if (origen.activo()) void efectos?.onSuccess?.(resultado);
          },
          onError: (error) => {
            if (origen.vigente()) efectos?.onError?.(error);
          },
        },
      );
    },
  };
}
