// Contratos de la asistencia: la planilla de una fecha y las marcas que se guardan.
import { describe, expect, it } from "vitest";
import {
  ausenciasAvisadas,
  avisoHecho,
  diaDeAsistencia,
  grillaDeHamacas,
  pedidoDeAsistencia,
  pedidoDeAusencias,
  pedidoDeAviso,
  pedidoDeRecuperacion,
  planillaDeAsistencia,
  recuperacionHecha,
  reglasDeRecuperacion,
} from "../src/index.ts";

const UUID = "7b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f67";

describe("avisos de ausencia", () => {
  it("el aviso lleva el alumno; la respuesta, el id con que se anula", () => {
    expect(pedidoDeAviso.parse({ alumnoId: UUID })).toEqual({ alumnoId: UUID });
    expect(pedidoDeAviso.safeParse({ alumnoId: "ana" }).error?.issues[0]?.message).toBe(
      "Ese alumno no existe.",
    );
    expect(avisoHecho.parse({ id: UUID })).toEqual({ id: UUID });
  });

  it("las reglas de recuperación de una sede: minutos y máximo enteros, y si se puede sin abono", () => {
    const reglas = { anticipacionMinutos: 60, maximoPorAbono: 2, sinAbono: false };
    expect(reglasDeRecuperacion.parse(reglas)).toEqual(reglas);
    expect(reglasDeRecuperacion.safeParse({ ...reglas, maximoPorAbono: -1 }).success).toBe(false);
    expect(
      reglasDeRecuperacion.safeParse({ ...reglas, anticipacionMinutos: 1.5 }).error?.issues[0]
        ?.message,
    ).toBe("La anticipación va en minutos enteros, de 0 a una semana.");
  });
});

describe("pedidoDeAsistencia", () => {
  it("lleva de 1 a 100 marcas con presente o ausente", () => {
    const pedido = { marcas: [{ alumnoId: UUID, estado: "presente" }] };
    expect(pedidoDeAsistencia.parse(pedido)).toEqual(pedido);
    const vacio = pedidoDeAsistencia.safeParse({ marcas: [] });
    expect(vacio.error?.issues[0]?.message).toBe("Marcá al menos un alumno.");
    const muchas = Array.from({ length: 101 }, () => ({ alumnoId: UUID, estado: "ausente" }));
    expect(pedidoDeAsistencia.safeParse({ marcas: muchas }).success).toBe(false);
    const raro = pedidoDeAsistencia.safeParse({ marcas: [{ alumnoId: UUID, estado: "tarde" }] });
    expect(raro.error?.issues[0]?.message).toBe("Cada alumno va presente o ausente.");
  });
});

describe("planillaDeAsistencia", () => {
  it("trae la fecha y una página de alumnos, con el estado null si no se marcó", () => {
    const planilla = {
      fecha: {
        id: UUID,
        claseId: UUID,
        sedeId: UUID,
        nombre: "Stretching",
        cupo: 12,
        fecha: "2026-11-09",
        empiezaEn: "2026-11-09T21:30:00.000Z",
        terminaEn: "2026-11-09T22:30:00.000Z",
        cancelada: false,
      },
      alumnos: {
        pagina: 1,
        porPagina: 50,
        total: 1,
        elementos: [
          {
            alumnoId: UUID,
            nombre: "Ana",
            apellido: "Pérez",
            activo: true,
            estado: null,
            avisoId: UUID,
          },
        ],
      },
      recuperan: { pagina: 1, porPagina: 50, total: 0, elementos: [] },
      lugares: 1,
    };
    expect(planillaDeAsistencia.parse(planilla)).toEqual(planilla);
  });
});

describe("recuperaciones", () => {
  it("la reserva lleva el alumno; la respuesta, el id con que se anula", () => {
    expect(pedidoDeRecuperacion.parse({ alumnoId: UUID })).toEqual({ alumnoId: UUID });
    expect(pedidoDeRecuperacion.safeParse({}).success).toBe(false);
    expect(recuperacionHecha.parse({ id: UUID })).toEqual({ id: UUID });
  });
});

describe("ausencias por período (viaje, 0022)", () => {
  it("la sede y dos días; la respuesta, cuántos avisos hizo", () => {
    const periodo = { sedeId: UUID, desde: "2026-12-01", hasta: "2026-12-20" };
    expect(pedidoDeAusencias.parse(periodo)).toEqual(periodo);
    expect(pedidoDeAusencias.safeParse({ ...periodo, hasta: "20/12/2026" }).success).toBe(false);
    expect(ausenciasAvisadas.parse({ avisos: 3 })).toEqual({ avisos: 3 });
  });
});

describe("diaDeAsistencia", () => {
  const UNO = "0b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f61";
  const quien = { alumnoId: UNO, nombre: "Julia", apellido: "Duarte", fechaId: UNO };
  it("quien falta por un viaje trae su último día; si no, null", () => {
    const dia = {
      faltan: {
        total: 2,
        elementos: [
          { ...quien, viajeHasta: "2026-12-14" },
          { ...quien, viajeHasta: null },
        ],
      },
      recuperan: { total: 0, elementos: [] },
    };
    expect(diaDeAsistencia.parse(dia)).toEqual(dia);
    const sinDato = { ...dia, faltan: { total: 1, elementos: [quien] } };
    expect(diaDeAsistencia.safeParse(sinDato).success).toBe(false);
  });
});

describe("grillaDeHamacas", () => {
  const UNO = "0b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f61";
  it("cada clase con su cupo y sus lugares: viene, avisó o recupera", () => {
    const grilla = {
      clases: [
        {
          fechaId: UNO,
          nombre: "Hamacas",
          cupo: 10,
          empiezaEn: "2026-12-14T21:00:00.000Z",
          terminaEn: "2026-12-14T22:00:00.000Z",
          cancelada: false,
          lugares: [
            { alumnoId: UNO, nombre: "Julia", apellido: "Duarte", estado: "aviso" },
            { alumnoId: UNO, nombre: "Ana", apellido: "Pérez", estado: "recupera" },
          ],
        },
      ],
    };
    expect(grillaDeHamacas.parse(grilla)).toEqual(grilla);
    const otro = structuredClone(grilla);
    (otro.clases[0]?.lugares[0] as { estado: string }).estado = "presente";
    expect(grillaDeHamacas.safeParse(otro).success).toBe(false);
  });
});
