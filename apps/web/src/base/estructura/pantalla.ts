// El ancho de la pantalla, para lo que cambia de estructura y no solo de tamaño: por debajo de
// 1024px el menú lateral pasa a pestañas abajo. Sin matchMedia (tests viejos), cuenta como ancha.
import { useSyncExternalStore } from "react";

const ANGOSTA = "(max-width: 1023px)";

function consulta(): MediaQueryList | undefined {
  return typeof window.matchMedia === "function" ? window.matchMedia(ANGOSTA) : undefined;
}

function suscribir(avisar: () => void): () => void {
  const lista = consulta();
  lista?.addEventListener("change", avisar);
  return () => {
    lista?.removeEventListener("change", avisar);
  };
}

/** true en celular y tablet en vertical. */
export function useEsAngosta(): boolean {
  return useSyncExternalStore(suscribir, () => consulta()?.matches ?? false);
}
