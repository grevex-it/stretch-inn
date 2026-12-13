// Pantalla Equipo: quién trabaja en el centro, con qué rol en cada sede, y las acciones de quien
// gestiona usuarios (0017). Ocultar botones es solo UX: la API aplica cada regla.
import type { AltaHecha } from "@app/contratos";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import { ClaveTemporal } from "./ClaveTemporal.tsx";
import { useEquipo } from "./consultas.ts";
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
  gestiona: boolean;
  nombresDeSedes: ReadonlyMap<string, string>;
  alGenerarClave: (nombre: string, clave: string) => void;
  alVerPermisos: (integrante: Integrante) => void;
}) {
  const [pagina, setPagina] = useState(1);
  const equipo = useEquipo(pagina);
  if (equipo.error !== null) return <Aviso tono="error">{mensajeDe(equipo.error)}</Aviso>;
  if (equipo.data === undefined) return <p role="status">Cargando…</p>;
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
      <Lista alVerPermisos={setViendo} {...props} />
    </>
  );
}

/** El título, «Roles» y la acción principal: «+ Sumar persona», que se completa en una hoja. */
function Encabezado(props: {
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
        {gestionaRoles && (
          <Link to="/equipo/roles" className={estilos.roles}>
            Roles
          </Link>
        )}
        {props.gestiona && (
          <AccionEnHoja etiqueta="Sumar persona" principal>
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
  const [resultado, setResultado] = useState<Resultado>(null);
  const gestiona = usePermiso("usuarios.gestionar");
  const sedes = useSesion().data?.centroActivo?.sedes ?? [];
  const alTerminarAlta = (nombre: string, alta: AltaHecha) => {
    setResultado({ nombre, clave: alta.claveTemporal });
  };
  return (
    <section className={estilos.equipo} aria-labelledby="titulo-equipo">
      <Encabezado gestiona={gestiona} sedes={sedes} alTerminar={alTerminarAlta} />
      <AvisoDeResultado
        resultado={resultado}
        alCerrar={() => {
          setResultado(null);
        }}
      />
      <Integrantes
        gestiona={gestiona}
        nombresDeSedes={new Map(sedes.map((sede) => [sede.id, sede.nombre]))}
        alGenerarClave={(nombre, clave) => {
          setResultado({ nombre, clave });
        }}
      />
    </section>
  );
}
