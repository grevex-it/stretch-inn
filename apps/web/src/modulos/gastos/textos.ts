import type { Gasto } from "@app/contratos";

export const categorias: Record<Gasto["categoria"], string> = {
  alquiler: "Alquiler",
  servicios: "Servicios",
  sueldos: "Sueldos",
  insumos: "Insumos",
  mantenimiento: "Mantenimiento",
  impuestos: "Impuestos",
  otros: "Otros",
};
export const medios: Record<Gasto["medio"], string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
};
