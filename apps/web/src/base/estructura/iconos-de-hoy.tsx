// Íconos de las filas de Hoy (0028), trazos de 24×24 con el color del texto.
import type { ReactNode } from "react";

export const FALTA = (
  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 8l5 5M22 8l-5 5" />
);
export const RECUPERA = <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />;
export const PLATA = <path d="M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />;
export const VIAJE = <path d="M2 16h20M6 16l3-9h2l-1 9M14 16l1-5h2l2 5M4 20h16" />;
export const FICHA = (
  <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M12 13v4M12 20h.01" />
);
export const VENCE = (
  <path d="M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
);

export const TORTA = (
  <path d="M4 21h16M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7M5 16c2.3 1.3 4.7 1.3 7 0s4.7-1.3 7 0M12 12V8M12 4.5v.01" />
);

export function icono(trazo: ReactNode) {
  return <svg viewBox="0 0 24 24">{trazo}</svg>;
}

export const RELOJ = <path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2" />;
export const GRUPO = (
  <path d="M3 21v-3a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v3M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 3a4 4 0 0 1 0 7M17 13q5 1 5 7" />
);
