// El panel de la clase elegida en la grilla (0028): su horario, si está llena o con lugar, editarla,
// inscribir alumnos, sus inscriptos fijos (la ✕ saca a uno después de confirmar) y darla de baja.
import { paginaDeInscriptos, type Clase, type Inscripto } from "@app/contratos";
import { useId, useState } from "react";
import { AccionDeAlumno } from "../../base/controles/AccionDeAlumno.tsx";
import { Boton } from "../../base/controles/Boton.tsx";
import { FormularioRemoto } from "../../base/controles/FormularioRemoto.tsx";
import { AccionEnHoja } from "../../base/controles/Hoja.tsx";
import { ListaRemota, Resultados } from "../../base/controles/ListaRemota.tsx";
import { Icono } from "../../base/estructura/Iconos.tsx";
import { usePermiso } from "../../base/sesion.ts";
import { EditarClase } from "./EditarClase.tsx";
import { cuandoEs, DIAS, estaLlena } from "./horario.ts";
import estilos from "./PanelDeClase.module.css";

export function PanelDeClase({ clase, gestionar }: { clase: Clase; gestionar: boolean }) {
  const titulo = useId();
  const inscribir = usePermiso("agenda.inscribir");
  const buscar = usePermiso("personas.ver");
  const llena = estaLlena(clase);
  const lugares = `${String(clase.inscriptos)} de ${String(clase.cupo)}`;
  return (
    <section className={estilos.panel} aria-labelledby={titulo}>
      <div className={estilos.cabeza}>
        <div>
          <h2 id={titulo} className={estilos.titulo}>
            {clase.nombre}
          </h2>
          <p className={estilos.cuando}>{cuandoEs(clase)}</p>
        </div>
        {gestionar && (
          <AccionEnHoja etiqueta="Editar clase">
            <EditarClase clase={clase} sede={clase.sedeId} />
          </AccionEnHoja>
        )}
      </div>
      <p className={llena ? `${estilos.estado} ${estilos.llena}` : estilos.estado}>
        {llena ? `Llena · ${lugares}` : `Con lugar · ${lugares}`}
      </p>
      {inscribir && buscar && (
        <AccionDeAlumno
          ruta={`/agenda/clases/${clase.id}/inscriptos`}
          etiqueta="Inscribir alumno"
        />
      )}
      <InscriptosFijos clase={clase} inscribir={inscribir} />
      {gestionar && (
        <AccionEnHoja etiqueta="Dar de baja la clase">
          <FormularioRemoto
            ruta={`/agenda/clases/${clase.id}/baja`}
            metodo="PUT"
            etiqueta="Confirmar baja"
            cuerpo={() => undefined}
          >
            <p>{`${clase.nombre} de los ${DIAS[clase.dia - 1] ?? ""} sale del horario fijo.`}</p>
          </FormularioRemoto>
        </AccionEnHoja>
      )}
    </section>
  );
}

function InscriptosFijos({ clase, inscribir }: { clase: Clase; inscribir: boolean }) {
  return (
    <ListaRemota
      ruta={`/agenda/clases/${clase.id}/inscriptos`}
      esquema={paginaDeInscriptos}
      mostrar={(datos, alIrA) => (
        <div className={estilos.inscriptos}>
          <h3 className={estilos.subtitulo}>{`Inscriptos fijos (${String(datos.total)})`}</h3>
          {datos.total === 0 ? (
            <p className={estilos.vacio}>Todavía no hay inscriptos.</p>
          ) : (
            <Resultados
              datos={datos}
              alIrA={alIrA}
              fila={(item) => <FilaDeInscripto key={item.id} item={item} inscribir={inscribir} />}
            />
          )}
        </div>
      )}
    />
  );
}

function iniciales(item: Inscripto): string {
  return `${item.nombre.charAt(0)}${item.apellido.charAt(0)}`.toUpperCase();
}

function FilaDeInscripto({ item, inscribir }: { item: Inscripto; inscribir: boolean }) {
  const [sacando, setSacando] = useState(false);
  const nombre = `${item.nombre} ${item.apellido}`;
  return (
    <li className={estilos.inscripto}>
      <span className={estilos.iniciales} aria-hidden="true">
        {iniciales(item)}
      </span>
      <span className={estilos.alumno}>{nombre}</span>
      <span className={estilos.fijo}>Fijo</span>
      {inscribir && !sacando && (
        <button
          type="button"
          className={estilos.quitar}
          aria-label={`Sacar a ${nombre}`}
          onClick={() => {
            setSacando(true);
          }}
        >
          <Icono nombre="cerrar" />
        </button>
      )}
      {sacando && (
        <div className={estilos.confirmar}>
          <p>{`¿Sacar a ${nombre} de la clase?`}</p>
          <FormularioRemoto
            ruta={`/agenda/inscripciones/${item.id}`}
            metodo="DELETE"
            etiqueta="Sí, sacar"
            cuerpo={() => undefined}
          />
          <Boton
            variante="secundario"
            alHacerClic={() => {
              setSacando(false);
            }}
          >
            Cancelar
          </Boton>
        </div>
      )}
    </li>
  );
}
