// Los formularios que guardan contra la API: lo que se ve mientras guardan. Se prueban desde
// Asistencia > Reglas de recuperación de la sede.
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { Puerta } from "../src/base/Puerta.tsx";
import { useConsultaDelOrigen } from "../src/base/origen.ts";
import { consultar } from "../src/base/api.ts";
import { FormularioRemoto } from "../src/base/controles/FormularioRemoto.tsx";
import { crearClienteDeConsultas } from "../src/base/consultas.ts";
import { enCentro, montarPanel, NORTE } from "./render.tsx";
import { retener } from "./retener.ts";
import { servidorFalso } from "./servidor-falso.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const REGLAS = `/api/asistencia/sedes/${NORTE}/reglas`;

async function abrirReglas() {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }], {
      permisos: ["asistencia.ver", "agenda.ver", "asistencia.configurar"],
    }),
    [`GET ${REGLAS}`]: {
      estado: 200,
      cuerpo: { anticipacionMinutos: 0, maximoPorAbono: 4, sinAbono: false },
    },
    [`PUT ${REGLAS}`]: { estado: 204 },
  });
  const soltar = retener(`PUT ${REGLAS}`);
  const usuario = montarPanel();
  await usuario.click(await screen.findByRole("link", { name: "Asistencia" }));
  await usuario.click(await screen.findByText("Reglas de recuperación de la sede"));
  const boton = await screen.findByRole<HTMLButtonElement>("button", { name: "Guardar reglas" });
  const formulario = boton.closest("form");
  if (formulario === null) throw new Error("El botón no está en un formulario.");
  const guardados = () => servidor.pedidos.filter((p) => p.clave === `PUT ${REGLAS}`).length;
  return { usuario, boton, formulario, guardados, soltar };
}

it("mientras guarda dice «Guardando…», se anuncia ocupado y no manda un segundo envío", async () => {
  const { usuario, boton, formulario, guardados, soltar } = await abrirReglas();

  await usuario.click(boton);

  await vi.waitFor(() => {
    expect(boton.textContent).toBe("Guardando…");
  });
  expect(boton.getAttribute("aria-busy")).toBe("true");
  await usuario.click(boton);
  fireEvent.submit(formulario);
  expect(guardados()).toBe(1);

  soltar();
  expect(await screen.findByText("Cambios guardados.")).toBeDefined();
  expect(boton.textContent).toBe("Guardar reglas");
  expect(boton.hasAttribute("aria-busy")).toBe(false);
  expect(guardados()).toBe(1);
});

it("dos envíos seguidos, antes de redibujar, mandan un solo pedido", async () => {
  const { formulario, guardados, soltar } = await abrirReglas();

  fireEvent.submit(formulario);
  fireEvent.submit(formulario);
  soltar();

  expect(await screen.findByText("Cambios guardados.")).toBeDefined();
  expect(guardados()).toBe(1);
});

function Dato({ nombre }: { nombre: string }) {
  const { data } = useConsultaDelOrigen({
    queryKey: [nombre],
    queryFn: (origen) => consultar(`/${nombre}`, z.string(), origen),
  });
  return <p>{data}</p>;
}

/** Dos datos en pantalla y un formulario que guarda; devuelve cuántas veces se pidió cada uno. */
async function guardarCon(invalida?: string[][]) {
  const servidor = servidorFalso({
    "GET /api/sesion": enCentro([{ id: NORTE, nombre: "Norte" }]),
    "GET /api/uno": { estado: 200, cuerpo: "Dato uno" },
    "GET /api/dos": { estado: 200, cuerpo: "Dato dos" },
    "POST /api/algo": { estado: 204 },
  });
  const usuario = userEvent.setup();
  render(
    <QueryClientProvider client={crearClienteDeConsultas({ reintentar: false })}>
      <Puerta>
        <Dato nombre="uno" />
        <Dato nombre="dos" />
        <FormularioRemoto
          ruta="/algo"
          metodo="POST"
          cuerpo={() => undefined}
          {...(invalida && { invalida })}
        />
      </Puerta>
    </QueryClientProvider>,
  );
  await screen.findByText("Dato uno");
  await screen.findByText("Dato dos");
  await usuario.click(screen.getByRole("button", { name: "Guardar" }));
  await screen.findByText("Cambios guardados.");
  const pedidos = (nombre: string) =>
    servidor.pedidos.filter((p) => p.clave === `GET /api/${nombre}`).length;
  return { uno: pedidos("uno"), dos: pedidos("dos") };
}

it("con «invalida», después de guardar vuelve a pedir solo esas claves", async () => {
  expect(await guardarCon([["uno"]])).toEqual({ uno: 2, dos: 1 });
});

it("sin «invalida», después de guardar vuelve a pedir todo", async () => {
  expect(await guardarCon()).toEqual({ uno: 2, dos: 2 });
});
