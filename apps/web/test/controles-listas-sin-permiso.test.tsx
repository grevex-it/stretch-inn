// Lo que la API rechaza (sin sesión, sin permiso, no existe) no queda a la vista: ni los datos que
// había ni sus acciones. Ante una falla pasajera se conservan.
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { Puerta } from "../src/base/Puerta.tsx";
import { ListaRemota } from "../src/base/controles/ListaRemota.tsx";
import { crearClienteDeConsultas } from "../src/base/consultas.ts";
import { enCentro, montarPanel, NORTE, SIN_SESION } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const UNO = "GET /api/uno?pagina=1";
const BIEN = { estado: 200, cuerpo: { nombre: "Dato cargado" } };
const PAGINA_2 = "GET /api/abonos/planes?pagina=2";

function falla(estado: number, mensaje: string) {
  return { estado, cuerpo: { error: { codigo: "falla", mensaje } } };
}

/** Una lista ya cargada, con un dato y una acción, cuya recarga falla con ese estado. */
async function conRecargaFallida(estado = 403, mensaje = "No tenés permiso.") {
  const nombres = z.object({ nombre: z.string() });
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }]),
    [UNO]: BIEN,
  });
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const usuario = userEvent.setup();
  render(
    <QueryClientProvider client={cliente}>
      <Puerta>
        <ListaRemota
          ruta="/uno"
          esquema={nombres}
          mostrar={(datos) => (
            <>
              <p>{datos.nombre}</p>
              <button type="button">Anular</button>
            </>
          )}
        />
      </Puerta>
    </QueryClientProvider>,
  );
  await screen.findByText("Dato cargado");
  servidor.responder(UNO, falla(estado, mensaje));
  await act(() => cliente.invalidateQueries());
  await screen.findByRole("alert");
  return { servidor, usuario };
}

it.each([
  [403, "No tenés permiso."],
  [404, "Esa clase no existe en la agenda."],
])("ante un %i no quedan los datos ni sus acciones", async (estado, mensaje) => {
  await conRecargaFallida(estado, mensaje);

  expect(screen.getByRole("alert").textContent).toBe(mensaje);
  expect(screen.queryByText("Dato cargado")).toBeNull();
  expect(screen.queryByRole("button", { name: "Anular" })).toBeNull();
});

/** Abonos con la primera de dos páginas a la vista, en el panel entero. */
async function conPrimeraPaginaDePlanes() {
  const plan = {
    id: "00000000-0000-4000-8000-000000000001",
    nombre: "Plan uno",
    clases: 4,
    precio: 30_000,
    activo: true,
    version: 1,
    preciosDeSede: [],
  };
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], { permisos: ["abonos.ver"] }),
    "GET /api/abonos/planes?pagina=1": {
      estado: 200,
      cuerpo: { pagina: 1, porPagina: 50, total: 51, elementos: [plan] },
    },
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Configuración" }));
  await screen.findByText("Plan uno");
  return { servidor, usuario };
}

// El 401 lo resuelve el panel: la sesión terminó y se vuelve al login.
it("ante un 401 no queda la lista: se vuelve al login", async () => {
  const { servidor, usuario } = await conPrimeraPaginaDePlanes();
  servidor.responder(PAGINA_2, SIN_SESION);
  servidor.responder("GET /api/sesion", SIN_SESION);

  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));

  expect(await screen.findByLabelText("Email")).toBeDefined();
  expect(screen.queryByText("Plan uno")).toBeNull();
});

// Lo denegado tampoco se guarda: no vuelve con otra falla ni mientras se pide de nuevo.
it("después de un 403, otra falla no trae de vuelta lo denegado", async () => {
  const { servidor, usuario } = await conRecargaFallida();
  servidor.responder(UNO, falla(503, "No pudimos actualizar."));

  await usuario.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByText("No pudimos actualizar.")).toBeDefined();
  expect(screen.queryByText("Dato cargado")).toBeNull();
  expect(screen.queryByRole("button", { name: "Anular" })).toBeNull();
});

it("con un 403 en otra página, reintentar no vuelve a mostrar la anterior", async () => {
  const { servidor, usuario } = await conPrimeraPaginaDePlanes();
  servidor.responder(PAGINA_2, falla(403, "No tenés permiso."));
  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  await screen.findByRole("alert");
  retener(PAGINA_2);

  await usuario.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByText("Cargando…")).toBeDefined();
  expect(screen.queryByText("Plan uno")).toBeNull();
});

// 408 y 429 son pasajeros: la API no rechazó nada, así que se conserva como ante un 503.
it.each([408, 429])("ante un %i los datos siguen a la vista", async (estado) => {
  await conRecargaFallida(estado, "Probá de nuevo en un rato.");

  expect(screen.getByRole("alert").textContent).toBe("Probá de nuevo en un rato.");
  expect(screen.getByText("Dato cargado")).toBeDefined();
});

/**
 * La página 1 se está recargando (va a responder `vieja`) cuando la API rechaza la 2. Devuelve cómo
 * soltar aquella respuesta, que llega después del rechazo. Con `copias`, la misma lista varias veces.
 */
async function conPrimeraEnCurso(vieja: ReturnType<typeof falla> | typeof BIEN, copias = 1) {
  const nombres = z.object({ nombre: z.string() });
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }]),
    [UNO]: BIEN,
    "GET /api/uno?pagina=2": falla(403, "No tenés permiso."),
  });
  const cliente = crearClienteDeConsultas({ reintentar: false });
  const usuario = userEvent.setup();
  const lista = (copia: number) => (
    <ListaRemota
      key={copia}
      ruta="/uno"
      esquema={nombres}
      mostrar={(datos, alIrA) => (
        <>
          <p>{datos.nombre}</p>
          <button
            type="button"
            onClick={() => {
              alIrA(2);
            }}
          >
            Otra página
          </button>
        </>
      )}
    />
  );
  render(
    <QueryClientProvider client={cliente}>
      <Puerta>{Array.from({ length: copias }, (_, copia) => lista(copia))}</Puerta>
    </QueryClientProvider>,
  );
  await vi.waitFor(() => {
    expect(screen.getAllByText("Dato cargado")).toHaveLength(copias);
  });
  servidor.responder(UNO, vieja);
  const soltar = retener(UNO);
  const pedidosDeLaPrimera = () => servidor.pedidos.filter((p) => p.clave === UNO).length;
  const antes = pedidosDeLaPrimera();
  void cliente.invalidateQueries();
  await vi.waitFor(() => {
    expect(pedidosDeLaPrimera()).toBe(antes + 1);
  });
  // Cambia de página la última copia; las demás siguen en la 1.
  const [boton] = screen.getAllByRole("button", { name: "Otra página" }).reverse();
  if (boton === undefined) throw new Error("No hay ninguna lista.");
  await usuario.click(boton);
  await screen.findAllByRole("alert");
  const llegaLaVieja = () =>
    act(async () => {
      soltar();
      await new Promise((listo) => setTimeout(listo, 0));
    });
  return { usuario, llegaLaVieja };
}

it("un pedido anterior que llega después del rechazo no repone lo olvidado", async () => {
  const { usuario, llegaLaVieja } = await conPrimeraEnCurso(BIEN);
  await llegaLaVieja();
  retener("GET /api/uno?pagina=2");

  await usuario.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByText("Cargando…")).toBeDefined();
  expect(screen.queryByText("Dato cargado")).toBeNull();
});

it("si el pedido anterior también se rechaza tarde, el motivo y «Reintentar» siguen", async () => {
  const { llegaLaVieja } = await conPrimeraEnCurso(falla(403, "No tenés permiso."));

  await llegaLaVieja();

  expect(screen.queryByText("Cargando…")).toBeNull();
  expect(screen.getByRole("alert").textContent).toBe("No tenés permiso.");
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeDefined();
});

it("otra copia de la lista tampoco recupera lo olvidado: muestra el motivo", async () => {
  const { llegaLaVieja } = await conPrimeraEnCurso(BIEN, 2);

  await llegaLaVieja();

  expect(screen.queryByText("Dato cargado")).toBeNull();
  expect(screen.queryByText("Cargando…")).toBeNull();
  expect(screen.getAllByRole("alert").map((aviso) => aviso.textContent)).toEqual([
    "No tenés permiso.",
    "No tenés permiso.",
  ]);
});
