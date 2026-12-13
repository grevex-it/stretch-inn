// Mientras carga una lista: filas grises con la forma de lo que viene, como en las apps conocidas
// (Instagram, LinkedIn), en vez de un texto suelto. Para quien usa lector de pantalla, «Cargando…».
import estilos from "./Esqueleto.module.css";

export function Esqueleto({ filas = 3 }: { filas?: number }) {
  return (
    <div role="status" className={estilos.esqueleto}>
      <span className={estilos.oculto}>Cargando…</span>
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className={estilos.fila} aria-hidden="true">
          <span className={estilos.circulo} />
          <span className={estilos.lineas}>
            <span className={estilos.linea} />
            <span className={estilos.lineaCorta} />
          </span>
        </div>
      ))}
    </div>
  );
}
