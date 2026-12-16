import { diaDeCaja, type DiaDeCaja } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import e from "./Caja.module.css";

export type Filtro = { texto: string; tipo: string };
const opciones = new Map([
  ["efectivo", "Efectivo"],
  ["transferencia", "Transferencia"],
  ["cobrado", "Cobrados"],
  ["anulado", "Anulados"],
]);
type Props = {
  filtros: Filtro;
  cambiar: (f: Filtro) => void;
};
export function FiltrosCaja({ filtros, cambiar }: Props) {
  return (
    <>
      <label className={e.buscar}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          placeholder="Buscar alumno o importe"
          aria-label="Buscar alumno o importe"
          value={filtros.texto}
          onChange={(ev) => {
            cambiar({ ...filtros, texto: ev.target.value });
          }}
        />
      </label>
      <label
        className={e.filtro}
        data-activo={Boolean(filtros.tipo)}
        title="Filtrar por medio o estado"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 5h18l-7 8v6l-4 2v-8z" />
        </svg>
        {filtros.tipo && <span>{opciones.get(filtros.tipo)}</span>}
        <select
          aria-label="Filtrar por medio o estado"
          value={filtros.tipo}
          onChange={(ev) => {
            cambiar({ ...filtros, tipo: ev.target.value });
          }}
        >
          <option value="">Todos los movimientos</option>
          {[...opciones].map(([id, nombre]) => (
            <option key={id} value={id}>
              {nombre}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function normalizar(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[.$]/g, "").trim();
}
export function filtrarPagos(pagos: DiaDeCaja["elementos"], { texto, tipo }: Filtro) {
  const palabras = normalizar(texto).split(/\s+/);
  return pagos.filter((p) => {
    const estado = p.anuladoEn ? "anulado" : "cobrado";
    if (tipo && tipo !== estado && tipo !== p.medio) return false;
    const contenido = normalizar([p.alumno, p.monto, p.medio, estado].join(" "));
    return palabras.every((t) => contenido.includes(t));
  });
}

// Al buscar, completar la página que ya está cargada con las demás del mismo día.
export function useResto(ruta: string, datos: DiaDeCaja, activo: boolean) {
  const paginas = Math.ceil(datos.total / datos.porPagina);
  return useConsultaDelOrigen({
    queryKey: [ruta, "resto", datos.pagina, paginas],
    enabled: activo && paginas > 1,
    queryFn: async (origen, { signal }) => {
      const pagos: DiaDeCaja["elementos"] = [];
      for (let i = 1; i <= paginas; i++) {
        if (i === datos.pagina) continue;
        const pagina = await consultar(ruta + "&pagina=" + String(i), diaDeCaja, origen, signal);
        pagos.push(...pagina.elementos);
      }
      return pagos;
    },
  });
}
