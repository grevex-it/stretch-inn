import { IconoAsistencia } from "./IconoAsistencia.tsx";
// Las reglas de recuperación de la sede (0020): anticipación para anotarse, máximo por abono y si
// se puede recuperar sin abono vigente. Se cambian con asistencia.configurar.
import { useConsultaDelOrigen } from "../../base/origen.ts";
import { reglasDeRecuperacion, type ReglasDeRecuperacion } from "@app/contratos";
import { consultar } from "../../base/api.ts";
import { Aviso, mensajeDe } from "../../base/controles/Aviso.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { usePermiso } from "../../base/sesion.ts";
import estilos from "./ReglasDeLaSede.module.css";

export function ReglasDeLaSede({ sede }: { sede: string }) {
  const configurar = usePermiso("asistencia.configurar");
  if (!configurar) return null;
  return (
    // Un ajuste, no la acción de la pantalla: con su ancho, no a lo ancho de la grilla.
    <div className={estilos.ajuste}>
      <AccionEnHoja
        etiqueta="Reglas de recuperación de la sede"
        icono={<IconoAsistencia tipo="reglas" texto="Reglas de recuperación de la sede" />}
      >
        <Reglas sede={sede} />
      </AccionEnHoja>
    </div>
  );
}

function Reglas({ sede }: { sede: string }) {
  const ruta = `/asistencia/sedes/${sede}/reglas`;
  const consulta = useConsultaDelOrigen({
    queryKey: [ruta],
    queryFn: (origen) => consultar(ruta, reglasDeRecuperacion, origen),
  });
  if (consulta.isPending) return <p role="status">Cargando…</p>;
  if (consulta.isError) return <Aviso tono="error">{mensajeDe(consulta.error)}</Aviso>;
  return <Formulario ruta={ruta} reglas={consulta.data} />;
}

function Formulario({ ruta, reglas }: { ruta: string; reglas: ReglasDeRecuperacion }) {
  return (
    <FormularioRemoto
      ruta={ruta}
      metodo="PUT"
      etiqueta="Guardar reglas"
      cuerpo={(datos) =>
        reglasDeRecuperacion.parse({
          anticipacionMinutos: Number(datos.get("anticipacion")),
          maximoPorAbono: Number(datos.get("maximo")),
          sinAbono: datos.get("sinAbono") === "si",
        })
      }
    >
      <Numero
        etiqueta="Anticipación para anotarse a recuperar (minutos antes de la clase)"
        nombre="anticipacion"
        maximo={10_080}
        valor={reglas.anticipacionMinutos}
      />
      <Numero
        etiqueta="Máximo de recuperaciones por abono"
        nombre="maximo"
        maximo={100}
        valor={reglas.maximoPorAbono}
      />
      <label className={estilos.sinAbono}>
        <input
          className={estilos.casilla}
          name="sinAbono"
          type="checkbox"
          value="si"
          defaultChecked={reglas.sinAbono}
        />
        Puede recuperar sin abono vigente
      </label>
    </FormularioRemoto>
  );
}

function Numero(props: { etiqueta: string; nombre: string; maximo: number; valor: number }) {
  return (
    <label>
      {props.etiqueta}
      <input
        className={estilos.numero}
        name={props.nombre}
        type="number"
        min={0}
        max={props.maximo}
        required
        defaultValue={props.valor}
      />
    </label>
  );
}
