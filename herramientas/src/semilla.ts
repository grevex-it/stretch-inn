// Datos de prueba para desarrollo local: un centro con dos sedes, las plantillas de roles y un
// admin con acceso total (el Dueño). Es un alta de centro (alta-centro.ts) con datos fijos y sin
// obligar a cambiar la clave.
import { darDeAltaCentro } from "./alta-centro.ts";

export interface CuentaDePrueba {
  email: string;
  clave: string;
}

/** Crea el centro de prueba. Si la cuenta ya existe, no toca nada. */
export function sembrar(urlDueno: string, cuenta: CuentaDePrueba): Promise<{ creado: boolean }> {
  return darDeAltaCentro(urlDueno, {
    centro: "Centro de prueba",
    sedes: ["Norte", "Sur"],
    admin: { email: cuenta.email, nombre: "Admin de prueba" },
    clave: cuenta.clave,
    debeCambiarClave: false,
  });
}
