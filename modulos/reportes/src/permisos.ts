import type { Permiso } from "@app/nucleo";

export const PERMISOS_REPORTES: {
  seccion: string;
  permisos: readonly { permiso: Permiso; descripcion: string }[];
} = {
  seccion: "Reportes",
  permisos: [
    { permiso: "reportes.ver", descripcion: "Ver reportes según los permisos de cada sede" },
  ],
};
