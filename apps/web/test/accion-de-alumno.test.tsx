// AccionDeAlumno (buscar un alumno y confirmar): al confirmar bien vuelve a empezar, sin búsqueda
// ni alumno elegido, para no dejar «Confirmar» listo para repetir, y avisa con quién se hizo. Si la
// API lo rechaza, queda como estaba, con el motivo. Se prueba desde Agenda > Inscribir alumno.
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { alumno, pagina } from "./alumnos-datos.ts";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso, type Respuesta } from "./servidor-falso.ts";

// «Ver inscriptos» es de la lista de clases, la vista de celular y tablet.
beforeEach(() => {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta.includes("max-width"),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const CLASE = "00000000-0000-4000-8000-0000000000c1";
const ANA = "00000000-0000-4000-8000-0000000000aa";
const INSCRIPTOS = `/api/agenda/clases/${CLASE}/inscriptos`;

const clase = {
  id: CLASE,
  sedeId: NORTE,
  nombre: "Stretching",
  dia: 1,
  hora: "18:30",
  duracionMinutos: 60,
  cupo: 10,
  profeId: null,
  inscriptos: 0,
  activa: true,
  version: 1,
};

async function abrirInscriptos(alInscribir: Respuesta = { estado: 201, cuerpo: { id: ANA } }) {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["agenda.ver", "agenda.inscribir", "personas.ver"],
    }),
    [`GET /api/agenda/clases?sede=${NORTE}&pagina=1`]: pagina([clase]),
    [`GET ${INSCRIPTOS}?pagina=1`]: pagina([]),
    "GET /api/alumnos?buscar=Ana&pagina=1": pagina([alumno(ANA, "Ana", "Pérez")]),
    [`POST ${INSCRIPTOS}`]: alInscribir,
  });
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("button", { name: "Más" }));
  await usuario.click(await screen.findByRole("link", { name: "Agenda" }));
  await usuario.click(await screen.findByRole("button", { name: "Ver inscriptos" }));
  return { servidor, usuario };
}

async function elegirAna(usuario: Awaited<ReturnType<typeof abrirInscriptos>>["usuario"]) {
  await usuario.click(await screen.findByRole("button", { name: "Inscribir alumno" }));
  // Se completa en una hoja, que queda abierta para seguir con otro alumno.
  expect(screen.getByRole("dialog", { name: "Inscribir alumno" })).toBeDefined();
  await usuario.type(screen.getByRole("searchbox", { name: "Buscar alumno" }), "Ana");
  await usuario.click(await screen.findByRole("button", { name: "Ana Pérez" }));
}

it("después de confirmar bien limpia la búsqueda y el alumno elegido y avisa", async () => {
  const { servidor, usuario } = await abrirInscriptos();
  await elegirAna(usuario);
  await usuario.click(screen.getByRole("button", { name: "Confirmar" }));

  expect(await screen.findByText("Listo: Ana Pérez.")).toBeDefined();
  expect(servidor.pedidos.filter((p) => p.clave === `POST ${INSCRIPTOS}`)).toHaveLength(1);
  expect(servidor.pedidos.find((p) => p.clave === `POST ${INSCRIPTOS}`)?.cuerpo).toEqual({
    alumnoId: ANA,
  });
  const buscador = screen.getByRole("searchbox", { name: "Buscar alumno" });
  expect(buscador).toHaveProperty("value", "");
  expect(screen.queryByRole("button", { name: "Confirmar" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Ana Pérez" })).toBeNull();
});

it("si la API rechaza la inscripción, deja al alumno elegido y muestra el motivo", async () => {
  const { usuario } = await abrirInscriptos({
    estado: 409,
    cuerpo: { error: { codigo: "cupo-completo", mensaje: "La clase no tiene lugar." } },
  });
  await elegirAna(usuario);
  await usuario.click(screen.getByRole("button", { name: "Confirmar" }));

  expect(await screen.findByText("La clase no tiene lugar.")).toBeDefined();
  expect(screen.getByRole("button", { name: "Confirmar" })).toBeDefined();
  const buscador = screen.getByRole("searchbox", { name: "Buscar alumno" });
  expect(buscador).toHaveProperty("value", "Ana");
});
