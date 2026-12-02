// Quién puede ver la planilla: nada de una sesión que terminó pasa a la siguiente, y si la API
// niega el acceso no quedan nombres ni controles de antes.
import { focusManager } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  abrirAsistencia,
  alumnos,
  demorarElGuardado,
  fila,
  opcion,
  pastilla,
  PLANILLA,
  planilla,
  TOMA,
  verPlanilla,
} from "./asistencia-datos.ts";
import { SIN_SESION } from "./render.tsx";

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.unstubAllGlobals();
});

const GET = `GET ${PLANILLA}?pagina=1`;
const ALGO_FALLO = "Algo falló. Probá de nuevo en un rato.";

/** Que terminen los pedidos y avisos que quedaron en vuelo. */
const asentar = () => act(() => new Promise<void>((listo) => setTimeout(listo, 50)));

function volverALaPestana() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

/** Con un guardado en vuelo. */
async function guardandoUnaMarca() {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await usuario.click(verPlanilla());
  await usuario.click(opcion(await fila("Alumno 1"), "Presente"));
  const api = demorarElGuardado();
  await usuario.click(screen.getByRole("button", { name: "Guardar planilla" }));
  return { servidor, usuario, api };
}

/** Desde el login, otra persona del mismo centro y sede entra al panel. */
async function entraOtraPersona(
  usuario: UserEvent,
  servidor: Awaited<ReturnType<typeof abrirAsistencia>>["servidor"],
) {
  servidor.responder("POST /api/sesion", { estado: 204 });
  await usuario.type(await screen.findByLabelText("Email"), "otra@centro.com");
  await usuario.type(screen.getByLabelText("Contraseña"), "una clave larga");
  await usuario.click(screen.getByRole("button", { name: "Entrar" }));
  await screen.findByText("Stretching");
}

it("si el guardado responde 401, la planilla no vuelve a la caché", async () => {
  const { servidor, usuario, api } = await guardandoUnaMarca();
  api.responder(401, SIN_SESION.cuerpo);
  await screen.findByLabelText("Email");

  await entraOtraPersona(usuario, servidor);
  // Sin respuesta de la API, lo único que podría verse es lo que haya quedado en la caché.
  servidor.responder(GET, { estado: 500 });
  await usuario.click(verPlanilla());

  expect(await screen.findByText(ALGO_FALLO)).toBeDefined();
  expect(screen.queryByText("Alumno 1")).toBeNull();
});

it.each([
  { final: "falla", estado: 409 },
  { final: "termina bien", estado: 204 },
])(
  "un guardado de la sesión anterior que $final no toca la planilla de quien entra después",
  async ({ estado }) => {
    const { servidor, usuario, api } = await guardandoUnaMarca();
    servidor.responder("DELETE /api/sesion", { estado: 204 });
    await usuario.click(screen.getByRole("button", { name: "Salir" }));
    await entraOtraPersona(usuario, servidor);
    servidor.responder(GET, planilla(alumnos(1, "ausente")));
    await usuario.click(verPlanilla());
    expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");

    servidor.responder(GET, { estado: 500 });
    api.responder(estado);
    await asentar();

    expect(pastilla(await fila("Alumno 1")).textContent).toBe("Ausente");
  },
);

it.each([403, 404])("con un %i no quedan nombres ni controles de antes", async (estado) => {
  const { servidor, usuario } = await abrirAsistencia(TOMA, planilla(alumnos(1)));
  await usuario.click(verPlanilla());
  await fila("Alumno 1");

  const mensaje = "No tenés permiso para ver esta fecha.";
  servidor.responder(GET, { estado, cuerpo: { error: { codigo: "sin-acceso", mensaje } } });
  volverALaPestana();

  expect(await screen.findByText(mensaje)).toBeDefined();
  expect(screen.queryByText("Alumno 1")).toBeNull();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByRole("button", { name: "Guardar planilla" })).toBeNull();

  // Un corte posterior no revive lo que ya se negó.
  servidor.responder(GET, { estado: 500 });
  volverALaPestana();
  await asentar();
  expect(screen.queryByText("Alumno 1")).toBeNull();
});

it("un 403 en otra página olvida también las que ya se habían visto", async () => {
  const uno = planilla(alumnos(1), { porPagina: 1, total: 2 });
  const { servidor, usuario } = await abrirAsistencia(TOMA, uno);
  await usuario.click(verPlanilla());
  await fila("Alumno 1");
  const mensaje = "No tenés permiso para ver esta fecha.";
  servidor.responder(`GET ${PLANILLA}?pagina=2`, {
    estado: 403,
    cuerpo: { error: { codigo: "sin-acceso", mensaje } },
  });
  await usuario.click(screen.getByRole("button", { name: "Siguiente" }));
  await screen.findByText(mensaje);

  await usuario.click(verPlanilla("Flexibilidad"));
  servidor.responder(GET, { estado: 500 });
  await usuario.click(verPlanilla("Stretching"));
  await asentar();

  expect(screen.queryByText("Alumno 1")).toBeNull();
});
