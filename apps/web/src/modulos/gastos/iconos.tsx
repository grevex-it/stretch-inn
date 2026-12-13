// Los íconos de Gastos (0028): uno por categoría y uno por medio de pago, con trazo como los del
// menú. Son decorativos salvo el del medio, que se anuncia con su nombre.
import type { Gasto } from "@app/contratos";

const categoria: Record<Gasto["categoria"], string> = {
  alquiler: "M3 10.5 12 3l9 7.5V21H3V10.5ZM9 21v-6h6v6",
  servicios: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  sueldos: "M16 20v-2a4 4 0 0 0-8 0v2M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  insumos: "M9 3h6v4l3 3v11H6V10l3-3V3Zm-3 9h12",
  mantenimiento:
    "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5Z",
  impuestos: "M6 2h9l3 3v17H6V2Zm3 7h6m-6 4h6m-6 4h4",
  otros: "M3 12V3h9l9 9-9 9-9-9Zm5-4h.01",
};

const medio: Record<Gasto["medio"], string> = {
  efectivo: "M2 6h20v12H2V6Zm10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  transferencia: "M4 8h14l-3-3m5 11H6l3 3",
};

export function Trazo({ d, tamano = 18 }: { d: string; tamano?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export function IconoDeCategoria({ de }: { de: Gasto["categoria"] }) {
  return <Trazo d={categoria[de]} />;
}

export function IconoDeMedio({ de }: { de: Gasto["medio"] }) {
  return <Trazo d={medio[de]} />;
}
