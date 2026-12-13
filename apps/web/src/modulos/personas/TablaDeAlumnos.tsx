// La lista de alumnos: una tabla por página, de a 50. Sin resultados, lo dice con palabras.
import type { Alumno, PaginaDeAlumnos } from "@app/contratos";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { FilaDeAlumno } from "./FilaDeAlumno.tsx";
import estilos from "./TablaDeAlumnos.module.css";

interface Props {
  pagina: PaginaDeAlumnos;
  buscar: string;
  daDeBaja: boolean;
  puedeSumar: boolean;
  alIrA: (pagina: number) => void;
  alAbrir: (alumno: Alumno) => void;
}

function Vacia({ buscar, puedeSumar }: { buscar: string; puedeSumar: boolean }) {
  if (buscar !== "") {
    return (
      <div className={estilos.vacia}>
        <p className={estilos.vaciaTitulo}>No encontramos alumnos con «{buscar}».</p>
        <p>Probá con el apellido, el DNI o parte del celular.</p>
      </div>
    );
  }
  return (
    <div className={estilos.vacia}>
      <p className={estilos.vaciaTitulo}>Todavía no hay alumnos cargados.</p>
      {puedeSumar && <p>Tocá «Sumar alumno» para cargar el primero.</p>}
    </div>
  );
}

export function TablaDeAlumnos({ pagina, buscar, daDeBaja, puedeSumar, alIrA, alAbrir }: Props) {
  if (pagina.total === 0) return <Vacia buscar={buscar} puedeSumar={puedeSumar} />;
  return (
    <>
      <div className={estilos.marco}>
        <table className={estilos.tabla}>
          <thead>
            <tr>
              <th scope="col">Alumno</th>
              <th scope="col">Celular</th>
              <th scope="col">DNI</th>
              <th scope="col">Profe</th>
              <th scope="col">Estado</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pagina.elementos.map((alumno) => (
              <FilaDeAlumno key={alumno.id} alumno={alumno} daDeBaja={daDeBaja} alAbrir={alAbrir} />
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion pagina={pagina} alIrA={alIrA} />
    </>
  );
}
