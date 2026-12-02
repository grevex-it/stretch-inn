// En otra pestaña del navegador entraron de nuevo (0017): lo que había en esta se descartó. El
// texto no dice quién: también aparece si volvió a entrar la misma persona.
import { Boton } from "../controles/Boton.tsx";
import { TarjetaDeAcceso } from "./TarjetaDeAcceso.tsx";

export function SesionCambiada({ alSeguir }: { alSeguir: () => void }) {
  return (
    <TarjetaDeAcceso titulo="La sesión cambió">
      <p>
        Se entró de nuevo en otra pestaña de este navegador. Para no mezclar datos, descartamos lo
        que no estaba guardado en esta.
      </p>
      <Boton alHacerClic={alSeguir}>Seguir</Boton>
    </TarjetaDeAcceso>
  );
}
