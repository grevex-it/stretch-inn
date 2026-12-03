// Estado de la sesión y lo que se puede hacer con ella (ver docs/decisiones/0017).
import type { PedidoDeCambioDeClave, PedidoDeIngreso } from "@app/contratos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enviar, type Origen } from "./api.ts";
import { olvidarSesion } from "./consultas.ts";
import { useMutacionDelOrigen, useOrigen } from "./origen.ts";
import {
  consultaDeSesion,
  seleccionarContexto,
  useTransicion,
  type AmbitoDeSeleccion,
} from "./recarga-sesion.ts";

/** El estado de la sesión, o null si no hay sesión (hay que entrar). */
export function useSesion() {
  const { fase } = useTransicion();
  return useQuery({
    ...consultaDeSesion,
    enabled: fase === "lista",
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}

/** Los permisos en pantalla son para UX: la API controla cada pedido. */
export function usePermiso(permiso: string): boolean {
  const { data: sesion } = useSesion();
  return sesion?.centroActivo?.permisos.includes(permiso) ?? false;
}

export function useEntrar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (datos: PedidoDeIngreso) => enviar("POST", "/sesion", datos),
    onSuccess: () => cliente.invalidateQueries({ queryKey: consultaDeSesion.queryKey }),
  });
}

export function useCambiarClave() {
  const cliente = useQueryClient();
  return useMutacionDelOrigen({
    mutationFn: (datos: PedidoDeCambioDeClave, origen) =>
      enviar("PUT", "/sesion/clave", datos, origen),
    onSuccess: () => cliente.invalidateQueries(),
  });
}

function useElegirContexto(ambito: AmbitoDeSeleccion) {
  const origen = useOrigen();
  const cliente = useQueryClient();
  const { mutate, isPending } = useMutation({
    networkMode: "always",
    mutationFn: ({ destino, origen }: { destino: string; origen: Origen }) =>
      seleccionarContexto(cliente, origen, ambito, destino),
  });
  return {
    isPending,
    mutate: (destino: string) => {
      mutate({ destino, origen });
    },
  };
}

export const useElegirCentro = () => useElegirContexto("centro");
export const useElegirSede = () => useElegirContexto("sede");

export function useSalir() {
  const cliente = useQueryClient();
  const { mutate, isPending } = useMutacionDelOrigen({
    mutationFn: (_datos: undefined, origen) => enviar("DELETE", "/sesion", undefined, origen),
    onSuccess: () => {
      olvidarSesion(cliente);
    },
  });
  return {
    isPending,
    mutate: () => {
      mutate(undefined);
    },
  };
}
