// Retiene las respuestas de un pedido hasta que el test las suelte, para ver la pantalla mientras
// espera. Se llama después de armar el servidor falso: envuelve su fetch, que anota el pedido igual.
import { vi } from "vitest";

export function retener(clave: string): () => void {
  const pedir = globalThis.fetch;
  let soltar: () => void = () => undefined;
  const espera = new Promise<void>((resolver) => {
    soltar = resolver;
  });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const respuesta = await pedir(url, init);
    if (`${init?.method ?? "GET"} ${url}` === clave) await espera;
    return respuesta;
  });
  return soltar;
}
