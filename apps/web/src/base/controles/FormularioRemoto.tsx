import { useMutacionDelOrigen, useOrigen } from "../origen.ts";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRef, type ReactNode } from "react";
import { enviar } from "../api.ts";
import { Aviso, mensajeDe } from "./Aviso.tsx";
import { Boton } from "./Boton.tsx";
import estilos from "./FormularioRemoto.module.css";

export function FormularioRemoto({
  ruta,
  metodo,
  cuerpo,
  children,
  etiqueta = "Guardar",
  alGuardar,
  invalida,
}: {
  ruta: string;
  metodo: "POST" | "PUT" | "DELETE";
  cuerpo: (datos: FormData) => unknown;
  children?: ReactNode;
  etiqueta?: string;
  /** Después de guardar bien y de volver a consultar los datos. */
  alGuardar?: () => void;
  /** Qué claves volver a pedir después de guardar (por su comienzo). Sin esto, todas. */
  invalida?: QueryKey[];
}) {
  const cliente = useQueryClient();
  const origen = useOrigen();
  // isPending llega recién al redibujar: la marca frena también dos envíos en el mismo instante.
  const enCurso = useRef(false);
  const guardar = useMutacionDelOrigen({
    mutationFn: (datos: FormData, origen) => enviar(metodo, ruta, cuerpo(datos), origen),
    onSuccess: async () => {
      const claves = invalida?.map((queryKey) => ({ queryKey })) ?? [{}];
      await Promise.all(claves.map((filtro) => cliente.invalidateQueries(filtro)));
      if (origen.vigente()) alGuardar?.();
    },
    onSettled: () => {
      enCurso.current = false;
    },
  });
  return (
    <form
      className={estilos.formulario}
      onSubmit={(evento) => {
        evento.preventDefault();
        if (enCurso.current || !origen.vigente()) return;
        enCurso.current = true;
        guardar.mutate(new FormData(evento.currentTarget));
      }}
    >
      {children && <fieldset disabled={guardar.isPending}>{children}</fieldset>}
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      {guardar.isSuccess && <Aviso tono="ok">Cambios guardados.</Aviso>}
      <Boton tipo="submit" ocupado={guardar.isPending}>
        {guardar.isPending ? "Guardando…" : etiqueta}
      </Boton>
    </form>
  );
}

export function FormularioDesplegable({
  titulo,
  children,
}: {
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <details className={estilos.desplegable}>
      <summary className={estilos.resumen}>
        {titulo}
        <svg
          className={estilos.icono}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className={estilos.contenido}>{children}</div>
    </details>
  );
}
