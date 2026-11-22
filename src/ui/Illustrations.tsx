// Small illustrations drawn in Eoulleong's style (flat, rounded, no outlines, smiling eyes like Podongi).
// Used instead of system emoji so icons look the same on every device.
const eyes = (x1: number, x2: number, y: number) => (
  <path
    d={`M${x1} ${y} q1.5 -1.6 3 0 M${x2} ${y} q1.5 -1.6 3 0`}
    stroke="#4a3a52"
    strokeWidth="1.2"
    fill="none"
    strokeLinecap="round"
  />
);

export function HouseArt({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="57" rx="22" ry="3.5" fill="#dfe6df" />
      <path
        d="M12 30 L32 13 L52 30 Z"
        fill="#e8846b"
        stroke="#e8846b"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <rect x="42" y="14" width="6" height="11" rx="2" fill="#c96a54" />
      <rect x="16" y="28" width="32" height="27" rx="5" fill="#fff4da" />
      <rect x="27" y="39" width="10" height="16" rx="5" fill="#9a5aa0" />
      <circle cx="34.5" cy="47.5" r="1" fill="#fff4da" />
      <rect x="19" y="33" width="7" height="7" rx="2" fill="#a9cfe0" />
      <rect x="38" y="33" width="7" height="7" rx="2" fill="#a9cfe0" />
      {eyes(21, 40, 37.6)}
      <ellipse cx="12" cy="52" rx="5" ry="4.5" fill="#8fae8b" />
      <ellipse cx="53" cy="53" rx="4" ry="3.5" fill="#8fae8b" />
    </svg>
  );
}

export function StoreArt({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="57" rx="23" ry="3.5" fill="#dfe6df" />
      <rect x="11" y="22" width="42" height="33" rx="5" fill="#fff4da" />
      <rect x="9" y="14" width="46" height="10" rx="4" fill="#8fae8b" />
      <path
        d="M9 22 h46 v3 q-3.83 4 -7.67 0 q-3.83 4 -7.67 0 q-3.83 4 -7.67 0 q-3.83 4 -7.67 0 q-3.83 4 -7.67 0 q-3.83 4 -7.67 0 z"
        fill="#f0a46a"
      />
      <circle cx="32" cy="19" r="3.4" fill="#fff4da" />
      <text
        x="32"
        y="21"
        fontSize="4.6"
        fontWeight="700"
        textAnchor="middle"
        fill="#5d7e5a"
        fontFamily="sans-serif"
      >
        24
      </text>
      <rect x="15" y="31" width="14" height="12" rx="3" fill="#a9cfe0" />
      <rect x="35" y="31" width="14" height="24" rx="3" fill="#9a5aa0" />
      <rect x="41.5" y="34" width="1" height="18" rx=".5" fill="#c79bcc" />
      {eyes(17.5, 22.5, 38)}
      <rect x="15" y="46" width="14" height="4" rx="2" fill="#f0a46a" />
    </svg>
  );
}

export function GrapeArt({ size = 22, light = false }: { size?: number; light?: boolean }) {
  // light: pale grapes for use on the purple primary button.
  const [a, b] = light ? ["#f3e3f5", "#e2c6e6"] : ["#c08ac4", "#b07ab5"];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 6 q2 -4 6 -3 q-1 4 -6 3z" fill={light ? "#cfe3cc" : "#8fae8b"} />
      <circle cx="11" cy="11" r="4.2" fill={a} />
      <circle cx="19.5" cy="11" r="4.2" fill={b} />
      <circle cx="15.2" cy="17" r="4.2" fill={b} />
      <circle cx="23" cy="17" r="3.6" fill={a} />
      <circle cx="8" cy="17.5" r="3.6" fill={a} />
      <circle cx="12" cy="23" r="4" fill={a} />
      <circle cx="19.5" cy="23" r="4" fill={b} />
      <circle cx="15.8" cy="28" r="3.4" fill={b} />
      <circle cx="13.6" cy="16" r="1" fill="#fff" opacity=".7" />
    </svg>
  );
}

export function BasketArt({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M9 13 q7 -11 14 0"
        fill="none"
        stroke="#c96a54"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="11.5" r="3.4" fill="#e8846b" />
      <circle cx="19.5" cy="11" r="3" fill="#8fae8b" />
      <path d="M4 13 h24 l-2.6 13 q-.5 2.5 -3 2.5 h-12.8 q-2.5 0 -3 -2.5 z" fill="#f0a46a" />
      <rect x="3" y="12" width="26" height="4" rx="2" fill="#e8846b" />
      <path
        d="M11 19 v6 M16 19 v6 M21 19 v6"
        stroke="#fff4da"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CarArt({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M14 34 q2 -12 10 -13 h16 q8 1 10 13z" fill="#7cabc6" />
      <path d="M20 33 q1.5 -8 6 -9 h5 v9z M35 33 v-9 h4 q5 1 6 9z" fill="#edf5fb" />
      <rect x="8" y="32" width="48" height="15" rx="7" fill="#315e7d" />
      <circle cx="20" cy="48" r="5.5" fill="#4a3a52" />
      <circle cx="20" cy="48" r="2.2" fill="#c5dbea" />
      <circle cx="44" cy="48" r="5.5" fill="#4a3a52" />
      <circle cx="44" cy="48" r="2.2" fill="#c5dbea" />
      <path
        d="M23 39.5 q1.5 -1.6 3 0 M38 39.5 q1.5 -1.6 3 0 M29.5 42 q2.5 2 5 0"
        stroke="#fff4da"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="9" y="36" width="4" height="3" rx="1.5" fill="#f5bf68" />
      <rect x="51" y="36" width="4" height="3" rx="1.5" fill="#e8846b" />
    </svg>
  );
}

export function ChatArt({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M5 8 q0 -4 4 -4 h12 q4 0 4 4 v7 q0 4 -4 4 h-8 l-5 4 v-4 q-3 0 -3 -4z"
        fill="#8fae8b"
      />
      <path
        d="M13 15 q0 -3 3 -3 h9 q3 0 3 3 v5 q0 3 -3 3 h-1 v3 l-4 -3 h-4 q-3 0 -3 -3z"
        fill="#fff4da"
      />
      <circle cx="18" cy="17.5" r="1.1" fill="#4a3a52" />
      <circle cx="21.5" cy="17.5" r="1.1" fill="#4a3a52" />
      <circle cx="25" cy="17.5" r="1.1" fill="#4a3a52" />
      <path
        d="M10 11 q1.5 -1.6 3 0 M16 11 q1.5 -1.6 3 0"
        stroke="#fff"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

// 포동이 driving an open-top car: the 출발 step of a ride home.
export function PodongiDrivingArt({ size = 40 }: { size?: number }) {
  return (
    <span
      className="relative inline-block"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img
        src="/characters/eoulleong.png"
        alt=""
        className="absolute"
        style={{ left: size * 0.2, top: size * 0.02, width: size * 0.62, height: size * 0.62 }}
      />
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0">
        <path d="M6 38 q0 -6 7 -6 h38 q7 0 7 6 v6 q0 5 -5 5 h-42 q-5 0 -5 -5z" fill="#315e7d" />
        <path d="M9 34 h46" stroke="#7cabc6" strokeWidth="3" strokeLinecap="round" />
        <circle cx="18" cy="49" r="6" fill="#4a3a52" />
        <circle cx="18" cy="49" r="2.4" fill="#c5dbea" />
        <circle cx="46" cy="49" r="6" fill="#4a3a52" />
        <circle cx="46" cy="49" r="2.4" fill="#c5dbea" />
        <rect x="7" y="38" width="4" height="3" rx="1.5" fill="#f5bf68" />
        <rect x="53" y="38" width="4" height="3" rx="1.5" fill="#e8846b" />
      </svg>
    </span>
  );
}

// 포동이 home in front of a small house: the 하차/도착 step.
export function PodongiHomeArt({ size = 40 }: { size?: number }) {
  return (
    <span
      className="relative inline-block"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0">
        <ellipse cx="32" cy="58" rx="24" ry="3.5" fill="#dfe6df" />
        <path
          d="M18 26 L38 10 L58 26 Z"
          fill="#e8846b"
          stroke="#e8846b"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <rect x="22" y="24" width="32" height="32" rx="5" fill="#fff4da" />
        <rect x="44" y="30" width="7" height="7" rx="2" fill="#a9cfe0" />
        <rect x="34" y="38" width="10" height="18" rx="5" fill="#c99be0" opacity=".55" />
        <ellipse cx="57" cy="53" rx="4" ry="3.5" fill="#8fae8b" />
      </svg>
      <img
        src="/characters/eoulleong.png"
        alt=""
        className="absolute"
        style={{ left: -size * 0.04, top: size * 0.3, width: size * 0.62, height: size * 0.62 }}
      />
    </span>
  );
}
