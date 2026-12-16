import estilos from "./Asistencia.module.css";
const trazos = {
  viaje: "M2 15 21 3l-6 18-4-7-9 1Z M11 14 21 3",
  reglas:
    "M3 6h4m4 0h10M3 18h10m4 0h4M3 12h10m4 0h4M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  aviso: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4l-2 4ZM10 20q2 3 4 0M12 3V2",
  deshacer: "M4 10a9 9 0 1 1 1 8M4 4v6h6",
  anular: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12",
};
export function IconoAsistencia({ tipo, texto }: { tipo: keyof typeof trazos; texto: string }) {
  return (
    <>
      <svg viewBox="0 0 24 24" className={estilos.icono} aria-hidden="true">
        <path d={trazos[tipo]} />
      </svg>
      <span className={estilos.oculto}>{texto}</span>
    </>
  );
}
