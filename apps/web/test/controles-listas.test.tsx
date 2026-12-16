// Las listas remotas mientras cargan o fallan. Se prueban desde Abonos, que lista los planes.
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { Puerta } from "../src/base/Puerta.tsx";
import { ListaRemota } from "../src/base/controles/ListaRemota.tsx";
import { crearClienteDeConsultas } from "../src/base/consultas.ts";
import { enCentro, montarPanel, NORTE, SUR } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const PLANES = "GET /api/abonos/planes?pagina=";
const SESION = enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["abonos.ver"] });

/** Una página de planes con un solo plan; con 51 en total hay dos páginas. */
function planes(pagina: number, nombre: string, total = 51) {
  const plan = {
    id: `00000000-0000-4000-8000-00000000000${String(pagina)}`,
    nombre,
    clases: 4,
    precio: 30_000,
    activo: true,
    version: 1,
    preciosDeSede: [],
  };
  return { estado: 200, cuerpo: { pagina, porPagina: 50, total, elementos: [plan] } };
}

async function abrirAbonos() {
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
  return usuario;
}

it("al paginar mantiene lo anterior a la vista, con «Actualizando…» y sin «Cargando…»", async () => {
  servidorFalso({
    "GET /api/sesion": SESION,
    [`${PLANES}1`]: planes(1, "Plan uno"),
    [`${PLANES}2`]: planes(2, "Plan dos"),
  });
  const soltar = retener(`${PLANES}2`);
  const usuario = await abrirAbonos();
  await screen.findByText("Plan uno");

  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));

  expect(screen.getByText("Plan uno")).toBeDefined();
  expect(screen.queryByText("Cargando…")).toBeNull();
  expect(screen.getByText("Actualizando…").getAttribute("role")).toBe("status");

  soltar();
  expect(await screen.findByText("Plan dos")).toBeDefined();
  expect(screen.queryByText("Plan uno")).toBeNull();
  expect(screen.queryByText("Actualizando…")).toBeNull();
});

// Lo anterior se conserva solo entre páginas de la misma lista: nunca se muestran datos de otra
// sede, otro centro u otra ruta como si fueran los pedidos.
it("al cambiar de sede no muestra lo de la sede anterior mientras carga", async () => {
  const sedes = [
    { id: NORTE, nombre: "Norte" },
    { id: SUR, nombre: "Sur" },
  ];
  const enSede = (sedeActiva: string) => enCentro(sedes, { permisos: ["abonos.ver"], sedeActiva });
  const servidor = servidorFalso({
    "GET /api/sesion": enSede(NORTE),
    [`${PLANES}1`]: planes(1, "Plan del norte", 1),
  });
  const usuario = await abrirAbonos();
  await screen.findByText("Plan del norte");
  servidor.responder("PUT /api/sesion/sede", () => {
    servidor.responder("GET /api/sesion", enSede(SUR));
    return { estado: 204 };
  });
  retener(`${PLANES}1`);

  await usuario.selectOptions(screen.getByRole("combobox", { name: "Sede" }), SUR);

  expect(await screen.findByText("Cargando…")).toBeDefined();
  expect(screen.queryByText("Plan del norte")).toBeNull();
});

it("al cambiar de ruta no muestra lo de la ruta anterior mientras carga", async () => {
  const nombres = z.object({ nombre: z.string() });
  servidorFalso({
    "GET /api/sesion": SESION,
    "GET /api/uno?pagina=1": { estado: 200, cuerpo: { nombre: "Lo de uno" } },
    "GET /api/dos?pagina=1": { estado: 200, cuerpo: { nombre: "Lo de dos" } },
  });
  retener("GET /api/dos?pagina=1");
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const lista = (ruta: string) => (
    <QueryClientProvider client={cliente}>
      <Puerta>
        <ListaRemota ruta={ruta} esquema={nombres} mostrar={(datos) => <p>{datos.nombre}</p>} />
      </Puerta>
    </QueryClientProvider>
  );
  const { rerender } = render(lista("/uno"));
  await screen.findByText("Lo de uno");

  rerender(lista("/dos"));

  expect(screen.getByText("Cargando…")).toBeDefined();
  expect(screen.queryByText("Lo de uno")).toBeNull();
});

it("si la API falla muestra su mensaje y «Reintentar»; al tocarlo aparecen los datos", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": SESION,
    [`${PLANES}1`]: {
      estado: 503,
      cuerpo: { error: { codigo: "temporal", mensaje: "Los planes no están disponibles." } },
    },
  });
  const usuario = await abrirAbonos();
  expect((await screen.findByRole("alert")).textContent).toBe("Los planes no están disponibles.");
  servidor.responder(`${PLANES}1`, planes(1, "Plan uno", 1));

  await usuario.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByText("Plan uno")).toBeDefined();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
});

const SIN_SERVICIO = {
  estado: 503,
  cuerpo: { error: { codigo: "temporal", mensaje: "No pudimos actualizar." } },
};

/** Una lista ya cargada, con algo escrito adentro, cuya recarga falla. */
async function conRecargaFallida() {
  const nombres = z.object({ nombre: z.string() });
  const bien = { estado: 200, cuerpo: { nombre: "Dato cargado" } };
  const servidor = servidorFalso({ "GET /api/sesion": SESION, "GET /api/uno?pagina=1": bien });
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const usuario = userEvent.setup();
  render(
    <QueryClientProvider client={cliente}>
      <Puerta>
        <ListaRemota
          ruta="/uno"
          esquema={nombres}
          mostrar={(datos) => (
            <label>
              {datos.nombre}
              <input />
            </label>
          )}
        />
      </Puerta>
    </QueryClientProvider>,
  );
  await usuario.type(await screen.findByLabelText("Dato cargado"), "a medio escribir");
  servidor.responder("GET /api/uno?pagina=1", SIN_SERVICIO);
  await act(() => cliente.invalidateQueries());
  await screen.findByRole("alert");
  return { servidor, usuario, bien };
}

it("si falla una recarga, los datos que había siguen a la vista con el motivo", async () => {
  await conRecargaFallida();

  expect(screen.getByRole("alert").textContent).toBe("No pudimos actualizar.");
  expect(screen.getByLabelText<HTMLInputElement>("Dato cargado").value).toBe("a medio escribir");
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeDefined();
});

it("mientras reintenta una recarga, el botón se ve ocupado y no pide dos veces", async () => {
  const { servidor, usuario, bien } = await conRecargaFallida();
  servidor.responder("GET /api/uno?pagina=1", bien);
  const soltar = retener("GET /api/uno?pagina=1");
  const pedidos = () => servidor.pedidos.filter((p) => p.clave === "GET /api/uno?pagina=1").length;
  const antes = pedidos();
  const boton = screen.getByRole<HTMLButtonElement>("button", { name: "Reintentar" });

  await usuario.click(boton);

  await vi.waitFor(() => {
    expect(boton.textContent).toBe("Reintentando…");
  });
  expect(boton.getAttribute("aria-busy")).toBe("true");
  expect(boton.disabled).toBe(true);
  await usuario.click(boton);
  expect(pedidos()).toBe(antes + 1);

  soltar();
  await vi.waitFor(() => {
    expect(screen.queryByRole("alert")).toBeNull();
  });
  expect(screen.queryByRole("button", { name: /Reintenta/ })).toBeNull();
});

it("mientras reintenta la primera carga, se ve «Cargando…» y no queda el botón activo", async () => {
  const servidor = servidorFalso({
    "GET /api/sesion": SESION,
    [`${PLANES}1`]: SIN_SERVICIO,
  });
  const usuario = await abrirAbonos();
  const boton = await screen.findByRole("button", { name: "Reintentar" });
  servidor.responder(`${PLANES}1`, planes(1, "Plan uno", 1));
  retener(`${PLANES}1`);

  await usuario.click(boton);

  expect(await screen.findByText("Cargando…")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
});
