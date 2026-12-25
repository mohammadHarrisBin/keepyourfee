import type { Milestone } from '../lib/keep';

/** A glass jar that fills with lime "savings" toward the next milestone. */
export function JarVisual({ saved, milestone }: { saved: number; milestone: Milestone }) {
  const hasLiquid = saved > 0;
  const fill = hasLiquid ? 22 + milestone.progress * 150 : 0;
  const top = 230 - fill;
  const coinY = Math.min(198, Math.max(top + 34, top + fill * 0.55));
  const wave = `M 4 ${top.toFixed(1)} q 19 -10 38 0 t 38 0 t 38 0 t 38 0 t 38 0 t 38 0 V 246 H 4 Z`;

  return (
    <svg className="jar-svg" viewBox="0 0 220 260" width="220" height="260" aria-hidden="true">
      <defs>
        <clipPath id="jar-clip">
          <rect x="34" y="58" width="152" height="174" rx="20" />
        </clipPath>
        <linearGradient id="jar-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dcff6a" />
          <stop offset="100%" stopColor="#98d914" />
        </linearGradient>
      </defs>

      {/* jar glass */}
      <rect x="28" y="56" width="164" height="182" rx="26" fill="rgba(243,245,236,0.035)" />

      <g clipPath="url(#jar-clip)">
        {hasLiquid && (
          <>
            <path className="jar-wave" d={wave} fill="url(#jar-liquid)" />
            {fill > 44 && (
              <>
                <circle cx="74" cy={coinY + 24} r="5" fill="#0a1200" opacity="0.2" />
                <circle cx="144" cy={coinY + 6} r="3.6" fill="#0a1200" opacity="0.2" />
                <circle cx="150" cy={coinY + 42} r="4.4" fill="#0a1200" opacity="0.18" />
                <circle cx="110" cy={coinY} r="25" fill="#07090b" opacity="0.9" />
                <text
                  x="110"
                  y={coinY + 11}
                  textAnchor="middle"
                  fontFamily="Anton, Impact, sans-serif"
                  fontSize="30"
                  fill="#c8ff2e"
                >
                  K
                </text>
              </>
            )}
          </>
        )}
        {/* measure ticks */}
        <line x1="166" x2="182" y1="101" y2="101" stroke="rgba(243,245,236,0.24)" strokeWidth="1.5" />
        <line x1="166" x2="182" y1="145" y2="145" stroke="rgba(243,245,236,0.24)" strokeWidth="1.5" />
        <line x1="166" x2="182" y1="189" y2="189" stroke="rgba(243,245,236,0.24)" strokeWidth="1.5" />
      </g>

      {/* glass outline + shine */}
      <rect x="28" y="56" width="164" height="182" rx="26" fill="none" stroke="#2b3a40" strokeWidth="2" />
      <rect x="42" y="74" width="10" height="116" rx="5" fill="rgba(243,245,236,0.08)" />

      {/* neck, lid, handle */}
      <rect x="52" y="42" width="116" height="18" fill="#0c1013" stroke="#2b3a40" strokeWidth="1.5" />
      <rect x="56" y="18" width="108" height="25" rx="9" fill="#131a1e" stroke="#2b3a40" strokeWidth="1.5" />
      <rect x="88" y="6" width="44" height="14" rx="7" fill="#131a1e" stroke="#2b3a40" strokeWidth="1.5" />
    </svg>
  );
}
