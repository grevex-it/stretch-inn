import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Postgres real y descartable, con las migraciones aplicadas (ver db/AGENTS.md).
    globalSetup: ["@app/db/pruebas"],
    hookTimeout: 60_000,
    testTimeout: 30_000,
    // Cada archivo levanta su propio worker sobre las mismas colas: de a uno, para que un trabajo
    // no lo tome el worker de otro archivo.
    fileParallelism: false,
  },
});
