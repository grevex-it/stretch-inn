// Un alumno de la lista, como en el diseño (0028): la fila entera se toca y abre su ficha, como
// un contacto en el teléfono. La letra marca dónde empieza cada inicial del apellido.
import type { Alumno } from "@app/contratos";
import estilos from "./FilaDeAlumno.module.css";
import { iniciales } from "./ResumenDeAlumno.tsx";

interface Props {
  alumno: Alumno;
  /** La inicial, solo en el primer alumno con esa inicial; si no, vacío. */
  letra: string;
  /** Abre la ficha del alumno. */
  alAbrir: (alumno: Alumno) => void;
}

function Trazo({ d, tamano = 16 }: { d: string; tamano?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

function Celular({ numero }: { numero: string | null }) {
  if (numero === null) {
    return (
      <span className={estilos.falta} title="Falta el celular">
        <Trazo d="M12 8v4m0 4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z" tamano={14} />
        Falta
      </span>
    );
  }
  return (
    <span className={estilos.celular}>
      <Trazo d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 16h2" />
      {numero}
    </span>
  );
}

function Profe({ nombre }: { nombre: string | null }) {
  if (nombre === null) return <span className={estilos.vacio}>—</span>;
  return (
    <span className={estilos.profe}>
      <span className={estilos.punto} aria-hidden="true">
        {iniciales(nombre)}
      </span>
      {nombre}
    </span>
  );
}

export function FilaDeAlumno({ alumno, letra, alAbrir }: Props) {
  const nombre = `${alumno.nombre} ${alumno.apellido}`;
  return (
    <tr className={letra === "" ? estilos.fila : `${estilos.fila} ${estilos.primera}`}>
      <td className={estilos.letra} aria-hidden="true">
        {letra}
      </td>
      <th scope="row" className={estilos.nombre}>
        <span className={estilos.iniciales} aria-hidden="true">
          {iniciales(alumno.nombre, alumno.apellido)}
        </span>
        <span className={estilos.texto}>
          {alumno.apellido}, {alumno.nombre}
        </span>
        {!alumno.activo && <span className={estilos.baja}>De baja</span>}
        <button
          type="button"
          className={estilos.abrir}
          aria-label={`Abrir la ficha de ${nombre}`}
          onClick={() => {
            alAbrir(alumno);
          }}
        />
      </th>
      <td data-etiqueta="Celular">
        <Celular numero={alumno.telefono} />
      </td>
      <td className={estilos.numero} data-etiqueta="DNI">
        {alumno.documento ?? <span className={estilos.vacio}>—</span>}
      </td>
      <td data-etiqueta="Profe">
        <Profe nombre={alumno.profeNombre} />
      </td>
      <td className={estilos.flecha} aria-hidden="true">
        <Trazo d="m9 18 6-6-6-6" tamano={18} />
      </td>
    </tr>
  );
}
