// Elegir un día con flechas o con el calendario. Lo usan Asistencia y Hamacas.
import { Boton } from "../../base/controles/Boton.tsx";
import { Campo } from "../../base/controles/Campo.tsx";
import estilos from "./ElegirDia.module.css";

/** Suma días a una fecha AAAA-MM-DD, sin pasar por la zona del navegador. */
const moverDia = (dia: string, dias: number) =>
  new Date(Date.parse(`${dia}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

export function ElegirDia({ dia, alCambiar }: { dia: string; alCambiar: (dia: string) => void }) {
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
      <Campo etiqueta="Día" tipo="date" valor={dia} alCambiar={alCambiar} />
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
