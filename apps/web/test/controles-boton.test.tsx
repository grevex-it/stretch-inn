// El botón común: deshabilitado no es lo mismo que ocupado, y deja anunciar si abre o si está
// elegido.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Boton } from "../src/base/controles/Boton.tsx";

afterEach(() => {
  cleanup();
});

const boton = () => screen.getByRole<HTMLButtonElement>("button");

it("ocupado no deja tocarlo y lo anuncia", () => {
  render(<Boton ocupado>Guardando…</Boton>);
  expect(boton().disabled).toBe(true);
  expect(boton().getAttribute("aria-busy")).toBe("true");
});

it("deshabilitado no deja tocarlo, pero no se anuncia como ocupado", () => {
  render(<Boton deshabilitado>Anterior</Boton>);
  expect(boton().disabled).toBe(true);
  expect(boton().hasAttribute("aria-busy")).toBe(false);
});

it("deja pasar aria-expanded y aria-pressed", () => {
  render(
    <Boton aria-expanded={false} aria-pressed>
      Ver
    </Boton>,
  );
  expect(boton().getAttribute("aria-expanded")).toBe("false");
  expect(boton().getAttribute("aria-pressed")).toBe("true");
});
