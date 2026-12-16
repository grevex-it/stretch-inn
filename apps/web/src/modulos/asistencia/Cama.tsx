import { useId } from "react";
export function Cama() {
  const id = useId();
  return (
    <svg viewBox="0 0 220 146" aria-hidden="true">
      <Materiales id={id} />
      <ellipse
        cx="111"
        cy="99"
        rx="112"
        ry="39"
        transform="rotate(-15 111 99)"
        fill={`url(#${id}s)`}
      />
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path
          d="M32 88l50 34M151 66l50 34M31 57q9 64 56 49l71-20q22-6 25-62"
          stroke="#855833"
          strokeWidth="9"
        />
        <path
          d="M32 86l50 34M151 64l50 34M31 55q9 64 56 49l71-20q22-6 25-62"
          stroke={`url(#${id}m)`}
          strokeWidth="8"
        />
        <path d="M31 54l9 20m-9-20 54 52m98-83-50 14m50-14-4 45" stroke="#5b5245" strokeWidth="2" />
        <path
          d="M40 72Q95 79 134 36l46 30Q138 124 85 105Z"
          fill="currentColor"
          stroke="#514534"
          strokeOpacity=".32"
        />
        <path d="M40 72Q95 79 134 36l46 30Q138 124 85 105Z" fill={`url(#${id})`} />
        <path d="M85 105Q138 124 180 66" stroke="#2b251d" strokeOpacity=".28" strokeWidth="4" />
        <path
          d="M42 74Q95 83 135 39M84 102Q140 119 177 65"
          stroke="white"
          strokeOpacity=".6"
          strokeDasharray="2 3"
        />
        <path d="M37 70l50 36m44-71 52 32" stroke="#895831" strokeWidth="6" />
        <path d="M37 69l50 36m44-71 52 32" stroke="#e0b383" strokeWidth="4" />
        <path d="M122 52l34 22" stroke="#302a1e" strokeOpacity=".25" strokeWidth="16" />
        <path d="M123 49l34 22" stroke="currentColor" strokeWidth="16" />
        <path d="M123 49l34 22" stroke="white" strokeOpacity=".3" strokeWidth="15" />
        <path d="M124 46l34 22" stroke="white" strokeOpacity=".42" strokeWidth="3" />
        <path d="M31 55l1 5m151-37v5" stroke="#544938" strokeWidth="6" />
      </g>
    </svg>
  );
}

function Materiales({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id + "m"} x2="0" y2="1">
        <stop stopColor="#efc99a" />
        <stop offset=".35" stopColor="#c59260" />
        <stop offset="1" stopColor="#95633f" />
      </linearGradient>
      <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
        <stop stopColor="#222" stopOpacity=".27" />
        <stop offset=".14" stopColor="white" stopOpacity=".19" />
        <stop offset=".48" stopColor="#352511" stopOpacity=".16" />
        <stop offset=".84" stopColor="white" stopOpacity=".18" />
        <stop offset="1" stopColor="#3d2b16" stopOpacity=".24" />
      </linearGradient>
      <radialGradient id={id + "s"}>
        <stop stopColor="#61442b" stopOpacity=".33" />
        <stop offset="1" stopColor="#61442b" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}
