// Reportes como el diseño (0028): se elige el mes con flechas, las pestañas son las del diseño y
// Balance trae la serie de los últimos seis meses (ingresos, gastos y resultado de cada uno).
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso, type Respuesta } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const HOY = fechaLocal("America/Argentina/Buenos_Aires");

/** El mes `atras` meses antes del actual: su primer día y el último (o hoy, si es el actual). */
function mes(atras: number) {
  const [anio = 0, numero = 1] = HOY.split("-").map(Number);
  const primero = new Date(Date.UTC(anio, numero - 1 - atras, 1));
  const ultimo = new Date(Date.UTC(anio, numero - atras, 0));
  const desde = primero.toISOString().slice(0, 10);
  const hasta = atras === 0 ? HOY : ultimo.toISOString().slice(0, 10);
  return { desde, hasta, primero };
}

function ruta(atras: number) {
  const { desde, hasta } = mes(atras);
  return `GET /api/reportes?${new URLSearchParams({ desde, hasta, sedes: NORTE }).toString()}`;
}

function reporte(cobrado: number, gastado: number): Respuesta {
  return {
    estado: 200,
    cuerpo: {
      caja: [{ sedeId: NORTE, cobrado, porMedio: { efectivo: cobrado }, pagos: 1, anulados: 0 }],
      gastos: [
        { sedeId: NORTE, gastado, porCategoria: { otros: gastado }, gastos: 1, anulados: 0 },
      ],
      cuotas: [
        { sedeId: NORTE, generadas: 3, generado: 90, impagas: 1, adeudado: 30, alumnosConDeuda: 1 },
      ],
      asistencia: [
        {
          sedeId: NORTE,
          fechas: 4,
          canceladas: 0,
          presentes: 10,
          ausentes: 2,
          avisos: 1,
          recuperaciones: 1,
        },
      ],
      ocupacion: [],
      alumnos: { altas: 2, bajas: 1, activos: 40 },
    },
  };
}

function montar() {
  const rutas: Record<string, Respuesta> = {
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["reportes.ver"] }),
  };
  for (let atras = 0; atras < 7; atras++) rutas[ruta(atras)] = reporte(1_000 + atras, 100);
  const servidor = servidorFalso(rutas);
  return { servidor, usuario: montarPanel() };
}

const nombreDelMes = (fecha: Date) => {
  const texto = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace(" de ", " ");
};

describe("Reportes como el diseño", () => {
  it("las pestañas son las del diseño", async () => {
    const { usuario } = montar();
    await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
    const pestanas = await screen.findByRole("tablist", { name: "Secciones de reportes" });
    expect(
      within(pestanas)
        .getAllByRole("tab")
        .map((p) => p.textContent),
    ).toEqual(["Resumen", "Finanzas", "Alumnos"]);
  });

  it("el mes se elige con flechas: el anterior entero, y no hay mes siguiente al actual", async () => {
    const { usuario, servidor } = montar();
    await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
    expect(await screen.findByText(nombreDelMes(mes(0).primero))).toBeDefined();
    const siguiente = screen.getByRole("button", { name: "Mes siguiente" });
    expect(siguiente.hasAttribute("disabled")).toBe(true);
    await usuario.click(screen.getByRole("button", { name: "Mes anterior" }));
    expect(await screen.findByText(nombreDelMes(mes(1).primero))).toBeDefined();
    expect(servidor.pedidos.some((p) => p.clave === ruta(1))).toBe(true);
    expect(siguiente.hasAttribute("disabled")).toBe(false);
  });

  it("compara con el mes anterior y abre asistencia y evolución desde Alumnos", async () => {
    const { usuario } = montar();
    await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
    const ingresos = await screen.findByRole("button", { name: "Ingresos: ver reporte" });
    await within(ingresos).findByText(/-\$\s1 vs/);
    await usuario.click(screen.getByRole("tab", { name: "Alumnos" }));
    const indicadores = screen.getByRole("group", { name: "Alumnos del centro" });
    expect(within(indicadores).getByText("Activos al cierre").nextElementSibling?.textContent).toBe(
      "40",
    );
    expect(screen.getByRole("region", { name: "Asistencia por sede" })).toBeDefined();
    const tabla = await screen.findByRole("table", { name: "Alumnos por mes" });
    expect(within(tabla).getAllByRole("row")).toHaveLength(7);
    expect(screen.getByText("Presentes").nextElementSibling?.textContent).toBe("10");
  });
  it("Finanzas muestra ingresos, gastos y resultado de los últimos seis meses", async () => {
    const { usuario } = montar();
    await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
    await usuario.click(await screen.findByRole("tab", { name: "Finanzas" }));
    const tabla = await screen.findByRole("table", { name: "Ingresos y gastos por mes" });
    const filas = within(tabla).getAllByRole("row").slice(1);
    expect(filas).toHaveLength(6);
    // La última fila es el mes actual: 1.000 de ingresos, 100 de gastos, 900 de resultado.
    const actual = within(filas[5] ?? tabla)
      .getAllByRole("cell")
      .map((c) => c.textContent);
    expect(actual.join(" ").replace(/\s/g, " ")).toMatch(/\$ 1\.000 .*\$ 100 .*\$ 900/);
  });

  it("el resumen son tarjetas que llevan a su pestaña, como en el diseño", async () => {
    const { usuario } = montar();
    await usuario.click(await screen.findByRole("link", { name: "Reportes" }));
    const resumen = await screen.findByRole("tabpanel", { name: "Resumen" });
    const tarjeta = (nombre: string) =>
      within(resumen).getByRole("button", { name: `${nombre}: ver reporte` });
    expect(tarjeta("Alumnos activos").textContent).toContain("40");
    expect(tarjeta("Alumnos activos").textContent).toContain("2 nuevos este mes");
    // Al día: los activos menos los que deben alguna cuota, de cualquier mes.
    expect(tarjeta("Cuotas al día").textContent.replace(/\s+/g, " ")).toMatch(/39 1 debe/);
    expect(tarjeta("Resultado").textContent.replace(/\s/g, " ")).toContain("$ 900");
    expect(tarjeta("Recuperaciones").textContent).toContain("1");
    await usuario.click(tarjeta("Resultado"));
    expect(screen.getByRole("tab", { name: "Finanzas" }).getAttribute("aria-selected")).toBe(
      "true",
    );
  });
});
