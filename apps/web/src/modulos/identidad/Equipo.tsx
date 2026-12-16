// Pantalla Equipo: quién trabaja en el centro, con qué rol en cada sede, y las acciones de quien
// gestiona usuarios (0017). Ocultar botones es solo UX: la API aplica cada regla.
import type { AltaHecha } from "@app/contratos";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import { ClaveTemporal } from "./ClaveTemporal.tsx";
import { Icono } from "../../base/estructura/Iconos.tsx";
import { FiltrosEquipo, useListaEquipo, type Filtros } from "./FiltrosEquipo.tsx";
import estilos from "./Equipo.module.css";
import { FormularioDeAlta } from "./FormularioDeAlta.tsx";
import { PermisosDeIntegrante } from "./PermisosDeIntegrante.tsx";
import { TablaDeEquipo } from "./TablaDeEquipo.tsx";

/** Lo último que se hizo: la clave temporal a pasar, o null si la cuenta ya existía. */
type Resultado = { nombre: string; clave: string | null } | null;

function AvisoDeResultado({ resultado, alCerrar }: { resultado: Resultado; alCerrar: () => void }) {
  if (resultado === null) return null;
  if (resultado.clave === null) {
    return (
      <Aviso tono="ok">
        {resultado.nombre} ya tenía cuenta: entra con su contraseña de siempre.
      </Aviso>
    );
  }
  return <ClaveTemporal nombre={resultado.nombre} clave={resultado.clave} alCerrar={alCerrar} />;
}

type Integrante = { id: string; nombre: string };

function Lista(props: {
  filtros: Filtros;
  gestiona: boolean;
  nombresDeSedes: ReadonlyMap<string, string>;
  alGenerarClave: (nombre: string, clave: string) => void;
  alVerPermisos: (integrante: Integrante) => void;
}) {
  const [pagina, setPagina] = useState(1);
  const equipo = useListaEquipo(pagina, props.filtros);
  if (equipo.error !== null) return <Aviso tono="error">{mensajeDe(equipo.error)}</Aviso>;
  if (equipo.data === undefined) return <p role="status">Cargando…</p>;
  if (equipo.data.total === 0)
    return <p role="status">No se encontraron personas con esos filtros.</p>;
  return <TablaDeEquipo pagina={equipo.data} alIrA={setPagina} {...props} />;
}

/** La lista y, arriba, los permisos de quien se esté mirando. */
function Integrantes(props: Omit<Parameters<typeof Lista>[0], "alVerPermisos">) {
  const [viendo, setViendo] = useState<Integrante | null>(null);
  return (
    <>
      {viendo !== null && (
        <PermisosDeIntegrante
          key={viendo.id}
          integrante={viendo}
          alCerrar={() => {
            setViendo(null);
          }}
        />
      )}
      <Lista key={JSON.stringify(props.filtros)} alVerPermisos={setViendo} {...props} />
    </>
  );
}

/** El título, «Roles» y la acción principal: «+ Sumar persona», que se completa en una hoja. */
function Encabezado(props: {
  filtros: Filtros;
  cambiar: (f: Filtros) => void;
  gestiona: boolean;
  sedes: { id: string; nombre: string }[];
  alTerminar: (nombre: string, alta: AltaHecha) => void;
}) {
  const gestionaRoles = usePermiso("roles.gestionar");
  return (
    <div className={estilos.encabezado}>
      <h1 id="titulo-equipo" className={estilos.titulo}>
        Equipo
      </h1>
      <div className={estilos.enlaces}>
        <FiltrosEquipo filtros={props.filtros} cambiar={props.cambiar} />
        {gestionaRoles && (
          <Link
            to="/equipo/roles"
            className={estilos.roles}
            title="Administrar roles"
            aria-label="Roles"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M12 2 3.5 5.5V11c0 5 3.5 8.5 8.5 11 5-2.5 8.5-6 8.5-11V5.5L12 2Z M8 12l3 3 5-6" />
            </svg>
          </Link>
        )}
        {props.gestiona && (
          <AccionEnHoja etiqueta="Sumar persona" principal icono={<Icono nombre="mas" />}>
            {(cerrar) => (
              <FormularioDeAlta
                sedes={props.sedes}
                alTerminar={(nombre, alta) => {
                  cerrar();
                  props.alTerminar(nombre, alta);
                }}
                alCancelar={cerrar}
              />
            )}
          </AccionEnHoja>
        )}
      </div>
    </div>
  );
}

export function Equipo() {
  const [filtros, cambiar] = useState<Filtros>({ texto: "", rol: "" });
  const [resultado, setResultado] = useState<Resultado>(null);
  const gestiona = usePermiso("usuarios.gestionar");
  const sedes = useSesion().data?.centroActivo?.sedes ?? [];
  const alTerminarAlta = (nombre: string, alta: AltaHecha) => {
    setResultado({ nombre, clave: alta.claveTemporal });
  };
  return (
    <section className={estilos.equipo} aria-labelledby="titulo-equipo">
      <Encabezado
        filtros={filtros}
        cambiar={cambiar}
        gestiona={gestiona}
        sedes={sedes}
        alTerminar={alTerminarAlta}
      />
      <AvisoDeResultado
        resultado={resultado}
        alCerrar={() => {
          setResultado(null);
        }}
      />
      <Integrantes
        filtros={filtros}
        gestiona={gestiona}
        nombresDeSedes={new Map(sedes.map((sede) => [sede.id, sede.nombre]))}
        alGenerarClave={(nombre, clave) => {
          setResultado({ nombre, clave });
        }}
      />
    </section>
  );
}
