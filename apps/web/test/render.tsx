// Monta el panel entero, como en el navegador, con un fetch falso.
import { createMemoryHistory } from "@tanstack/react-router";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { Aplicacion } from "../src/base/Aplicacion.tsx";
import { crearClienteDeConsultas } from "../src/base/consultas.ts";

// Sin los globals de Vitest, Testing Library no desmonta solo entre tests.
afterEach(() => {
  cleanup();
});

/** El cliente se pasa cuando el test necesita contarle algo al panel sin pasar por la red. */
export function montarPanel(
  clienteDeConsultas = crearClienteDeConsultas({ reintentar: false }),
  ruta = "/",
) {
  const usuario = userEvent.setup();
  render(
    <Aplicacion
      clienteDeConsultas={clienteDeConsultas}
      historial={createMemoryHistory({ initialEntries: [ruta] })}
    />,
  );
  return usuario;
}

export const CENTRO = "0b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f60";
export const OTRO_CENTRO = "1b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f61";
export const NORTE = "2b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f62";
export const SUR = "3b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f63";
/** Fijo: si cambiara en cada pedido, cualquier relectura parecería que entraron de nuevo. */
export const SESION = "7b0f3a3e-6a8f-4f58-9a43-1b2c3d4e5f67";

interface Cambios {
  centroId?: string;
  sedeActiva?: string;
  sedeCambiada?: boolean;
  centros?: number;
  permisos?: string[];
  sesionId?: string;
}

const CENTROS = [
  { id: CENTRO, nombre: "Centro Uno" },
  { id: OTRO_CENTRO, nombre: "Centro Dos" },
] as const;

function activoEn(sedes: { id: string; nombre: string }[], cambios: Cambios) {
  const centro = CENTROS.find((c) => c.id === cambios.centroId) ?? CENTROS[0];
  const porDefecto = sedes.length > 1 ? "todas" : (sedes[0]?.id ?? "");
  return {
    ...centro,
    sedeActiva: cambios.sedeActiva ?? porDefecto,
    sedes,
    sedeCambiada: cambios.sedeCambiada ?? false,
    permisos: cambios.permisos ?? [],
    zonaHoraria: "America/Argentina/Buenos_Aires",
    usuario: "Admin Prueba",
  };
}

/** Estado de una sesión trabajando en el centro, con las sedes indicadas. */
export function enCentro(sedes: { id: string; nombre: string }[], cambios: Cambios = {}) {
  return {
    estado: 200,
    cuerpo: {
      sesionId: cambios.sesionId ?? SESION,
      debeCambiarClave: false,
      centros: CENTROS.slice(0, cambios.centros ?? 1),
      centroActivo: activoEn(sedes, cambios),
    },
  };
}

export const SIN_SESION = {
  estado: 401,
  cuerpo: { error: { codigo: "sin-sesion", mensaje: "Tu sesión terminó. Volvé a entrar." } },
};
