// Íconos de trazo del menú lateral (0028): 1.6px, en currentColor y decorativos (el texto del
// enlace ya dice qué es).
const trazos = {
  hoy: ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"],
  alumnos: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M4 21a8 8 0 0 1 16 0"],
  equipo: [
    "M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
    "M2.5 20a6.5 6.5 0 0 1 13 0",
    "M16 4.5a3.5 3.5 0 0 1 0 7",
    "M18 14a6 6 0 0 1 3.5 6",
  ],
  agenda: [
    "M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "M16 2v4M8 2v4M3 10h18",
  ],
  asistencia: ["M9 11l3 3 8-8", "M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"],
  abonos: [
    "M2 9a3 3 0 0 0 0 6v3a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3a3 3 0 0 0 0-6V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z",
    "M13 5v2M13 11v2M13 17v2",
  ],
  caja: [
    "M4 6h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z",
    "M12 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  ],
  gastos: ["M7 17 17 7", "M8 7h9v9"],
  // Una hamaca colgada: dos cuerdas y la tela.
  hamacas: ["M5 3v8M19 3v8", "M5 11c2 5 12 5 14 0", "M3 3h18"],
  reportes: ["M3 3v18h18", "M8 17v-5M13 17V8M18 17v-8"],
  ajustes: [
    "M4 6h4m4 0h8M4 12h10m4 0h2M4 18h3m4 0h9",
    "M12 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  ],
  menu: ["M4 6h16M4 12h16M4 18h16"],
  cerrar: ["M18 6 6 18", "m6 6 12 12"],
  mas: ["M12 5v14M5 12h14"],
} as const;

export type NombreDeIcono = keyof typeof trazos;

export function Icono({ nombre }: { nombre: NombreDeIcono }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {trazos[nombre].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
