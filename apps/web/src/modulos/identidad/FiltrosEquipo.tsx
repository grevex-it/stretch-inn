import { paginaDeEquipo, type PaginaDeEquipo } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { EQUIPO, useEquipo } from "./consultas.ts";
import e from "./Equipo.module.css";

export type Filtros = { texto: string; rol: string };
function normalizar(valor: string) {
  return valor.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function useIntegrantes(activo: boolean) {
  return useConsultaDelOrigen({
    queryKey: [...EQUIPO, "busqueda"],
    enabled: activo,
    queryFn: async (origen, { signal }) => {
      const lista: PaginaDeEquipo["elementos"] = [];
      for (let i = 1; ; i++) {
        const datos = await consultar(
          "/equipo?pagina=" + String(i),
          paginaDeEquipo,
          origen,
          signal,
        );
        lista.push(...datos.elementos);
        if (i * datos.porPagina >= datos.total || !datos.elementos.length) return lista;
      }
    },
  });
}

export function useListaEquipo(pagina: number, { texto, rol }: Filtros) {
  const filtrar = Boolean(texto.trim() || rol);
  const equipo = useEquipo(filtrar ? 1 : pagina);
  const varias = equipo.data !== undefined && equipo.data.total > equipo.data.porPagina;
  const todos = useIntegrantes(filtrar && varias);
  if (!filtrar || !equipo.data || equipo.error) return equipo;
  const lista = varias ? todos.data : equipo.data.elementos;
  if (!lista) return { data: undefined, error: todos.error };
  const palabras = normalizar(texto.trim()).split(/\s+/);
  const filas = lista.filter((p) => {
    const contenido = normalizar(p.nombre + " " + p.email);
    return (
      (!rol || p.asignaciones.some((a) => a.rolId === rol)) &&
      palabras.every((t) => contenido.includes(t))
    );
  });
  const porPagina = equipo.data.porPagina;
  return {
    error: null,
    data: {
      elementos: filas.slice((pagina - 1) * porPagina, pagina * porPagina),
      pagina,
      porPagina,
      total: filas.length,
    },
  };
}

export function FiltrosEquipo({
  filtros,
  cambiar,
}: {
  filtros: Filtros;
  cambiar: (f: Filtros) => void;
}) {
  const primera = useEquipo(1).data;
  const todos = useIntegrantes(primera !== undefined && primera.total > primera.porPagina);
  const lista = todos.data ?? primera?.elementos ?? [];
  const roles = new Map(lista.flatMap((p) => p.asignaciones.map((a) => [a.rolId, a.rol] as const)));
  return (
    <>
      <Buscador filtros={filtros} cambiar={cambiar} />
      <label
        className={e.filtro}
        data-activo={Boolean(filtros.rol)}
        title={roles.get(filtros.rol) ?? "Filtrar por rol"}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 5h18l-7 8v6l-4 2v-8z" />
        </svg>
        {filtros.rol && <span>{roles.get(filtros.rol) ?? "Rol"}</span>}
        <select
          aria-label="Filtrar por rol"
          value={filtros.rol}
          onChange={(ev) => {
            cambiar({ ...filtros, rol: ev.target.value });
          }}
        >
          <option value="">Todos los roles</option>
          {[...roles]
            .sort((a, b) => a[1].localeCompare(b[1], "es"))
            .map(([id, nombre]) => (
              <option key={id} value={id}>
                {nombre}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}

function Buscador({ filtros, cambiar }: { filtros: Filtros; cambiar: (f: Filtros) => void }) {
  return (
    <label className={e.buscar}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10" cy="10" r="7" />
        <path d="m15 15 6 6" />
      </svg>
      <input
        aria-label="Buscar por nombre o email"
        type="search"
        placeholder="Buscar nombre o email"
        value={filtros.texto}
        onChange={(ev) => {
          cambiar({ ...filtros, texto: ev.target.value });
        }}
      />
    </label>
  );
}
