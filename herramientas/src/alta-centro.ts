// El alta de un centro: el centro con sus sedes (la primera es la central), las plantillas de roles
// del sistema y un admin con el Dueño en todas las sedes. Mientras no exista el alta desde soporte
// (0008), es la forma de dar de alta un centro real, y la semilla local la usa también.
// Usa la conexión del dueño de la base, como las migraciones: es una herramienta, no la app.
import { hashearClave, plantillasDelSistema } from "@app/identidad";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { CATALOGO } from "@app/api/catalogo";

export interface AltaDeCentro {
  centro: string;
  /** La primera es la sede central. */
  sedes: readonly string[];
  admin: { email: string; nombre: string };
  clave: string;
  /** El admin tiene que cambiar la clave al entrar. Por defecto sí: solo la semilla local no. */
  debeCambiarClave?: boolean;
}

/** El mismo mínimo que pide identidad para una contraseña. */
const LARGO_MINIMO_DE_CLAVE = 10;

function validar({ centro, sedes, admin, clave }: AltaDeCentro): void {
  const limpias = sedes.map((s) => s.trim().toLocaleLowerCase("es"));
  if (centro.trim() === "") throw new Error("El centro necesita un nombre.");
  if (sedes.length === 0) throw new Error("El centro necesita al menos una sede.");
  if (limpias.some((s) => s === "")) throw new Error("Hay una sede sin nombre.");
  if (new Set(limpias).size !== limpias.length) throw new Error("Hay sedes repetidas.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email)) throw new Error("El email no es válido.");
  if (admin.nombre.trim() === "") throw new Error("El admin necesita un nombre.");
  if (Array.from(clave).length < LARGO_MINIMO_DE_CLAVE) {
    throw new Error(
      `La clave tiene que tener al menos ${String(LARGO_MINIMO_DE_CLAVE)} caracteres.`,
    );
  }
}

async function crearCentro(cliente: pg.Client, alta: AltaDeCentro): Promise<void> {
  const [centro, usuario, cuenta] = [randomUUID(), randomUUID(), randomUUID()];
  const sedes = alta.sedes.map(() => randomUUID());
  await cliente.query("insert into centros (id, nombre) values ($1, $2)", [
    centro,
    alta.centro.trim(),
  ]);
  await cliente.query(
    `insert into sedes (id, centro_id, nombre, es_central)
     select id, $1, nombre, orden = 1
     from unnest($2::uuid[], $3::text[]) with ordinality as s(id, nombre, orden)`,
    [centro, sedes, alta.sedes.map((s) => s.trim())],
  );
  await cliente.query(
    `insert into plataforma.cuentas (id, email, hash_clave, debe_cambiar_clave)
     values ($1, $2, $3, $4)`,
    [
      cuenta,
      alta.admin.email.trim().toLowerCase(),
      await hashearClave(alta.clave),
      alta.debeCambiarClave ?? true,
    ],
  );
  await cliente.query(
    "insert into usuarios (id, centro_id, cuenta_id, nombre) values ($1, $2, $3, $4)",
    [usuario, centro, cuenta, alta.admin.nombre.trim()],
  );
  const dueno = await copiarPlantillas(cliente, centro);
  await cliente.query("insert into asignaciones select $1, $2, unnest($3::uuid[]), $4", [
    centro,
    usuario,
    sedes,
    dueno,
  ]);
}

/** Copia las plantillas del sistema al centro, como el alta (0007). Devuelve el rol Dueño. */
async function copiarPlantillas(cliente: pg.Client, centro: string): Promise<string> {
  let dueno = "";
  for (const plantilla of plantillasDelSistema(CATALOGO)) {
    const rol = randomUUID();
    if (plantilla.plantilla === "dueno") dueno = rol;
    await cliente.query(
      "insert into roles (id, centro_id, nombre, plantilla) values ($1, $2, $3, $4)",
      [rol, centro, plantilla.nombre, plantilla.plantilla],
    );
    await cliente.query("insert into permisos_de_rol select $1, $2, unnest($3::text[])", [
      centro,
      rol,
      plantilla.permisos,
    ]);
  }
  return dueno;
}

/** Da de alta el centro, todo o nada. Si el email ya tiene cuenta, no toca nada. */
export async function darDeAltaCentro(
  urlDueno: string,
  alta: AltaDeCentro,
): Promise<{ creado: boolean }> {
  validar(alta);
  const cliente = new pg.Client({ connectionString: urlDueno });
  await cliente.connect();
  try {
    const existe = await cliente.query(
      "select 1 from plataforma.cuentas where lower(email) = lower($1)",
      [alta.admin.email.trim()],
    );
    if (existe.rowCount !== 0) return { creado: false };
    await cliente.query("begin");
    await crearCentro(cliente, alta);
    await cliente.query("commit");
    return { creado: true };
  } catch (error) {
    await cliente.query("rollback");
    throw error;
  } finally {
    await cliente.end();
  }
}
