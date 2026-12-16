// Tokens de la identidad visual (ver docs/decisiones/0028-identidad-visual-nueva.md).
// Los mismos valores que src/tokens.css; test/tokens.test.ts controla que coincidan.
// En CSS se usan siempre como variables: `var(--si-oliva-700)`. Este objeto es para
// los pocos casos en que hace falta el valor desde TypeScript (por ejemplo, gráficos).

export const tokens = {
  "si-oliva-900": "#2f4a2e",
  "si-oliva-800": "#1f3a1e",
  "si-oliva-700": "#2f5a2b",
  "si-oliva-600": "#36533a",
  "si-oliva-500": "#4c6849",
  "si-oliva-400": "#6f9966",
  "si-degrade-marca": "linear-gradient(160deg, #2f4a2e 0%, #36533a 45%, #4c6849 100%)",

  "si-crema-50": "#f4f3ec",
  "si-crema-100": "#eeefe8",
  "si-crema-200": "#eceee6",
  "si-crema-300": "#e1e3d8",
  "si-superficie": "#ffffff",
  "si-tarjeta": "#fff9ea",

  "si-texto": "#1c261b",
  "si-texto-medio": "#3f473c",
  "si-texto-suave": "#545d51",
  "si-texto-sobre-oliva": "#e8eee2",
  "si-texto-sobre-oliva-suave": "#b9c8b2",

  "si-borde": "#e1e3d8",
  "si-borde-control": "#7a8277",

  "si-info-fondo": "#e8eff8",
  "si-info-texto": "#275b8c",
  "si-ok-fondo": "#e3ebd9",
  "si-ok-texto": "#2f5a2b",
  "si-neutro-fondo": "#eceee6",
  "si-neutro-texto": "#4a5547",
  "si-alerta-fondo": "#fcf0d8",
  "si-alerta-texto": "#7a4a00",
  "si-ausencia-fondo": "#fbe9e6",
  "si-ausencia-texto": "#9a2e1f",
  "si-error-texto": "#9a2e1f",

  "si-foco": "#2f5a2b",
  "si-foco-sobre-oliva": "#e8eee2",
  "si-serie-1": "#2f6a2a",
  "si-serie-2": "#c2741c",

  "si-fuente": '"Inter", system-ui, sans-serif',
  "si-peso-liviano": "400",
  "si-peso-normal": "400",
  "si-peso-medio": "500",
  "si-peso-fuerte": "600",
  "si-letra-chica": "0.875rem",
  "si-letra-normal": "1rem",
  "si-letra-media": "1.125rem",
  "si-letra-grande": "1.25rem",
  "si-letra-titulo": "1.5rem",

  "si-espacio-1": "4px",
  "si-espacio-2": "8px",
  "si-espacio-3": "12px",
  "si-espacio-4": "16px",
  "si-espacio-5": "20px",
  "si-espacio-6": "24px",
  "si-espacio-8": "32px",

  "si-radio-sm": "8px",
  "si-radio-md": "12px",
  "si-radio-lg": "16px",
  "si-radio-pildora": "999px",
  "si-alto-control": "48px",
  "si-alto-control-min": "44px",
  "si-sombra-flotante": "0 12px 32px rgb(20 28 19 / 16%)",
} as const;

export type Token = keyof typeof tokens;

/** La variable CSS de un token, para estilos armados desde TypeScript. */
export function variable(token: Token): string {
  return `var(--${token})`;
}
