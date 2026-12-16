import { IconoAsistencia } from "./IconoAsistencia.tsx";
import { AccionDeAlumno } from "../../base/controles/AccionDeAlumno.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { usePermiso } from "../../base/sesion.ts";

export function ReservarRecuperacion({ fecha }: { fecha: string }) {
  const recuperar = usePermiso("asistencia.recuperar");
  const buscar = usePermiso("personas.ver");
  if (!recuperar || !buscar) return null;
  return (
    <AccionDeAlumno
      ruta={`/asistencia/fechas/${fecha}/recuperaciones`}
      etiqueta="Reservar recuperación"
    />
  );
}

export function AvisoDeAusencia({
  fecha,
  alumnoId,
  avisoId,
  nombre,
}: {
  fecha: string;
  alumnoId: string;
  avisoId: string | null;
  nombre: string;
}) {
  const permitido = usePermiso("asistencia.avisar");
  if (!permitido) return null;
  const etiqueta = avisoId ? "Anular aviso de ausencia" : "Avisar ausencia";
  // Al confirmar se cierra la hoja (y con cada aviso o anulación se vuelve a armar): no queda
  // «Confirmar» listo para deshacer lo que se acaba de hacer. La fila ya dice si avisó.
  return (
    <AccionEnHoja
      key={avisoId ?? "sin-aviso"}
      etiqueta={etiqueta}
      icono={<IconoAsistencia tipo={avisoId ? "deshacer" : "aviso"} texto={etiqueta} />}
    >
      {(cerrar) => (
        <FormularioRemoto
          ruta={avisoId ? `/asistencia/avisos/${avisoId}` : `/asistencia/fechas/${fecha}/avisos`}
          metodo={avisoId ? "DELETE" : "POST"}
          etiqueta="Confirmar"
          cuerpo={() => (avisoId ? undefined : { alumnoId })}
          alGuardar={cerrar}
        >
          <strong>{nombre}</strong>
        </FormularioRemoto>
      )}
    </AccionEnHoja>
  );
}

export function AnularRecuperacion({
  id,
  alAnular,
  nombre,
}: {
  nombre: string;
  id: string;
  alAnular: () => void;
}) {
  const permitido = usePermiso("asistencia.recuperar");
  if (!permitido) return null;
  return (
    <AccionEnHoja
      etiqueta="Anular recuperación"
      icono={<IconoAsistencia tipo="anular" texto="Anular recuperación" />}
    >
      <FormularioRemoto
        ruta={`/asistencia/recuperaciones/${id}`}
        metodo="DELETE"
        etiqueta="Confirmar anulación"
        cuerpo={() => undefined}
        alGuardar={alAnular}
      >
        <strong>{nombre}</strong>
      </FormularioRemoto>
    </AccionEnHoja>
  );
}
