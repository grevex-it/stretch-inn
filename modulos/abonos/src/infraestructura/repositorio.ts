// El repositorio de los abonos: planes y precios, cuotas, y cuotas de toda una sede.
import { publicar, type Cola, type Transaccion } from "@app/plataforma";
import type { RepositorioAbonos } from "../aplicacion/puertos.ts";
import { EVENTO_ABONO_RENOVADO } from "../dominio/eventos.ts";
import { repositorioCuotas } from "./repositorio-cuotas.ts";
import { repositorioPlanes } from "./repositorio-planes.ts";
import { repositorioRenovacion } from "./repositorio-renovacion.ts";
import { repositorioSede } from "./repositorio-sede.ts";

/** Sin cola (tests que no miran eventos) no se publica nada; la API y el worker siempre la pasan. */
export function repositorioAbonos(tx: Transaccion, cola?: Cola): RepositorioAbonos {
  return {
    ...repositorioPlanes(tx),
    ...repositorioCuotas(tx),
    ...repositorioSede(tx),
    ...repositorioRenovacion(tx),
    async publicarAbonoRenovado(evento) {
      if (cola === undefined) return;
      await publicar(cola, tx, EVENTO_ABONO_RENOVADO, evento, {
        claveIdempotencia: evento.cuotaId,
      });
    },
  };
}
