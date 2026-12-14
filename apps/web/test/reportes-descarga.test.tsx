// «Descargar reporte» (0028): baja el reporte del mes elegido como CSV para Excel (separado por
// «;», con BOM), una fila por dato y sede, con los montos en pesos enteros.
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

const HOY = "2026-12-14";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${HOY}T15:00:00.000Z`));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("descarga el reporte del mes como CSV", async () => {
  const parametros = new URLSearchParams({ desde: "2026-12-01", hasta: HOY, sedes: NORTE });
  servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["reportes.ver"] }),
    [`GET /api/reportes?${parametros}`]: {
      estado: 200,
      cuerpo: {
        caja: [
          {
            sedeId: NORTE,
            cobrado: 1_284_000,
            porMedio: { efectivo: 1_000_000 },
            pagos: 40,
            anulados: 1,
          },
        ],
        gastos: [{ sedeId: NORTE, gastado: 412_300, porCategoria: {}, gastos: 9, anulados: 0 }],
        cuotas: [
          {
            sedeId: NORTE,
            generadas: 86,
            generado: 2_500_000,
            impagas: 15,
            adeudado: 444_000,
            alumnosConDeuda: 15,
          },
        ],
        asistencia: [],
        ocupacion: [],
        alumnos: { altas: 4, bajas: 1, activos: 86 },
      },
    },
  });
  const archivos: Blob[] = [];
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: (blob: Blob) => {
      archivos.push(blob);
      return "blob:reporte";
    },
    revokeObjectURL: () => undefined,
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
  await usuario.click(await screen.findByRole("button", { name: "Descargar reporte" }));

  const [archivo] = archivos;
  if (!archivo) throw new Error("No se descargó nada.");
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const filas = new TextDecoder().decode(bytes).split("\r\n");
  expect(filas[0]).toBe("Sección;Sede;Dato;Valor");
  expect(filas).toContain("Alumnos;Todo el centro;Activos;86");
  expect(filas).toContain("Caja;Norte;Cobrado;1284000");
  expect(filas).toContain("Gastos;Norte;Gastado;412300");
  expect(filas).toContain("Cuotas;Norte;Adeudado;444000");
});
