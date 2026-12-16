import { Icono } from "../../base/estructura/Iconos.tsx";
import { BuscarAlumno } from "../../base/controles/BuscarAlumno.tsx";
import { paginaDeCuotas, pedidoDeCobro, type Cuota } from "@app/contratos";
import { useRef, useState } from "react";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { ListaRemota, pesos, Resultados } from "../../base/controles/ListaRemota.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { textoDelCiclo } from "../abonos/ciclo.ts";
import estilos from "./CobrarCuota.module.css";

export function CobrarCuota({ sede }: { sede: string }) {
  if (!usePuedeCobrar()) return null;
  return (
    <AccionEnHoja etiqueta="Cobrar cuota" principal icono={<Icono nombre="mas" />}>
      <ElegirAlumno sede={sede} />
    </AccionEnHoja>
  );
}
function ElegirAlumno({ sede }: { sede: string }) {
  const [alumno, elegir] = useState<{ id: string; nombre: string }>();
  return (
    <>
      <BuscarAlumno alElegir={elegir} />
      {alumno && <Cuotas key={alumno.id} alumno={alumno} sede={sede} />}
    </>
  );
}

function Cuotas({ alumno, sede }: { alumno: { id: string; nombre: string }; sede: string }) {
  return (
    <>
      <h3 className={estilos.subtitulo}>Cuotas de {alumno.nombre}</h3>
      <ListaRemota
        ruta={`/alumnos/${alumno.id}/cuotas`}
        esquema={paginaDeCuotas}
        mostrar={(datos, alIrA) => (
          <Resultados
            datos={datos}
            alIrA={alIrA}
            fila={(cuota) => (
              <li key={cuota.id}>
                {textoDelCiclo(cuota)} · {pesos.format(cuota.monto)} ·{" "}
                {cuota.pagadaEn ? "Pagada" : "Impaga"}
                {!cuota.pagadaEn && cuota.sedeId === sede && <Cobro cuota={cuota} />}
              </li>
            )}
          />
        )}
      />
    </>
  );
}

export function Cobro({ cuota, alGuardar }: { cuota: Pick<Cuota, "id">; alGuardar?: () => void }) {
  const claves = useRef(new Map<string, string>());
  return (
    <FormularioRemoto
      {...(alGuardar ? { alGuardar } : {})}
      ruta="/caja/cobros"
      metodo="POST"
      etiqueta="Registrar cobro"
      cuerpo={(datos) => {
        const valor = datos.get("medio");
        const medio = typeof valor === "string" ? valor : "";
        const claveIdempotencia = claves.current.get(medio) ?? crypto.randomUUID();
        claves.current.set(medio, claveIdempotencia);
        return pedidoDeCobro.parse({ cuotaId: cuota.id, medio, claveIdempotencia });
      }}
    >
      <label>
        Medio de pago
        <select name="medio" required defaultValue="">
          <option value="" disabled>
            Elegí un medio
          </option>
          <option value="efectivo">Efectivo</option>
          <option value="transferencia">Transferencia</option>
        </select>
      </label>
    </FormularioRemoto>
  );
}

function usePuedeCobrar() {
  const caja = usePermiso("caja.cobrar");
  const alumnos = usePermiso("personas.ver");
  const abonos = usePermiso("abonos.ver");
  return caja && alumnos && abonos;
}
