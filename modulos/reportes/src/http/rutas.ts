import { pedidoDeReporte } from "@app/contratos";
import { contextoDe, type Base } from "@app/plataforma";
import type { FastifyPluginCallback } from "fastify";
import { z } from "zod";
import { consultarReporte } from "../datos/reporte.ts";

export function rutasDeReportes(base: Base): FastifyPluginCallback {
  return (app, _opciones, listo) => {
    app.get("/reportes", { config: { permiso: "reportes.ver" } }, async (pedido, respuesta) => {
      const datos = pedidoDeReporte.safeParse(pedido.query);
      if (!datos.success)
        return respuesta.code(400).send({
          error: {
            codigo: "pedido-invalido",
            mensaje: datos.error.issues[0]?.message ?? "Revisá el período.",
          },
        });
      const sedes = datos.data.sedes.split(",");
      if (sedes.length > 100 || sedes.some((sede) => !z.uuid().safeParse(sede).success))
        return respuesta
          .code(400)
          .send({ error: { codigo: "pedido-invalido", mensaje: "Revisá las sedes." } });
      return consultarReporte(base, contextoDe(pedido), { ...datos.data, sedes });
    });
    listo();
  };
}
