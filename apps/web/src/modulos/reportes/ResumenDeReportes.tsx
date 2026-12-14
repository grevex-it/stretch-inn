// El resumen del mes (0028): una tarjeta por tema que trae el reporte, que abre la pestaña del tema,
// y debajo los paneles Deudores y Ocupación por horario, cada uno con su permiso y una sede.
import type { Reporte } from "@app/contratos";
import { Icono } from "./iconos.tsx";
import { PanelDeDeudores } from "./PanelDeDeudores.tsx";
import { PanelDeOcupacion } from "./PanelDeOcupacion.tsx";
import paneles from "./Paneles.module.css";
import estilos from "./Reportes.module.css";
import { tarjetasDe, type Tarjeta } from "./tarjetas.tsx";

function Barra({ parte, total }: NonNullable<Tarjeta["barra"]>) {
  const ancho = total === 0 ? 100 : Math.round((parte / total) * 100);
  return (
    <span className={estilos.barraDeCuotas} aria-hidden="true">
      <span className={estilos.alDia} style={{ inlineSize: `${String(ancho)}%` }} />
    </span>
  );
}

function Numero({ tarjeta, irA }: { tarjeta: Tarjeta; irA: (pestana: string) => void }) {
  const clase = tarjeta.destacada ? `${estilos.numero} ${estilos.destacada}` : estilos.numero;
  return (
    <button
      type="button"
      className={clase}
      aria-label={`${tarjeta.nombre}: ver reporte`}
      onClick={() => {
        irA(tarjeta.pestana);
      }}
    >
      <span className={estilos.nombreDelNumero}>
        <Icono nombre={tarjeta.icono} />
        {tarjeta.nombre}
      </span>{" "}
      <span className={estilos.filaDelValor}>
        <span className={estilos.valor}>{tarjeta.valor}</span>
        {tarjeta.falta && (
          <>
            {" "}
            <span className={estilos.falta}>{tarjeta.falta}</span>
          </>
        )}
      </span>{" "}
      {tarjeta.barra && <Barra {...tarjeta.barra} />}
      <span className={estilos.detalleDelNumero}>{tarjeta.detalle}</span>
    </button>
  );
}

interface Propiedades {
  datos: Reporte;
  sede: string;
  hoy: string;
  irA: (pestana: string) => void;
}

export function ResumenDeReportes({ datos, sede, hoy, irA }: Propiedades) {
  const tarjetas = tarjetasDe(datos);
  return (
    <>
      {tarjetas.length === 0 ? (
        <p>No tenés permisos para consultar datos en las sedes elegidas.</p>
      ) : (
        <div className={estilos.numeros}>
          {tarjetas.map((t) => (
            <Numero key={t.nombre} tarjeta={t} irA={irA} />
          ))}
        </div>
      )}
      <div className={paneles.paneles}>
        <PanelDeDeudores sede={sede} hoy={hoy} irA={irA} />
        <PanelDeOcupacion sede={sede} irA={irA} />
      </div>
    </>
  );
}
