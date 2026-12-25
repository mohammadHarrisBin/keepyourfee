import { formatUSD } from '../lib/keep';
import { positionPnl, type Position, type SimRules, type Trade } from '../lib/sim';

function signed(n: number): string {
  return `${n >= 0 ? '+' : '−'}${formatUSD(Math.abs(n))}`;
}

/** Simulated price line. Pure SVG, no chart library. */
export function PriceChart({ ticks, price, open }: { ticks: number[]; price: number; open: number }) {
  const W = 640;
  const H = 230;
  const pad = { l: 6, r: 6, t: 12, b: 10 };
  const values = ticks.length > 1 ? ticks : [open, price];
  const min = Math.min(...values, price);
  const max = Math.max(...values, price);
  const span = Math.max(max - min, 0.5);
  const px = (i: number) => pad.l + (i / Math.max(1, values.length - 1)) * (W - pad.l - pad.r);
  const py = (v: number) => pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b);
  const points = values.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
  const base = H - pad.b;
  const area = `${pad.l},${base} ${points} ${px(values.length - 1).toFixed(1)},${base}`;
  const up = price >= open;
  const stroke = up ? '#c8ff2e' : '#ff5c45';
  const openY = py(open);

  return (
    <div className="term-chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="term-svg" role="img" aria-label={`Simulated price chart. Current price ${price.toFixed(2)}.`}>
        <defs>
          <linearGradient id="termArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.26" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={pad.l} x2={W - pad.r} y1={pad.t + f * (base - pad.t)} y2={pad.t + f * (base - pad.t)} className="term-gridline" />
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={openY} y2={openY} className="term-openline" />
        <polygon points={area} fill="url(#termArea)" />
        <polyline
          points={points}
          fill="none"
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <circle cx={px(values.length - 1)} cy={py(price)} r="4.5" fill={stroke} stroke="#07090b" strokeWidth="2" />
      </svg>
      <div className="term-axis mono">
        <span>LOW {min.toFixed(2)}</span>
        <span>OPEN {open.toFixed(2)}</span>
        <span>HIGH {max.toFixed(2)}</span>
      </div>
    </div>
  );
}

/** The three prop-firm rules as live meters: target (lime), daily loss, max loss. */
export function RuleMeters({ rules, equity, dayStart, initial }: { rules: SimRules; equity: number; dayStart: number; initial: number }) {
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const rows = [
    {
      key: 'target',
      label: 'Profit target',
      tone: 'lime',
      pct: clamp((equity - initial) / rules.target),
      value: `${formatUSD(Math.max(0, equity - initial))} / ${formatUSD(rules.target)}`,
    },
    {
      key: 'daily',
      label: 'Daily loss used',
      tone: 'coral',
      pct: clamp((dayStart - equity) / rules.dailyLoss),
      value: `${formatUSD(Math.max(0, dayStart - equity))} / ${formatUSD(rules.dailyLoss)}`,
    },
    {
      key: 'max',
      label: 'Max loss used',
      tone: 'amber',
      pct: clamp((initial - equity) / rules.maxLoss),
      value: `${formatUSD(Math.max(0, initial - equity))} / ${formatUSD(rules.maxLoss)}`,
    },
  ];
  return (
    <div className="rules">
      {rows.map((r) => (
        <div className="rule" key={r.key}>
          <div className="rule-top mono">
            <span>{r.label}</span>
            <span>{r.value}</span>
          </div>
          <div className="rule-bar">
            <span className={r.tone} style={{ width: `${Math.max(r.pct > 0 ? 2 : 0, r.pct * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PositionsTable({ positions, price, onClose }: { positions: Position[]; price: number; onClose: (id: string) => void }) {
  if (positions.length === 0) return <p className="term-empty mono">NO OPEN POSITIONS.</p>;
  return (
    <ul className="pos-list">
      {positions.map((p) => {
        const pnl = positionPnl(p, price);
        return (
          <li key={p.id} className="pos-row">
            <span className={`pos-side ${p.side}`}>{p.side === 'buy' ? 'BUY' : 'SELL'}</span>
            <span className="mono pos-cell">{p.lots.toFixed(2)} lots</span>
            <span className="mono pos-cell dim">@ {p.entry.toFixed(2)}</span>
            <span className={`mono pos-pnl ${pnl >= 0 ? 'lime' : 'coral'}`}>{signed(pnl)}</span>
            <button type="button" className="btn-mini pos-close" onClick={() => onClose(p.id)}>
              Close
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function TradeHistoryList({ history }: { history: Trade[] }) {
  if (history.length === 0) return <p className="term-empty mono">NO CLOSED TRADES YET.</p>;
  const rows = [...history].reverse().slice(0, 12);
  return (
    <ul className="pos-list">
      {rows.map((t) => (
        <li key={`${t.id}-${t.closedAt}`} className="pos-row">
          <span className={`pos-side ${t.side}`}>{t.side === 'buy' ? 'BUY' : 'SELL'}</span>
          <span className="mono pos-cell">{t.lots.toFixed(2)}</span>
          <span className="mono pos-cell dim">
            {t.entry.toFixed(2)} → {t.exit.toFixed(2)}
          </span>
          <span className={`mono pos-pnl ${t.pnl >= 0 ? 'lime' : 'coral'}`}>{signed(t.pnl)}</span>
        </li>
      ))}
    </ul>
  );
}
