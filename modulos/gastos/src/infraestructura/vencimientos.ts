// Adaptador Drizzle de Para pagar (0028). Corre dentro de enContexto: RLS limita al centro y a las
// sedes visibles. El anterior de cada pendiente sale en la misma consulta.
import { pesos } from "@app/nucleo";
import type { Transaccion } from "@app/plataforma";
import { and, asc, count, eq, isNull, sql, sum } from "drizzle-orm";
import type { RepositorioVencimientos } from "../aplicacion/puertos.ts";
import { vencimientos } from "./esquema.ts";

const columnas = {
  id: vencimientos.id,
  sedeId: vencimientos.sedeId,
  concepto: vencimientos.concepto,
  monto: vencimientos.monto,
  venceEl: vencimientos.venceEl,
  categoria: vencimientos.categoria,
};

/**
 * El último del mismo concepto en la sede que venció antes, como JSON. Las columnas de afuera van
 * con el nombre de la tabla: adentro, la misma tabla se llama `previo`.
 */
const anterior = sql<{ monto: number; venceEl: string } | null>`(
  select json_build_object('monto', previo.monto, 'venceEl', previo.vence_el::text)
    from vencimientos previo
   where previo.sede_id = "vencimientos"."sede_id"
     and lower(previo.concepto) = lower("vencimientos"."concepto")
     and previo.vence_el < "vencimientos"."vence_el"
   order by previo.vence_el desc
   limit 1)`;

export function repositorioVencimientos(tx: Transaccion): RepositorioVencimientos {
  return {
    async cargar({ sedeId, concepto, monto, venceEl, categoria }, registro) {
      const [fila] = await tx
        .insert(vencimientos)
        .values({
          centroId: sql`app_centro_actual()`,
          sedeId,
          concepto,
          monto,
          venceEl,
          categoria,
          registradoPorTipo: registro.tipo,
          registradoPorId: registro.id,
          registradoEn: registro.en,
        })
        .returning({ id: vencimientos.id });
      if (fila === undefined) throw new Error("El vencimiento no devolvió su id.");
      return fila.id;
    },
    async vencimiento(id) {
      const [fila] = await tx
        .select({ ...columnas, gastoId: vencimientos.gastoId })
        .from(vencimientos)
        .where(eq(vencimientos.id, id))
        .for("update");
      return fila && { ...fila, anterior: null };
    },
    async marcarPagado(id, gastoId, en) {
      await tx
        .update(vencimientos)
        .set({ gastoId, pagadoEn: en })
        .where(and(eq(vencimientos.id, id), isNull(vencimientos.gastoId)));
    },
    pendientes: (filtro) => pendientes(tx, filtro),
  };
}

async function pendientes(
  tx: Transaccion,
  { sedeId, pagina, porPagina }: Parameters<RepositorioVencimientos["pendientes"]>[0],
): ReturnType<RepositorioVencimientos["pendientes"]> {
  const donde = and(eq(vencimientos.sedeId, sedeId), isNull(vencimientos.gastoId));
  const [filas, [totales]] = await Promise.all([
    tx
      .select({
        ...columnas,
        anterior,
      })
      .from(vencimientos)
      .where(donde)
      .orderBy(asc(vencimientos.venceEl), asc(vencimientos.concepto), asc(vencimientos.id))
      .limit(porPagina)
      .offset((pagina - 1) * porPagina),
    tx
      .select({ total: count(), aPagar: sum(vencimientos.monto).mapWith(Number) })
      .from(vencimientos)
      .where(donde),
  ]);
  const elementos = filas.map((fila) => ({
    ...fila,
    anterior:
      fila.anterior === null
        ? null
        : { monto: pesos(fila.anterior.monto), venceEl: fila.anterior.venceEl },
  }));
  return {
    pagina,
    porPagina,
    total: totales?.total ?? 0,
    elementos,
    aPagar: pesos(totales?.aPagar ?? 0),
  };
}
