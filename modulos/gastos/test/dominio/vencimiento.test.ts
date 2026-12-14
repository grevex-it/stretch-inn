// Las reglas de un vencimiento (0028), sin base.
import { describe, expect, it } from "vitest";
import { limpiarVencimiento } from "../../src/dominio/vencimiento.ts";

const AGUA = { concepto: " Agua ", monto: 14_100, venceEl: "2026-12-15", categoria: "servicios" };

describe("limpiarVencimiento", () => {
  it("recorta el concepto y deja el resto como vino", () => {
    expect(limpiarVencimiento(AGUA)).toEqual({ ok: true, valor: { ...AGUA, concepto: "Agua" } });
  });

  it.each([
    [{ concepto: "  " }, "concepto-vacio"],
    [{ concepto: "x".repeat(101) }, "concepto-largo"],
    [{ monto: 0 }, "monto-invalido"],
    [{ monto: 10.5 }, "monto-invalido"],
    [{ venceEl: "2026-02-30" }, "fecha-invalida"],
    [{ categoria: "viajes" }, "categoria-invalida"],
  ])("rechaza %o con %s", (cambio, codigo) => {
    expect(limpiarVencimiento({ ...AGUA, ...cambio })).toMatchObject({
      ok: false,
      error: { codigo },
    });
  });
});
