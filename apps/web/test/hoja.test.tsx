// AccionEnHoja: un botón que abre su contenido en una hoja (abajo en el celular, ventana en la
// compu), como en las apps conocidas. Se cierra con «Cerrar», con Escape o desde el contenido, y
// el foco vuelve al botón.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { AccionEnHoja } from "../src/base/controles/Hoja.tsx";

afterEach(() => {
  cleanup();
});

function montar() {
  render(
    <AccionEnHoja etiqueta="Nuevo plan" principal>
      {(cerrar) => (
        <>
          <p>Contenido del formulario</p>
          <button type="button" onClick={cerrar}>
            Listo
          </button>
        </>
      )}
    </AccionEnHoja>,
  );
  return screen.getByRole("button", { name: "Nuevo plan" });
}

describe("AccionEnHoja", () => {
  it("abre la hoja con su título y el contenido", async () => {
    const usuario = userEvent.setup();
    const boton = montar();
    expect(boton.getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.queryByText("Contenido del formulario")).toBeNull();

    await usuario.click(boton);

    const hoja = screen.getByRole("dialog", { name: "Nuevo plan" });
    expect(hoja.textContent).toContain("Contenido del formulario");
  });

  it("se cierra con «Cerrar» y el foco vuelve al botón", async () => {
    const usuario = userEvent.setup();
    const boton = montar();
    await usuario.click(boton);

    await usuario.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(boton);
  });

  it("se cierra con Escape y desde el contenido", async () => {
    const usuario = userEvent.setup();
    const boton = montar();
    await usuario.click(boton);
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();

    await usuario.click(boton);
    await usuario.click(screen.getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
