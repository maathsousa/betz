import type { SVGProps } from "react";

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const paths: Record<string, React.ReactNode> = {
  futebol: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8.2l3 2.2-1.2 3.6h-3.6L9 10.4z" />
      <path d="M12 3v5.2M15 10.4l5.3-1.7M13.8 14l3.2 4.5M10.2 14L7 18.5M9 10.4L3.7 8.7" />
    </>
  ),
  volei: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c-1 4 0 7 4 9.5M20.6 14.5C17 13 13.5 13.8 11 17M5 18c2-3.6 1.6-7.3-1-10.4" />
    </>
  ),
  pingpong: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M14.6 14.6L20 20" strokeWidth="2.6" />
      <circle cx="19" cy="5" r="2" />
    </>
  ),
  futevolei: (
    <>
      <circle cx="12" cy="6.5" r="3.5" />
      <path d="M3 13h18M5 13v8M19 13v8M5 16.5h14" />
    </>
  ),
  beach: (
    <>
      <rect x="4" y="2.5" width="10" height="12" rx="5" transform="rotate(-30 9 8.5)" />
      <path d="M13 14l4 6" strokeWidth="2.4" />
      <circle cx="19" cy="6" r="1.8" />
    </>
  ),
  corrida: (
    <>
      <path d="M5 21V3" />
      <path d="M5 4h13l-2.5 4L18 12H5" />
      <path d="M9 4v8M13 4v8M5 8h13" strokeWidth="1.2" />
    </>
  ),
  basquete: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8" />
    </>
  ),
  xadrez: (
    <>
      <circle cx="12" cy="6" r="2.5" />
      <path d="M9.5 10h5l1 7h-7zM7 20h10" />
    </>
  ),
  natacao: (
    <>
      <path d="M2 15c2.5 0 2.5 1.5 5 1.5S9.5 15 12 15s2.5 1.5 5 1.5 2.5-1.5 5-1.5M2 19.5c2.5 0 2.5 1.5 5 1.5s2.5-1.5 5-1.5 2.5 1.5 5 1.5 2.5-1.5 5-1.5" />
      <circle cx="16" cy="6" r="2" />
      <path d="M5 12l5-4 3 3" />
    </>
  ),
  bike: (
    <>
      <circle cx="5.5" cy="16.5" r="3.5" />
      <circle cx="18.5" cy="16.5" r="3.5" />
      <path d="M5.5 16.5L9 9h6l3.5 7.5M9 9L12 16.5h-6.5M14 5.5h2.5L15 9" />
    </>
  ),
  academia: (
    <>
      <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" strokeWidth="2.2" />
    </>
  ),
  outro: (
    <>
      <path d="M7 4h10v5a5 5 0 01-10 0z" />
      <path d="M7 6H4v1.5A3 3 0 007 10.5M17 6h3v1.5a3 3 0 01-3 3M12 14v3M8.5 20h7l-1-3h-5z" />
    </>
  ),
};

export function SportIcon({ name, ...rest }: { name: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...rest}>
      {paths[name] ?? paths.outro}
    </svg>
  );
}

const ui: Record<string, React.ReactNode> = {
  jogos: <path d="M4 5h16v14H4zM12 5v14M4 12h3M17 12h3M10 12a2 2 0 104 0 2 2 0 10-4 0" />,
  apostas: <path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6" />,
  ranking: <path d="M4 20V11h4v9M10 20V5h4v15M16 20v-7h4v7" />,
  perfil: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />,
  sair: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  admin: <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
};

export function Icon({ name, ...rest }: { name: keyof typeof ui | string } & SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...rest}>
      {ui[name]}
    </svg>
  );
}
