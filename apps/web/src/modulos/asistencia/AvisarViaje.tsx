import { IconoAsistencia } from "./IconoAsistencia.tsx";
// El viaje (0022): avisa de una vez que un alumno no viene entre dos días. La API avisa cada fecha
// de su horario fijo en la sede que todavía no empezó y libera su lugar para recuperar. Se elige el
// alumno, después el período; al confirmar bien vuelve a empezar y dice cuántas clases avisó.
import { ausenciasAvisadas } from "@app/contratos";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { enviarYLeer } from "../../base/api.ts";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { BuscarAlumno } from "../../base/controles/BuscarAlumno.tsx";
import { Campo } from "../../base/controles/Campo.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { useMutacionDelOrigen } from "../../base/origen.ts";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./AvisarViaje.module.css";

interface Alumno {
  id: string;
  nombre: string;
}

export function AvisarViaje({ sede }: { sede: string }) {
  const avisar = usePermiso("asistencia.avisar");
  const [vuelta, empezarDeNuevo] = useState(0);
  const [listo, anotar] = useState<string>();
  if (!avisar) return null;
  return (
    <div className={estilos.accion}>
      <AccionEnHoja
        etiqueta="Avisar un viaje"
        icono={<IconoAsistencia tipo="viaje" texto="Avisar un viaje" />}
      >
        <Eleccion
          key={vuelta}
          sede={sede}
          alCambiar={() => {
            anotar(undefined);
          }}
          alConfirmar={(texto) => {
            anotar(texto);
            empezarDeNuevo((anterior) => anterior + 1);
          }}
        />
        {listo && <Aviso tono="ok">{listo}</Aviso>}
      </AccionEnHoja>
    </div>
  );
}

function Eleccion({
  sede,
  alCambiar,
  alConfirmar,
}: {
  sede: string;
  alCambiar: () => void;
  alConfirmar: (texto: string) => void;
}) {
  const [alumno, elegir] = useState<Alumno>();
  return (
    <>
      <BuscarAlumno
        alElegir={(elegido) => {
          elegir(elegido);
          alCambiar();
        }}
      />
      {alumno && <Periodo key={alumno.id} sede={sede} alumno={alumno} alConfirmar={alConfirmar} />}
    </>
  );
}

const clases = (avisos: number) => `${String(avisos)} ${avisos === 1 ? "clase" : "clases"}`;

function Periodo({
  sede,
  alumno,
  alConfirmar,
}: {
  sede: string;
  alumno: Alumno;
  alConfirmar: (texto: string) => void;
}) {
  const cliente = useQueryClient();
  const [desde, cambiarDesde] = useState("");
  const [hasta, cambiarHasta] = useState("");
  const guardar = useMutacionDelOrigen({
    mutationFn: (_: null, origen) =>
      enviarYLeer(
        "POST",
        `/asistencia/alumnos/${alumno.id}/ausencias`,
        ausenciasAvisadas,
        { sedeId: sede, desde, hasta },
        origen,
      ),
    onSuccess: async ({ avisos }) => {
      await cliente.invalidateQueries();
      alConfirmar(`Listo: ${alumno.nombre} no viene en ${clases(avisos)}.`);
    },
  });
  return (
    <form
      className={estilos.periodo}
      onSubmit={(evento) => {
        evento.preventDefault();
        if (!guardar.isPending) guardar.mutate(null);
      }}
    >
      <p className={estilos.quien}>{alumno.nombre}</p>
      <fieldset className={estilos.fechas} disabled={guardar.isPending}>
        <Campo etiqueta="Desde" tipo="date" valor={desde} alCambiar={cambiarDesde} />
        <Campo etiqueta="Hasta" tipo="date" valor={hasta} alCambiar={cambiarHasta} />
      </fieldset>
      {guardar.isError && <Aviso tono="error">{mensajeDe(guardar.error)}</Aviso>}
      <Boton tipo="submit" ocupado={guardar.isPending}>
        {guardar.isPending ? "Avisando…" : "Avisar viaje"}
      </Boton>
    </form>
  );
}
