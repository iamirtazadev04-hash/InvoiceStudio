import { useId } from 'react';

function Coin({ sign, light, dark, ink }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="54" r="45" fill={ink} />
      <circle cx="50" cy="49" r="45" fill={`url(#${id})`} />
      <circle cx="50" cy="49" r="35" fill="none" stroke={ink} strokeWidth="3" opacity=".55" />
      <text
        x="50"
        y="65"
        textAnchor="middle"
        fontFamily="Archivo,Arial"
        fontWeight="700"
        fontSize={sign.length > 1 ? 32 : 46}
        fill={ink}
      >
        {sign}
      </text>
    </svg>
  );
}

function Receipt() {
  return (
    <svg viewBox="0 0 100 100">
      <rect x="20" y="6" width="60" height="86" rx="6" fill="#fffdf8" />
      <path d="M20 92l7.5-8 7.5 8 7.5-8 7.500 8 7.500-8 7.500 8 7.500-8 7.500 8v-6H20z" fill="#fffdf8" />
      <path d="M31 24h38M31 38h38M31 52h24" stroke="#a8906b" strokeWidth="5" strokeLinecap="round" />
      <rect x="31" y="63" width="38" height="12" rx="4" fill="#1c1916" />
    </svg>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="44" fill="#2f9384" />
      <path d="m29 52 14 14 28-31" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const BITS = [
  <Coin sign="$" light="#ffe9a8" dark="#e2a63a" ink="#9a6414" />,
  <Coin sign="€" light="#fff" dark="#cfd6e6" ink="#5b6788" />,
  <Coin sign="Rs" light="#ffd9b0" dark="#d98246" ink="#7d3c14" />,
  <Receipt />,
  <Tick />,
];

/* Coins and office bits that float around the hero and fly past in section 2. */
export default function Bit({ kind }) {
  return BITS[kind];
}
