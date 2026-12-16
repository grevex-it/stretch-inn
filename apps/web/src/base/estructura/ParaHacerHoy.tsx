// «Para hacer hoy» (0028): «Cobrar hoy», las cuotas sin pagar de quienes vienen hoy (abonos.ver) y lo que hay que pagar
// (gastos.ver), cada una en una fila que se despliega. La que no se puede ver no aparece.
import type { PaginaDeImpagas, PaginaParaPagar } from "@app/contratos";
import { comoViene, diaYMes } from "../../modulos/gastos/index.ts";
import { pesos } from "../controles/ListaRemota.tsx";
import estilos from "./AlumnosDeHoy.module.css";
import { FilaDesplegable } from "./FilaDesplegable.tsx";
import { icono, PLATA, VENCE } from "./iconos-de-hoy.tsx";

/** «3 alumnos vienen a clase y deben», contando alumnos y no cuotas (de la página). */
function quienesDeben(cuotas: PaginaDeImpagas): string {
  if (cuotas.total === 0) return "Nadie que viene hoy debe";
  const alumnos = new Set(cuotas.elementos.map((c) => c.alumnoId)).size;
  return alumnos === 1
    ? "1 alumno viene a clase y debe"
    : `${String(alumnos)} alumnos vienen a clase y deben`;
}

function CobrarHoy({ cuotas }: { cuotas: PaginaDeImpagas }) {
  return (
    <FilaDesplegable
      titulo="Cobrar hoy"
      detalle={quienesDeben(cuotas)}
      cantidad={pesos.format(cuotas.adeudado)}
      renglones={cuotas.elementos.map((cuota) => ({
        id: cuota.id,
        principal: cuota.alumno
          ? `${cuota.alumno.apellido}, ${cuota.alumno.nombre}`
          : "Alumno que ya no está",
        secundario: `${pesos.format(cuota.monto)} · desde el ${cuota.desde.split("-").reverse().join("/")}`,
      }))}
      tono="cobro"
      icono={icono(PLATA)}
    />
  );
}

/** «2 vencimientos · el agua aumentó»: avisa del primero que viene más caro que el anterior. */
function resumen(vencimientos: PaginaParaPagar): string {
  const cantidad =
    vencimientos.total === 1 ? "1 vencimiento" : `${String(vencimientos.total)} vencimientos`;
  const subio = vencimientos.elementos.find(
    (v) => v.anterior !== null && v.monto > v.anterior.monto,
  );
  return subio ? `${cantidad} · el ${subio.concepto.toLowerCase()} aumentó` : cantidad;
}

function ParaPagar({ vencimientos }: { vencimientos: PaginaParaPagar }) {
  return (
    <FilaDesplegable
      titulo="Para pagar"
      detalle={resumen(vencimientos)}
      cantidad={pesos.format(vencimientos.aPagar)}
      renglones={vencimientos.elementos.map((v) => {
        const comparacion = comoViene(v.monto, v.anterior);
        return {
          id: v.id,
          principal: `${v.concepto} · ${pesos.format(v.monto)}`,
          secundario: `vence ${diaYMes(v.venceEl)}${comparacion ? ` · ${comparacion}` : ""}`,
        };
      })}
      tono="pago"
      icono={icono(VENCE)}
    />
  );
}

export function ParaHacerHoy({
  cuotas,
  vencimientos,
}: {
  cuotas: PaginaDeImpagas | undefined;
  vencimientos: PaginaParaPagar | undefined;
}) {
  const conVencimientos = vencimientos !== undefined && vencimientos.total > 0;
  if (cuotas === undefined && !conVencimientos) return null;
  return (
    <section className={estilos.bloque} aria-labelledby="para-hacer-hoy">
      <h2 id="para-hacer-hoy">Para hacer hoy</h2>
      <div className={estilos.tarjeta}>
        {cuotas && <CobrarHoy cuotas={cuotas} />}
        {conVencimientos && <ParaPagar vencimientos={vencimientos} />}
      </div>
    </section>
  );
}
