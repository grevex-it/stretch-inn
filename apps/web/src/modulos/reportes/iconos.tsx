// Íconos de trazo de Reportes (0028): pestañas, tarjetas y paneles. En currentColor y decorativos:
// el texto de al lado ya dice qué es.
const trazos = {
  resumen: ["M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"],
  cobranza: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "m8 12 3 3 5-6"],
  alumnos: [
    "M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
    "M2.5 20a6.5 6.5 0 0 1 13 0",
    "M16 4.5a3.5 3.5 0 0 1 0 7",
    "M18 14a6 6 0 0 1 3.5 6",
  ],
  balance: ["M12 3v18M7 21h10M5 7h14", "M5 7 2 14a3 3 0 0 0 6 0Z", "M19 7l-3 7a3 3 0 0 0 6 0Z"],
  recuperaciones: ["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5"],
  ocupacion: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7v5l3 2"],
  profes: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M4 21a8 8 0 0 1 16 0"],
  deudores: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7v6M12 16.5v.5"],
  sube: ["M12 19V5M6 11l6-6 6 6"],
  baja: ["M12 5v14M6 13l6 6 6-6"],
  ver: ["m9 6 6 6-6 6"],
} as const;

export type IconoDeReportes = keyof typeof trazos;

export function Icono({ nombre, tamano = 20 }: { nombre: IconoDeReportes; tamano?: number }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {trazos[nombre].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
