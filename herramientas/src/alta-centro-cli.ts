// Uso: pnpm alta-centro --centro "Nombre" --sede "Central" [--sede "Otra"] --email x@y.com --nombre "Admin"
// Da de alta un centro real con su admin (alta-centro.ts). Usa DATABASE_URL_MIGRACIONES, la
// conexión del dueño de la base. La clave del admin es temporal: se genera acá, se muestra una
// sola vez y el sistema obliga a cambiarla al entrar. Repetirlo con el mismo email no hace nada.
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { darDeAltaCentro } from "./alta-centro.ts";

const { values } = parseArgs({
  options: {
    centro: { type: "string" },
    sede: { type: "string", multiple: true },
    email: { type: "string" },
    nombre: { type: "string" },
  },
});
const urlDueno = process.env["DATABASE_URL_MIGRACIONES"];
if (urlDueno === undefined || urlDueno === "") {
  console.error("Falta DATABASE_URL_MIGRACIONES (la conexión del dueño de la base).");
  process.exit(1);
}
if (values.centro === undefined || values.email === undefined || values.nombre === undefined) {
  console.error(
    'Uso: pnpm alta-centro --centro "Nombre" --sede "Central" [--sede "Otra"] --email x@y.com --nombre "Admin"',
  );
  process.exit(1);
}

const clave = randomBytes(12).toString("base64url");
try {
  const { creado } = await darDeAltaCentro(urlDueno, {
    centro: values.centro,
    sedes: values.sede ?? [],
    admin: { email: values.email, nombre: values.nombre },
    clave,
  });
  if (!creado) {
    console.log(`Ya existe una cuenta con ${values.email}: no se creó nada.`);
  } else {
    console.log(`Centro «${values.centro}» creado con ${String(values.sede?.length)} sede(s).`);
    console.log(`Entrá con ${values.email} y esta clave temporal (se muestra una sola vez):`);
    console.log(`\n    ${clave}\n`);
    console.log("Al entrar, el sistema te pide cambiarla.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
