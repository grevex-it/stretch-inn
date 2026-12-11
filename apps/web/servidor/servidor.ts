// Punto de entrada del panel en producción (Railway): `pnpm --filter @app/web start`, después de
// `pnpm --filter @app/web build`. En desarrollo el mismo papel lo cumple el proxy de Vite.
import { fileURLToPath } from "node:url";
import { crearServidorDelPanel } from "./panel.ts";

const urlApi = process.env["API_URL"];
if (urlApi === undefined) {
  console.error("Falta API_URL (por ejemplo http://api.railway.internal:3000).");
  process.exit(1);
}

const carpeta = fileURLToPath(new URL("../dist", import.meta.url));
const servidor = crearServidorDelPanel({ carpeta, urlApi });

// Railway manda SIGTERM antes de cambiar al deploy nuevo: se terminan los pedidos en curso.
process.on("SIGTERM", () => servidor.close(() => process.exit(0)));

// Railway asigna el puerto en PORT; PUERTO, como en la API, para correrlo a mano.
const puerto = Number(process.env["PORT"] ?? process.env["PUERTO"] ?? 8080);
servidor.listen(puerto, "0.0.0.0", () => {
  console.log(`Panel escuchando en el puerto ${puerto}.`);
});
