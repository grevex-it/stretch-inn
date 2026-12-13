// Dar de baja o reactivar, dentro de la ficha (personas.dar-de-baja). La baja pide confirmación;
// reactivar, no. Al terminar, la ficha se cierra y la lista ya muestra el estado nuevo.
import type { Alumno } from "@app/contratos";
import { useState } from "react";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { useDarDeBaja, useReactivar } from "./consultas.ts";
import estilos from "./FichaDeAlumno.module.css";

function Confirmar(props: { alumno: Alumno; alResponder: (si: boolean) => void }) {
  return (
    <div className={estilos.zonaBaja}>
      <p className={estilos.pregunta}>
        ¿Dar de baja a {props.alumno.nombre} {props.alumno.apellido}? Deja de aparecer en la lista;
        podés reactivarlo cuando quieras.
      </p>
      <Boton
        alHacerClic={() => {
          props.alResponder(true);
        }}
      >
        Sí, dar de baja
      </Boton>
      <Boton
        variante="secundario"
        alHacerClic={() => {
          props.alResponder(false);
        }}
      >
        No, dejarlo
      </Boton>
    </div>
  );
}

export function BajaDelAlumno({ alumno, alTerminar }: { alumno: Alumno; alTerminar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const baja = useDarDeBaja();
  const reactivar = useReactivar();
  const ocupado = baja.isPending || reactivar.isPending;
  const error = mensajeDe(baja.error ?? reactivar.error);
  if (confirmando) {
    return (
      <Confirmar
        alumno={alumno}
        alResponder={(si) => {
          setConfirmando(false);
          if (si) baja.mutate(alumno.id, { onSuccess: alTerminar });
        }}
      />
    );
  }
  return (
    <div className={estilos.zonaBaja}>
      {alumno.activo ? (
        <Boton
          variante="secundario"
          deshabilitado={ocupado}
          alHacerClic={() => {
            setConfirmando(true);
          }}
        >
          Dar de baja
        </Boton>
      ) : (
        <Boton
          variante="secundario"
          deshabilitado={ocupado}
          alHacerClic={() => {
            reactivar.mutate(alumno.id, { onSuccess: alTerminar });
          }}
        >
          Reactivar
        </Boton>
      )}
      {error !== undefined && <Aviso tono="error">{error}</Aviso>}
    </div>
  );
}
