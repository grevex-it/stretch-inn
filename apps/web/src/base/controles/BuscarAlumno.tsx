// Buscar y elegir un alumno: el buscador con su etiqueta arriba (Campo, 48px) y cada resultado
// como una fila que se elige (0018).
import { paginaDeAlumnos } from "@app/contratos";
import { useEffect, useState } from "react";
import { Campo } from "./Campo.tsx";
import { ListaRemota, Resultados } from "./ListaRemota.tsx";
import estilos from "./BuscarAlumno.module.css";

/** Cuánto hay que dejar de tipear para que salga la búsqueda. */
const ESPERA_MS = 300;

/** El texto, una vez que pasó la espera sin cambiar. */
function useAlDejarDeTipear(texto: string) {
  const [quieto, anotar] = useState(texto);
  useEffect(() => {
    const reloj = setTimeout(() => {
      anotar(texto);
    }, ESPERA_MS);
    return () => {
      clearTimeout(reloj);
    };
  }, [texto]);
  return quieto;
}

/** Un resultado: la fila entera se toca. */
function Opcion({
  alumno,
  alElegir,
}: {
  alumno: { id: string; nombre: string; apellido: string };
  alElegir: (elegido: { id: string; nombre: string }) => void;
}) {
  return (
    <li className={estilos.fila}>
      <button
        type="button"
        className={estilos.opcion}
        onClick={() => {
          alElegir({ id: alumno.id, nombre: alumno.nombre + " " + alumno.apellido });
        }}
      >
        {alumno.nombre} {alumno.apellido}
      </button>
    </li>
  );
}

export function BuscarAlumno({
  alElegir,
}: {
  alElegir: (alumno: { id: string; nombre: string } | undefined) => void;
}) {
  const [buscar, cambiarBusqueda] = useState("");
  const termino = useAlDejarDeTipear(buscar.trim());
  const ruta = "/alumnos?buscar=" + encodeURIComponent(termino);
  return (
    <div className={estilos.buscar}>
      <Campo
        etiqueta="Buscar alumno"
        tipo="search"
        valor={buscar}
        largoMaximo={100}
        opcional
        alCambiar={(valor) => {
          cambiarBusqueda(valor);
          alElegir(undefined);
        }}
      />
      {/* Solo los resultados de lo que está escrito: mientras se tipea o al borrar, ninguno, para
          que no se pueda elegir un alumno de la búsqueda anterior. */}
      {termino !== "" && termino === buscar.trim() && (
        <ListaRemota
          key={ruta}
          ruta={ruta}
          esquema={paginaDeAlumnos}
          mostrar={(datos, alIrA) => (
            <Resultados
              datos={datos}
              alIrA={alIrA}
              fila={(item) => <Opcion key={item.id} alumno={item} alElegir={alElegir} />}
            />
          )}
        />
      )}
    </div>
  );
}
