import { PositionsTable, PriceChart, RuleMeters, TradeHistoryList } from '../components/TerminalWidgets';
import { formatUSD } from '../lib/keep';
import {
  CONTRACT,
  MAX_LOTS,
  MIN_LOTS,
  SYMBOL,
  SYMBOL_NAME,
  type Side,
  type SimRules,
  type SimRun,
} from '../lib/sim';

const QUICK_LOTS = [0.1, 0.5, 1];

function signed(n: number): string {
  return `${n >= 0 ? '+' : '\u2212'}${formatUSD(Math.abs(n))}`;
}

/** Live board of a simulated challenge: stats strip, price chart, order ticket, positions and history. */
export function TerminalBoard({
  run,
  rules,
  active,
  equity,
  floating,
  day,
  lots,
  lotsNum,
  lotErr,
  change,
  onLots,
  onTrade,
  onClose,
  onAbandon,
}: {
  run: SimRun;
  rules: SimRules;
  active: boolean;
  equity: number;
  floating: number;
  day: number;
  lots: string;
  lotsNum: number;
  lotErr: string | null;
  change: number;
  onLots: (v: string) => void;
  onTrade: (side: Side) => void;
  onClose: (id: string) => void;
  onAbandon: () => void;
}) {
  return (
    <>
      <div className="term-stats">
        <div className="term-stat">
          <span className="micro mono">BALANCE</span>
          <b className="mono">{formatUSD(run.balance)}</b>
        </div>
        <div className="term-stat">
          <span className="micro mono">EQUITY</span>
          <b className="mono lime">{formatUSD(equity)}</b>
        </div>
        <div className="term-stat">
          <span className="micro mono">FLOATING P&amp;L</span>
          <b className={`mono ${floating >= 0 ? 'lime' : 'coral'}`}>{signed(floating)}</b>
        </div>
        <div className="term-stat">
          <span className="micro mono">DAY P&amp;L</span>
          <b className={`mono ${day >= 0 ? 'lime' : 'coral'}`}>{signed(day)}</b>
        </div>
        <div className="term-stat">
          <span className="micro mono">ACCOUNT</span>
          <b className="mono">
            {rules.label} · {run.status === 'active' ? 'LIVE SIM' : run.status.toUpperCase()}
          </b>
        </div>
      </div>

      <div className="term-grid">
        <div className="panel term-chart">
          <div className="term-symbol">
            <div>
              <div className="micro mono">
                {SYMBOL} · {SYMBOL_NAME.toUpperCase()} · SIMULATED
              </div>
              <div className="term-price-row">
                <span className={`term-price mono ${run.price >= run.open ? 'lime' : 'coral'}`}>{run.price.toFixed(2)}</span>
                <span className={`mono term-change ${run.price >= run.open ? 'lime' : 'coral'}`}>
                  {change >= 0 ? '+' : '−'}
                  {Math.abs(change).toFixed(2)}% since open
                </span>
              </div>
            </div>
            <span className="net-pill mono">
              <span className="dot" /> 1 TICK = 1 SECOND
            </span>
          </div>
          <PriceChart ticks={run.ticks} price={run.price} open={run.open} />
          <RuleMeters rules={rules} equity={equity} dayStart={run.dayStart} initial={run.initial} />
        </div>

        {active && (
          <div className="panel term-trade">
            <div className="micro mono">PLACE A SIMULATED ORDER</div>
            <h3 className="panel-title">BUY OR SELL {SYMBOL}</h3>
            <label className="field">
              <span>
                Lot size ({MIN_LOTS} to {MAX_LOTS})
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={MIN_LOTS}
                max={MAX_LOTS}
                step="0.01"
                value={lots}
                onChange={(e) => onLots(e.target.value)}
              />
            </label>
            <div className="lots-row">
              {QUICK_LOTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`lot-chip mono ${lotsNum === q ? 'on' : ''}`}
                  onClick={() => onLots(String(q))}
                >
                  {q.toFixed(2)} lots
                </button>
              ))}
            </div>
            {lotErr && <p className="form-error">{lotErr}</p>}
            <div className="term-btns">
              <button type="button" className="btn btn-lime btn-block" onClick={() => onTrade('buy')}>
                Buy / Long
              </button>
              <button type="button" className="btn btn-coral btn-block" onClick={() => onTrade('sell')}>
                Sell / Short
              </button>
            </div>
            <p className="term-honest mono">
              1 LOT = {CONTRACT} OZ · {formatUSD(CONTRACT)} PER $1 MOVE
              <br />
              NO REAL ORDERS · NO BROKER · NO REAL MONEY · NO PAYOUTS
            </p>
          </div>
        )}
      </div>

      <div className="term-tables">
        <div className="panel term-table">
          <div className="micro mono">OPEN POSITIONS ({run.positions.length})</div>
          <PositionsTable positions={run.positions} price={run.price} onClose={onClose} />
        </div>
        <div className="panel term-table">
          <div className="micro mono">TRADE HISTORY ({run.history.length})</div>
          <TradeHistoryList history={run.history} />
        </div>
      </div>

      {active && (
        <div className="term-foot">
          <button type="button" className="btn-mini" onClick={onAbandon}>
            Abandon challenge
          </button>
          <span className="mono">SIMULATED EXECUTION · PRICES FROM A SEEDED RANDOM GENERATOR</span>
        </div>
      )}
    </>
  );
}
