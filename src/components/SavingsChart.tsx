import { useEffect, useRef, useState } from 'react';
import { formatShortDate, formatUSD, niceCeil, type SeriesPoint } from '../lib/keep';

/** Running-total chart: fees kept (lime area) vs fees paid to prop firms (coral dashed). Hand-drawn SVG, no chart lib. */
export function SavingsChart({ points }: { points: SeriesPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(820);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(300, Math.round(el.clientWidth)));
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (points.length < 2) return <div className="chart-wrap" ref={wrapRef} />;

  const compact = width < 540;
  const height = compact ? 250 : 340;
  const pad = { l: compact ? 46 : 58, r: compact ? 14 : 76, t: 20, b: 34 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;

  const t0 = points[0].ts;
  const t1 = Math.max(points[points.length - 1].ts, t0 + 1);
  const rawMax = Math.max(...points.map((p) => Math.max(p.kept, p.burned)), 1);
  const yMax = niceCeil(rawMax * 1.08);

  const px = (ts: number) => pad.l + ((ts - t0) / (t1 - t0)) * plotW;
  const py = (v: number) => pad.t + (1 - v / yMax) * plotH;

  const linePath = (key: 'kept' | 'burned') =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.ts).toFixed(1)},${py(p[key]).toFixed(1)}`).join(' ');
  const areaPath = `${linePath('kept')} L${px(t1).toFixed(1)},${py(0).toFixed(1)} L${px(t0).toFixed(1)},${py(0).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
  const xCount = compact ? 4 : 5;
  const xTicks = Array.from({ length: xCount }, (_, i) => t0 + ((t1 - t0) * i) / (xCount - 1));

  const last = points[points.length - 1];
  const endX = px(t1);
  const endKeptY = py(last.kept);
  const endBurnedY = py(last.burned);
  let labelKeptY = endKeptY;
  let labelBurnedY = endBurnedY;
  if (Math.abs(labelKeptY - labelBurnedY) < 16) {
    const upper = Math.max(pad.t + 10, Math.min(endKeptY, endBurnedY) - 9);
    labelKeptY = last.kept >= last.burned ? upper : upper + 20;
    labelBurnedY = last.kept >= last.burned ? upper + 20 : upper;
  }
  labelKeptY = Math.max(pad.t + 8, Math.min(pad.t + plotH - 2, labelKeptY));
  labelBurnedY = Math.max(pad.t + 8, Math.min(pad.t + plotH - 2, labelBurnedY));

  const fmtTick = (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `$${Math.round(v)}`);
  const animKey = `${points.length}-${last.kept}-${last.burned}`;

  return (
    <div className="chart-wrap" ref={wrapRef}>
      <svg
        key={animKey}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Running total: ${formatUSD(last.kept)} kept, ${formatUSD(last.burned)} paid to prop firms.`}
      >
        <defs>
          <linearGradient id="areaKept" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c8ff2e" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#c8ff2e" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((v, i) => (
          <g key={`y-${i}`}>
            <line
              x1={pad.l}
              x2={pad.l + plotW}
              y1={py(v)}
              y2={py(v)}
              stroke={v === 0 ? 'rgba(226,255,180,0.22)' : 'rgba(226,255,180,0.09)'}
              strokeDasharray={v === 0 ? undefined : '3 5'}
            />
            <text x={pad.l - 10} y={py(v) + 4} textAnchor="end" className="chart-tick">
              {fmtTick(v)}
            </text>
          </g>
        ))}

        {xTicks.map((ts, i) => (
          <text
            key={`x-${i}`}
            x={px(ts)}
            y={height - 10}
            textAnchor={i === 0 ? 'start' : i === xCount - 1 ? 'end' : 'middle'}
            className="chart-tick"
          >
            {formatShortDate(ts)}
          </text>
        ))}

        <path d={areaPath} fill="url(#areaKept)" className="chart-area" />
        <path
          d={linePath('burned')}
          fill="none"
          stroke="#ff5c45"
          strokeWidth="2.2"
          strokeDasharray="7 6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="chart-fade"
        />
        <path
          d={linePath('kept')}
          fill="none"
          stroke="#c8ff2e"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          className="chart-line"
        />

        <g className="chart-fade">
          <circle cx={endX} cy={endKeptY} r="5" fill="#c8ff2e" stroke="#07090b" strokeWidth="2" />
          <circle cx={endX} cy={endBurnedY} r="4.5" fill="#ff5c45" stroke="#07090b" strokeWidth="2" />
          {!compact && (
            <>
              <text x={endX + 11} y={labelKeptY + 4} className="chart-end chart-end-kept">
                {formatUSD(last.kept)}
              </text>
              <text x={endX + 11} y={labelBurnedY + 4} className="chart-end chart-end-burned">
                {formatUSD(last.burned)}
              </text>
            </>
          )}
        </g>
      </svg>
    </div>
  );
}
