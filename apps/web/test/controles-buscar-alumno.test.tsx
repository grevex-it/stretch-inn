// «Buscar alumno» espera a que se deje de tipear antes de pedirle a la API. Se prueba desde
// Caja > Cobrar cuota.
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { alumno, pagina } from "./alumnos-datos.ts";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const ANA = "00000000-0000-4000-8000-0000000000aa";

async function abrirBuscador() {
  const resultado = pagina([alumno(ANA, "Ana", "Pérez")]);
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["caja.ver", "caja.cobrar", "personas.ver", "abonos.ver"],
    }),
    "GET /api/alumnos?buscar=A&pagina=1": resultado,
    "GET /api/alumnos?buscar=An&pagina=1": resultado,
    "GET /api/alumnos?buscar=Ana&pagina=1": resultado,
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Finanzas" }));
  await usuario.click(await screen.findByRole("link", { name: "Caja" }));
  await usuario.click(await screen.findByRole("button", { name: "Cobrar cuota" }));
  const buscador = screen.getByRole("searchbox", { name: "Buscar alumno" });
  const busquedas = () =>
    servidor.pedidos.map((p) => p.clave).filter((c) => c.startsWith("GET /api/alumnos?buscar="));
  return { usuario, buscador, busquedas };
}

it("tipear «Ana» de corrido hace un solo pedido", async () => {
  const { usuario, buscador, busquedas } = await abrirBuscador();

  await usuario.type(buscador, "Ana");

  expect(await screen.findByRole("button", { name: "Ana Pérez" })).toBeDefined();
  expect(busquedas()).toEqual(["GET /api/alumnos?buscar=Ana&pagina=1"]);
});

it("al borrar la búsqueda los resultados se van en el momento", async () => {
  const { usuario, buscador } = await abrirBuscador();
  await usuario.type(buscador, "Ana");
  await screen.findByRole("button", { name: "Ana Pérez" });

  await usuario.clear(buscador);

  expect(screen.queryByRole("button", { name: "Ana Pérez" })).toBeNull();
});

it("mientras se sigue tipeando no se puede elegir un alumno de la búsqueda anterior", async () => {
  const { usuario, buscador } = await abrirBuscador();
  await usuario.type(buscador, "Ana");
  await screen.findByRole("button", { name: "Ana Pérez" });

  await usuario.type(buscador, "b");

  expect(screen.queryByRole("button", { name: "Ana Pérez" })).toBeNull();
});
