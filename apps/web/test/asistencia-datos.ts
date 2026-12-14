// Datos de prueba de la pantalla Asistencia: respuestas de la API como las define @app/contratos.
import type { QueryClient } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { fechaLocal } from "../src/base/controles/ListaRemota.tsx";
import { pagina } from "./alumnos-datos.ts";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { servidorFalso, type Respuesta } from "./servidor-falso.ts";

const FECHA = "00000000-0000-4000-8000-0000000000f1";
const OTRA_FECHA = "00000000-0000-4000-8000-0000000000f2";
export const PLANILLA = `/api/asistencia/fechas/${FECHA}`;
export const TOMA = ["asistencia.tomar"];

type Estado = "presente" | "ausente" | null;

export function idDeAlumno(numero: number) {
  return `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`;
}

/** «Alumno 1», «Alumno 2», …, cada uno con el estado pedido. */
export function alumnos(cuantos: number, estado: Estado = null, desde = 1) {
  return Array.from({ length: cuantos }, (_, i) => ({
    alumnoId: idDeAlumno(desde + i),
    nombre: "Alumno",
    apellido: String(desde + i),
    activo: true,
    estado,
    avisoId: null,
  }));
}

function ocurrencia(id: string, nombre: string, dia: string, cancelada: boolean) {
  return {
    id,
    claseId: "00000000-0000-4000-8000-0000000000c1",
    nombre,
    cupo: 12,
    inscriptos: 10,
    fecha: dia,
    empiezaEn: "2026-12-02T21:30:00.000Z",
    terminaEn: "2026-12-02T22:30:00.000Z",
    cancelada,
    profeId: null,
    profe: null,
  };
}

export function planilla(
  elementos: ReturnType<typeof alumnos>,
  { pagina: numero = 1, porPagina = 50, total = elementos.length, cancelada = false } = {},
): Respuesta {
  const { id, claseId, nombre, cupo, fecha, empiezaEn, terminaEn } = ocurrencia(
    FECHA,
    "Stretching",
    "2026-12-02",
    cancelada,
  );
  return {
    estado: 200,
    cuerpo: {
      fecha: { id, claseId, sedeId: NORTE, nombre, cupo, fecha, empiezaEn, terminaEn, cancelada },
      alumnos: { pagina: numero, porPagina, total, elementos },
      recuperan: { pagina: numero, porPagina, total: 0, elementos: [] },
      lugares: 0,
    },
  };
}

export function rutaDeFechas(pagina = 1) {
  const desde = fechaLocal("America/Argentina/Buenos_Aires");
  return `/api/agenda/ocurrencias?sede=${NORTE}&desde=${desde}&pagina=${String(pagina)}`;
}

/** La sesión de quien usa Asistencia en la sede Norte; con `sesionId`, otra que entró después. */
export function sesionDeAsistencia(permisos: string[], sesionId?: string) {
  return enCentro([{ id: NORTE, nombre: "Norte" }], {
    permisos: ["asistencia.ver", "agenda.ver", ...permisos],
    ...(sesionId === undefined ? {} : { sesionId }),
  });
}

/** Panel en Asistencia, con dos fechas en la semana y la planilla de la primera. */
export async function abrirAsistencia(
  permisos: string[],
  respuesta: Respuesta,
  {
    cancelada = false,
    unaFechaPorPagina = false,
    cliente = undefined as QueryClient | undefined,
  } = {},
) {
  const fechas = [
    ocurrencia(FECHA, "Stretching", "2026-12-02", cancelada),
    ocurrencia(OTRA_FECHA, "Flexibilidad", "2026-12-03", false),
  ];
  const paginas = unaFechaPorPagina
    ? fechas.map((fecha, i) => ({
        estado: 200,
        cuerpo: { pagina: i + 1, porPagina: 1, total: 2, elementos: [fecha] },
      }))
    : [pagina(fechas)];
  const servidor = servidorFalso({
    "GET /api/sesion": sesionDeAsistencia(permisos),
    ...Object.fromEntries(paginas.map((cuerpo, i) => [`GET ${rutaDeFechas(i + 1)}`, cuerpo])),
    [`GET ${PLANILLA}?pagina=1`]: respuesta,
  });
  const usuario = montarPanel(cliente);
  await usuario.click(await screen.findByRole("link", { name: "Asistencia" }));
  await screen.findByText("Stretching");
  return { servidor, usuario };
}

export function tarjeta(nombreDeClase: string) {
  const li = screen.getByText(nombreDeClase, { selector: "strong" }).closest("li");
  if (!li) throw new Error(`Falta la tarjeta de ${nombreDeClase}.`);
  return li;
}

export function verPlanilla(nombreDeClase = "Stretching") {
  return within(tarjeta(nombreDeClase)).getByRole("button", { name: "Ver planilla" });
}

export async function fila(alumno: string) {
  const li = (await screen.findByText(alumno)).closest("li");
  if (!li) throw new Error(`Falta la fila de ${alumno}.`);
  return li;
}

export function opcion(li: HTMLElement, nombre: "Presente" | "Ausente") {
  return within(li).getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`^Marcar ${nombre.toLowerCase()} a `),
  });
}

/** El estado principal de la fila. Si falló el guardado, vuelve a mostrar el de la API. */
export function pastilla(li: HTMLElement) {
  const encontrada = li.querySelector<HTMLElement>(".estado");
  if (!encontrada) throw new Error("La fila no muestra su estado.");
  return encontrada;
}

export function marcaElegida(li: HTMLElement) {
  return [...li.querySelectorAll(".estado")].at(-1)?.textContent;
}

/** Desde acá, el PUT queda esperando hasta que el test decide qué responde. */
export function demorarElGuardado() {
  const servidor = globalThis.fetch;
  let soltar: (respuesta: Response) => void = () => undefined;
  const pedido = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method !== "PUT") return servidor(url, init);
    return new Promise<Response>((resolver) => {
      soltar = resolver;
    });
  });
  vi.stubGlobal("fetch", pedido);
  return {
    puts: () => pedido.mock.calls.filter(([, init]) => init?.method === "PUT").length,
    responder(estado: number, cuerpo?: unknown) {
      const texto = cuerpo === undefined ? null : JSON.stringify(cuerpo);
      soltar(new Response(texto, { status: estado }));
    },
  };
}
