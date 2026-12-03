// Estado de la sesión y lo que se puede hacer con ella (ver docs/decisiones/0017).
import type { PedidoDeCambioDeClave, PedidoDeIngreso } from "@app/contratos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enviar, type Origen } from "./api.ts";
import { olvidarSesion } from "./consultas.ts";
import { useMutacionDelOrigen, useOrigen } from "./origen.ts";
import { consultaDeSesion, seleccionarCentro, useTransicion } from "./recarga-sesion.ts";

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

function useCambioDeSesion<Datos>(cambiar: (datos: Datos, origen: Origen) => Promise<void>) {
  const cliente = useQueryClient();
  return useMutacionDelOrigen({
    mutationFn: cambiar,
    onSuccess: () => cliente.invalidateQueries(),
  });
}

export function useEntrar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (datos: PedidoDeIngreso) => enviar("POST", "/sesion", datos),
    onSuccess: () => cliente.invalidateQueries({ queryKey: consultaDeSesion.queryKey }),
  });
}

export const useCambiarClave = () =>
  useCambioDeSesion((datos: PedidoDeCambioDeClave, origen) =>
    enviar("PUT", "/sesion/clave", datos, origen),
  );

export function useElegirCentro() {
  const origen = useOrigen();
  const cliente = useQueryClient();
  const { mutate, isPending } = useMutation({
    networkMode: "always",
    mutationFn: ({ centroId, origen }: { centroId: string; origen: Origen }) =>
      seleccionarCentro(cliente, origen, centroId),
  });
  return {
    isPending,
    mutate: (centroId: string) => {
      mutate({ centroId, origen });
    },
  };
}

export const useElegirSede = () =>
  useCambioDeSesion((sede: string, origen) => enviar("PUT", "/sesion/sede", { sede }, origen));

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
