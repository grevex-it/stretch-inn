import { diaDeCaja, paginaDeGastos } from "@app/contratos";
import { useState } from "react";
import { Boton } from "../../base/controles/Boton.tsx";
import { FiltrosCaja, type Filtro } from "./FiltrosCaja.tsx";
import { fechaLocal, ListaRemota, pesos } from "../../base/controles/ListaRemota.tsx";
import { usePermiso, useSesion } from "../../base/sesion.ts";
import estilos from "./Caja.module.css";
import { CobrarCuota } from "./CobrarCuota.tsx";
import { MovimientosDeCaja } from "./MovimientosDeCaja.tsx";
import { TotalesDeCaja } from "./TotalesDeCaja.tsx";

export function Caja() {
  const permitido = usePermiso("caja.ver");
  const { data } = useSesion();
  const centro = data?.centroActivo;
  return (
    <section className={estilos.caja} aria-labelledby="titulo-caja">
      {(!permitido || !centro || centro.sedeActiva === "todas") && <Titulo />}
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
      <input
        type="date"
        aria-label="Día de caja"
        value={dia}
        onChange={(ev) => {
          if (ev.target.value) alCambiar(ev.target.value);
        }}
      />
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
  const [filtros, cambiar] = useState<Filtro>({ texto: "", tipo: "" });
  const ruta = `/caja/pagos?sede=${sede}&dia=${dia}`;
  return (
    <>
      <div className={estilos.encabezado}>
        <Titulo />
        <ElegirDia dia={dia} alCambiar={cambiarDia} />
        <div className={estilos.herramientas}>
          <FiltrosCaja filtros={filtros} cambiar={cambiar} />
          <CobrarCuota sede={sede} />
        </div>
      </div>
      {dia && (
        <ListaRemota
          key={ruta}
          ruta={ruta}
          esquema={diaDeCaja}
          mostrar={(datos, alIrA) => (
            <>
              <TotalesDeCaja
                datos={datos}
                filtrado={Boolean(filtros.texto.trim() || filtros.tipo)}
              />
              <Balance sede={sede} dia={dia} cobrado={datos.cobrado} />
              <MovimientosDeCaja {...{ datos, alIrA, zona, ruta, filtros }} />
            </>
          )}
        />
      )}
    </>
  );
}

function Titulo() {
  return (
    <h1 id="titulo-caja" className={estilos.titulo}>
      Caja del día
    </h1>
  );
}

function Balance({ sede, dia, cobrado }: { sede: string; dia: string; cobrado: number }) {
  const permitido = usePermiso("gastos.ver");
  if (!permitido) return null;
  const ruta = `/gastos?sede=${sede}&desde=${dia}&hasta=${dia}`;
  return (
    <ListaRemota
      key={ruta}
      ruta={ruta}
      esquema={paginaDeGastos}
      mostrar={(datos) => (
        <div className={estilos.balance}>
          <span>
            Gastos del día <strong>{pesos.format(datos.gastado)}</strong>
          </span>
          <span title="Total cobrado menos los gastos registrados en el día">
            Saldo del día <strong>{pesos.format(cobrado - datos.gastado)}</strong>
          </span>
        </div>
      )}
    />
  );
}
