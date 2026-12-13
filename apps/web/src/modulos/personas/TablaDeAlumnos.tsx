// La lista de alumnos (0028): una tabla por página, de a 50, separada por la inicial del apellido,
// como los contactos del teléfono. Sin resultados, lo dice con palabras.
import type { Alumno, PaginaDeAlumnos } from "@app/contratos";
import { Paginacion } from "../../base/controles/Paginacion.tsx";
import { FilaDeAlumno } from "./FilaDeAlumno.tsx";
import estilos from "./TablaDeAlumnos.module.css";

interface Props {
  pagina: PaginaDeAlumnos;
  buscar: string;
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

/** La inicial del apellido, sin tilde: «Á» y «A» van juntas. */
function inicial(alumno: Alumno): string {
  return alumno.apellido.normalize("NFD").charAt(0).toLocaleUpperCase("es");
}

/** La inicial, solo si este alumno es el primero con ella en la página. */
function letraNueva(alumnos: Alumno[], i: number): string {
  const actual = alumnos[i];
  if (actual === undefined) return "";
  const anterior = alumnos[i - 1];
  return anterior !== undefined && inicial(anterior) === inicial(actual) ? "" : inicial(actual);
}

export function TablaDeAlumnos({ pagina, buscar, puedeSumar, alIrA, alAbrir }: Props) {
  if (pagina.total === 0) return <Vacia buscar={buscar} puedeSumar={puedeSumar} />;
  return (
    <>
      <div className={estilos.marco}>
        <table className={estilos.tabla}>
          <thead>
            <tr>
              <td aria-hidden="true" />
              <th scope="col">Alumno</th>
              <th scope="col">Celular</th>
              <th scope="col">DNI</th>
              <th scope="col">Profe</th>
              <td aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {pagina.elementos.map((alumno, i) => (
              <FilaDeAlumno
                key={alumno.id}
                alumno={alumno}
                letra={letraNueva(pagina.elementos, i)}
                alAbrir={alAbrir}
              />
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion pagina={pagina} alIrA={alIrA} />
    </>
  );
}
