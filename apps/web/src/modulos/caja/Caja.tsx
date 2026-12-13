// Caja del día (0028): el total en una tarjeta, los movimientos en una tabla y flechas para pasar
// de día. Cobrar una cuota queda arriba, en su desplegable.
import { diaDeCaja } from "@app/contratos";
import { useState } from "react";
import { Boton } from "../../base/controles/Boton.tsx";
import { Campo } from "../../base/controles/Campo.tsx";
import { fechaLocal, ListaRemota, pesos } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Caja.module.css";
import { CobrarCuota } from "./CobrarCuota.tsx";
import { MovimientosDeCaja } from "./MovimientosDeCaja.tsx";

export function Caja() {
  const permitido = usePermiso("caja.ver");
  const { data } = useSesion();
  const centro = data?.centroActivo;
  return (
    <section className={estilos.caja} aria-labelledby="titulo-caja">
      <div className={estilos.encabezado}>
        <h1 id="titulo-caja" className={estilos.titulo}>
          Caja del día
        </h1>
        {permitido && centro && centro.sedeActiva !== "todas" && (
          <CobrarCuota sede={centro.sedeActiva} />
        )}
      </div>
      {permitido && centro ? (
        centro.sedeActiva === "todas" ? (
          <p>Elegí una sede en la barra para consultar su caja.</p>
        ) : (
          <Pagos
            key={centro.id + centro.sedeActiva}
            sede={centro.sedeActiva}
            zona={centro.zonaHoraria}
          />
        )
      ) : (
        <p>No tenés acceso a Caja.</p>
      )}
    </section>
  );
}

/** Suma días a una fecha AAAA-MM-DD, sin pasar por la zona del navegador. */
function moverDia(dia: string, dias: number): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

function ElegirDia({ dia, alCambiar }: { dia: string; alCambiar: (dia: string) => void }) {
  return (
    <div className={estilos.dia}>
      <Boton
        variante="secundario"
        etiqueta="Día anterior"
        alHacerClic={() => {
          alCambiar(moverDia(dia, -1));
        }}
      >
        ‹
      </Boton>
      <Campo etiqueta="Día de caja" tipo="date" valor={dia} alCambiar={alCambiar} />
      <Boton
        variante="secundario"
        etiqueta="Día siguiente"
        alHacerClic={() => {
          alCambiar(moverDia(dia, 1));
        }}
      >
        ›
      </Boton>
    </div>
  );
}

function Pagos({ sede, zona }: { sede: string; zona: string }) {
  const [dia, cambiarDia] = useState(() => fechaLocal(zona));
  const ruta = `/caja/pagos?sede=${sede}&dia=${dia}`;
  return (
    <>
      <ElegirDia dia={dia} alCambiar={cambiarDia} />
      {dia && (
        <ListaRemota
          key={ruta}
          ruta={ruta}
          esquema={diaDeCaja}
          mostrar={(datos, alIrA) => (
            <>
              <section className={estilos.total} aria-labelledby="total-cobrado">
                <h2 id="total-cobrado">Total cobrado</h2>
                <p className={estilos.monto}>{pesos.format(datos.cobrado)}</p>
                <p className={estilos.detalle}>Sin contar los anulados.</p>
              </section>
              <MovimientosDeCaja datos={datos} alIrA={alIrA} zona={zona} />
            </>
          )}
        />
      )}
    </>
  );
}
