import { GenerarCuota } from "./GenerarCuota.tsx";
import e from "./Abonos.module.css";
type Props = {
  buscar: string;
  escribir: (texto: string) => void;
  filtrar: boolean;
  cambiar: (activo: boolean) => void;
};
export function Herramientas({ buscar, escribir, filtrar, cambiar }: Props) {
  return (
    <div className={e.herramientas}>
      <label className={e.buscar}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          placeholder={filtrar ? "Buscar…" : "Buscar alumno o plan"}
          aria-label="Buscar alumno o plan"
          value={buscar}
          onChange={(ev) => {
            escribir(ev.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className={e.filtro}
        aria-pressed={filtrar}
        aria-label="Vienen hoy"
        title={filtrar ? "Quitar filtro Vienen hoy" : "Filtrar por quienes vienen hoy"}
        onClick={() => {
          cambiar(!filtrar);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 5h18l-7 8v6l-4 2v-8z" />
        </svg>
        {filtrar && <span>Vienen hoy</span>}
      </button>
      <GenerarCuota />
    </div>
  );
}
