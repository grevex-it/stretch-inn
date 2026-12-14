import type { Alumno } from "@app/contratos";
import type { ReactNode } from "react";
import estilos from "./FichaDeAlumno.module.css";

export function fechaDe(fecha: string | null): string | undefined {
  return fecha?.split("-").reverse().join("/");
}

export function edadDe(fecha: string | null): string | undefined {
  if (!fecha) return undefined;
  const hoy = new Date();
  const nacimiento = new Date(`${fecha}T00:00:00`);
  const cumplio =
    hoy.getMonth() > nacimiento.getMonth() ||
    (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() >= nacimiento.getDate());
  const edad = hoy.getFullYear() - nacimiento.getFullYear() - Number(!cumplio);
  return edad >= 0 ? `${edad} años` : undefined;
}

export function iniciales(nombre: string, apellido?: string): string {
  return (apellido ? [nombre, apellido] : nombre.trim().split(/\s+/).slice(0, 2))
    .map((parte) => parte.charAt(0).toLocaleUpperCase("es"))
    .join("");
}

function Telefono({ numero }: { numero: string }) {
  return <a href={`tel:${numero.replace(/[^+0-9]/g, "")}`}>{numero}</a>;
}

function Dato({ etiqueta, children }: { etiqueta: string; children?: ReactNode }) {
  return (
    <div className={estilos.dato}>
      <dt>{etiqueta}</dt>
      <dd>{children ?? <em>Sin cargar</em>}</dd>
    </div>
  );
}

export function ResumenDeAlumno({ alumno }: { alumno: Alumno }) {
  return (
    <div className={estilos.columnas}>
      <section className={estilos.tarjeta}>
        <h3>Contacto</h3>
        <dl>
          <Dato etiqueta="Celular">
            {alumno.telefono ? <Telefono numero={alumno.telefono} /> : null}
          </Dato>
          <Dato etiqueta="Contacto de emergencia">
            {alumno.emergenciaNombre || alumno.emergenciaTelefono ? (
              <>
                {alumno.emergenciaNombre && <span>{alumno.emergenciaNombre}</span>}
                {alumno.emergenciaTelefono && <Telefono numero={alumno.emergenciaTelefono} />}
              </>
            ) : null}
          </Dato>
          {alumno.email && (
            <Dato etiqueta="Email">
              <a href={`mailto:${alumno.email}`}>{alumno.email}</a>
            </Dato>
          )}
        </dl>
      </section>
      <section className={estilos.tarjeta}>
        <h3>En el centro</h3>
        <dl>
          <Dato etiqueta="Profe">
            {alumno.profeNombre ? (
              <span className={estilos.profe}>
                <span className={estilos.avatar} aria-hidden="true">
                  {iniciales(alumno.profeNombre)}
                </span>
                {alumno.profeNombre}
              </span>
            ) : null}
          </Dato>
          <Dato etiqueta="Fecha de inicio">{fechaDe(alumno.fechaDeInicio)}</Dato>
          <Dato etiqueta="Número de socio">{alumno.numeroDeSocio}</Dato>
          <Dato etiqueta="Ficha médica">
            {alumno.fichaMedicaFirmada ? "Firmada · original en papel" : <em>Falta firmarla</em>}
          </Dato>
        </dl>
      </section>
    </div>
  );
}
