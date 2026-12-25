import { type FormEvent } from 'react';
import { SectionHead } from './parts';
import { Num, formatInt } from '../components/Num';
import { SavingsChart } from '../components/SavingsChart';
import { useReveal } from '../lib/useReveal';
import { formatDate, formatUSD, type Entry, type SeriesPoint, type Summary } from '../lib/keep';

function toDateInput(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* 03 — Dashboard                                                      */
/* ------------------------------------------------------------------ */

export function DashboardSection({
  summary,
  receipts,
  series,
  recordLabel,
  recordAmount,
  recordDate,
  recordError,
  onRecordLabel,
  onRecordAmount,
  onRecordDate,
  onSubmitRecord,
  onLoadDemo,
  onRemove,
}: {
  summary: Summary;
  receipts: Entry[];
  series: SeriesPoint[];
  recordLabel: string;
  recordAmount: string;
  recordDate: string;
  recordError: string;
  onRecordLabel: (v: string) => void;
  onRecordAmount: (v: string) => void;
  onRecordDate: (v: string) => void;
  onSubmitRecord: (e: FormEvent<HTMLFormElement>) => void;
  onLoadDemo: () => void;
  onRemove: (id: string) => void;
}) {
  const headRef = useReveal<HTMLDivElement>();
  const formRef = useReveal<HTMLFormElement>();
  const listRef = useReveal<HTMLDivElement>();
  const hasEntries = receipts.length > 0;

  return (
    <section className="section" id="dashboard">
      <div className="container">
        <SectionHead
          headRef={headRef}
          num="03"
          kicker="THE DAMAGE REPORT"
          title={
            <>
              FEES PAID TO PROP FIRMS <span className="coral">VS</span> FEES YOU KEPT.
            </>
          }
          note="One line is money gone. The other is money still yours. Keep new fees, record old ones, and watch the lines cross."
        />

        {hasEntries ? <DashboardLive summary={summary} series={series} /> : <DashboardEmpty onLoadDemo={onLoadDemo} />}

        <div className="ledger-grid">
          <form className="panel record-form reveal" ref={formRef} onSubmit={onSubmitRecord} noValidate>
            <div className="micro mono">RECORD A FEE YOU ALREADY PAID</div>
            <h3 className="panel-title">PAST WASTED FEES</h3>
            <p className="panel-note">Bought challenges before you found this site? Add them. The burned line is the honest part.</p>
            <label className="field">
              <span>What was it?</span>
              <input
                type="text"
                value={recordLabel}
                onChange={(e) => onRecordLabel(e.target.value)}
                placeholder="e.g. 25K evaluation, second try"
                maxLength={60}
              />
            </label>
            <div className="field-row">
              <label className="field">
                <span>Fee paid (USD)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={recordAmount}
                  onChange={(e) => onRecordAmount(e.target.value)}
                  placeholder="179"
                />
              </label>
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={recordDate}
                  max={toDateInput(Date.now())}
                  onChange={(e) => onRecordDate(e.target.value)}
                />
              </label>
            </div>
            {recordError && (
              <p className="form-error" role="alert">
                {recordError}
              </p>
            )}
            <button type="submit" className="btn btn-coral btn-block">
              Add to "paid to prop firms"
            </button>
          </form>

          <div className="panel ledger-list reveal" ref={listRef}>
            <div className="ledger-head">
              <div>
                <div className="micro mono">THE RECEIPTS</div>
                <h3 className="panel-title">EVERY ENTRY</h3>
              </div>
              <span className="mono ledger-count">
                {receipts.length} ENTR{receipts.length === 1 ? 'Y' : 'IES'}
              </span>
            </div>
            {receipts.length === 0 ? (
              <p className="panel-note">Nothing yet. Keep a fee above or record a past loss on the left.</p>
            ) : (
              <ul className="receipts">
                {receipts.map((e) => (
                  <li key={e.id} className={`receipt-item ${e.kind}`}>
                    <span className={`receipt-ico ${e.kind}`} aria-hidden="true">
                      {e.kind === 'keep' ? '+' : '−'}
                    </span>
                    <span className="receipt-main">
                      <strong>{e.label}</strong>
                      <small className="mono">
                        {formatDate(e.ts, { withYear: true })} · {e.kind === 'keep' ? 'KEPT' : 'BURNED'}
                      </small>
                    </span>
                    <span className={`mono receipt-amt ${e.kind}`}>
                      {e.kind === 'keep' ? '+' : '−'}
                      {formatUSD(e.amount)}
                    </span>
                    <button
                      type="button"
                      className="row-del"
                      onClick={() => onRemove(e.id)}
                      aria-label={`Delete entry: ${e.label}`}
                      title="Delete entry"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function DashboardEmpty({ onLoadDemo }: { onLoadDemo: () => void }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div className="panel empty-state reveal" ref={ref}>
      <div className="empty-art">
        <span className="mono">$0</span>
        <small className="mono">LEDGER EMPTY</small>
      </div>
      <div>
        <h3 className="mono">NOTHING ON THE LEDGER YET</h3>
        <p>
          Keep your first fee up top, record a fee you already burned below, or load an example ledger to see how the
          chart behaves. Example data stays on this device and you can erase it anytime.
        </p>
        <div className="empty-actions">
          <a className="btn btn-lime" href="#challenge">
            Keep a fee
          </a>
          <button type="button" className="btn btn-ghost" onClick={onLoadDemo}>
            Load example ledger
          </button>
        </div>
      </div>
    </div>
  );
}

function DashboardLive({ summary, series }: { summary: Summary; series: SeriesPoint[] }) {
  const statsRef = useReveal<HTMLDivElement>();
  const compareRef = useReveal<HTMLDivElement>();
  const chartRef = useReveal<HTMLDivElement>();

  const maxBar = Math.max(summary.saved, summary.burned, 1);
  const keptPct = Math.max(summary.saved > 0 ? 3 : 0, (summary.saved / maxBar) * 100);
  const burnedPct = Math.max(summary.burned > 0 ? 3 : 0, (summary.burned / maxBar) * 100);
  const share = summary.keptSharePct ?? 0;
  const verdict =
    summary.total === 0
      ? ''
      : summary.saved > summary.burned
        ? `You kept ${share}% of every fee in play. That is the whole trick.`
        : summary.saved === summary.burned
          ? 'Dead even. One more kept fee breaks the tie.'
          : `Prop firms still have ${100 - share}% of the fees in play. Keep going.`;

  return (
    <>
      <div className="stats reveal" ref={statsRef}>
        <div className="stat panel">
          <div className="micro mono">FEES YOU KEPT</div>
          <div className="stat-num mono lime">
            <Num value={summary.saved} />
          </div>
          <div className="stat-note">
            {summary.keptCount} fee{summary.keptCount === 1 ? '' : 's'} still yours
          </div>
        </div>
        <div className="stat panel">
          <div className="micro mono">FEES PAID TO PROP FIRMS</div>
          <div className="stat-num mono coral">
            <Num value={summary.burned} />
          </div>
          <div className="stat-note">
            {summary.burnedCount} fee{summary.burnedCount === 1 ? '' : 's'} gone
          </div>
        </div>
        <div className="stat panel">
          <div className="micro mono">FAILED CHALLENGES SKIPPED</div>
          <div className="stat-num mono">
            <Num value={summary.keptCount} format={formatInt} />
          </div>
          <div className="stat-note">one kept fee = one challenge not bought</div>
        </div>
        <div className="stat panel">
          <div className="micro mono">THAT EQUALS</div>
          <div className="stat-num mono">
            <Num value={summary.savedAsChallenges} format={formatInt} />
            <span className="stat-x">× 25K</span>
          </div>
          <div className="stat-note">failed 25K challenges at $179, skipped</div>
        </div>
      </div>

      <div className="panel compare reveal" ref={compareRef}>
        <div className="compare-head">
          <div className="mono micro">FEE SCOREBOARD</div>
          <div className="mono compare-share">
            KEPT SHARE <span className="lime">{share}%</span>
          </div>
        </div>
        <div className="compare-row">
          <div className="compare-row-top">
            <span>
              Fees you kept <small className="mono">({summary.keptCount})</small>
            </span>
            <span className="mono lime">{formatUSD(summary.saved)}</span>
          </div>
          <div className="bar">
            <span className="bar-kept" style={{ width: `${keptPct}%` }} />
          </div>
        </div>
        <div className="compare-row">
          <div className="compare-row-top">
            <span>
              Fees paid to prop firms <small className="mono">({summary.burnedCount})</small>
            </span>
            <span className="mono coral">{formatUSD(summary.burned)}</span>
          </div>
          <div className="bar">
            <span className="bar-burned" style={{ width: `${burnedPct}%` }} />
          </div>
        </div>
        <p className="compare-verdict">{verdict}</p>
      </div>

      <div className="panel chart-card reveal" ref={chartRef}>
        <div className="chart-head">
          <div>
            <div className="mono micro">RUNNING TOTAL</div>
            <h3 className="chart-title">THE CROSSOVER</h3>
          </div>
          <div className="legend mono">
            <span>
              <i className="dot lime" />
              Kept <b className="lime">{formatUSD(summary.saved)}</b>
            </span>
            <span>
              <i className="dot coral" />
              Paid to firms <b className="coral">{formatUSD(summary.burned)}</b>
            </span>
          </div>
        </div>
        <SavingsChart points={series} />
        <p className="chart-foot mono">CUMULATIVE · BY DATE RECORDED · KEPT VS BURNED</p>
      </div>
    </>
  );
}
