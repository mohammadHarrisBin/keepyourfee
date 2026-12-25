import { useCallback, useEffect, useMemo, useState, type FormEvent, type MouseEvent } from 'react';
import { LogoMark, Wordmark } from './components/Logo';
import { Ticker } from './components/Ticker';
import { Num } from './components/Num';
import { Hero, ChallengeSection } from './sections/Hero';
import { JarSection } from './sections/Jar';
import { DashboardSection } from './sections/Dashboard';
import { ShareSection, TruthSection } from './sections/Share';
import { TerminalSection } from './sections/Terminal';
import {
  REPO_URL,
  TIERS,
  addEntry,
  buildSeries,
  burnLabel,
  createWallet,
  decodeShare,
  defaultState,
  formatUSD,
  getTier,
  keepLabel,
  loadState,
  makeDemoEntries,
  milestoneFor,
  removeEntry,
  round2,
  saveState,
  summarize,
  uid,
  type AppState,
  type Entry,
  type ShareData,
  type WalletInfo,
} from './lib/keep';

type ToastTone = 'lime' | 'coral' | 'plain';

interface Toast {
  id: string;
  text: string;
  tone: ToastTone;
}

const TOP_ITEMS = [
  'Not a prop firm',
  'No trading offered',
  'No custody',
  'No real payments',
  'Local wallet only',
  'Your keys stay with you',
  'On-chain? Base Sepolia testnet only, never mainnet',
  'Fees kept, not burned',
];

const BIG_ITEMS = [
  ...TIERS.map((t) => `${t.label} — ${formatUSD(t.fee)} — KEPT`),
  'FAIL THE CHALLENGE — KEEP THE FEE',
];

function toDateInput(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pulse, setPulse] = useState(0);
  const [revealedKey, setRevealedKey] = useState(false);
  const [recordLabel, setRecordLabel] = useState('');
  const [recordAmount, setRecordAmount] = useState('');
  const [recordDate, setRecordDate] = useState(() => toDateInput(Date.now()));
  const [recordError, setRecordError] = useState('');

  const shared = useMemo<ShareData | null>(
    () => decodeShare(new URLSearchParams(window.location.search).get('share')),
    [],
  );

  useEffect(() => {
    saveState(state);
  }, [state]);

  const pushToast = useCallback((text: string, tone: ToastTone = 'lime') => {
    const id = uid();
    setToasts((list) => [...list.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  /* A failed simulated challenge pays its fee into the jar, once per run. */
  const bankFailedFee = useCallback((amount: number, label: string) => {
    const entry: Entry = { id: uid(), kind: 'keep', amount, label, ts: Date.now(), source: 'keep' };
    setState((s) => ({ ...s, entries: addEntry(s.entries, entry) }));
  }, []);

  const tier = getTier(state.tierId);
  const summary = useMemo(() => summarize(state.entries), [state.entries]);
  const series = useMemo(() => buildSeries(state.entries), [state.entries]);
  const milestone = useMemo(() => milestoneFor(summary.saved), [summary.saved]);
  const receipts = useMemo(() => [...state.entries].sort((a, b) => b.ts - a.ts), [state.entries]);
  const hasEntries = state.entries.length > 0;

  const flyCoin = (fromEl: Element | null) => {
    const chip = document.getElementById('jar-chip');
    if (!chip || !fromEl) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = fromEl.getBoundingClientRect();
    const b = chip.getBoundingClientRect();
    const size = 34;
    const startX = a.left + a.width / 2 - size / 2;
    const startY = a.top + a.height / 2 - size / 2;
    const endX = b.left + b.width / 2 - size / 2;
    const endY = b.top + b.height / 2 - size / 2;
    const midX = (startX + endX) / 2;
    const midY = Math.min(startY, endY) - 90;
    const coin = document.createElement('div');
    coin.className = 'coin-fly';
    coin.textContent = '+';
    coin.setAttribute('aria-hidden', 'true');
    document.body.appendChild(coin);
    const anim = coin.animate(
      [
        { transform: `translate(${startX}px, ${startY}px) scale(0.6)`, opacity: 0.4 },
        { transform: `translate(${midX}px, ${midY}px) scale(1.15)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${endX}px, ${endY}px) scale(0.35)`, opacity: 0.1 },
      ],
      { duration: 700, easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)' },
    );
    const remove = () => coin.remove();
    anim.onfinish = remove;
    anim.oncancel = remove;
    window.setTimeout(remove, 1100);
  };

  const keepFee = (ev: MouseEvent<HTMLButtonElement>) => {
    const entry: Entry = {
      id: uid(),
      kind: 'keep',
      amount: tier.fee,
      label: keepLabel(tier),
      ts: Date.now(),
      source: 'keep',
    };
    let newWallet: WalletInfo | null = null;
    if (!state.wallet) {
      try {
        newWallet = createWallet();
      } catch {
        newWallet = null;
      }
    }
    setState((s) => ({
      ...s,
      wallet: s.wallet ?? newWallet,
      entries: addEntry(s.entries, entry),
    }));
    setPulse((p) => p + 1);
    flyCoin(ev.currentTarget);
    pushToast(`Kept ${formatUSD(tier.fee)}. It is in your jar, not theirs.`, 'lime');
    if (newWallet) pushToast('Local wallet created. The key stays in this browser.', 'plain');
  };

  const payAnyway = () => {
    const entry: Entry = {
      id: uid(),
      kind: 'burn',
      amount: tier.fee,
      label: burnLabel(tier),
      ts: Date.now(),
      source: 'burn',
    };
    setState((s) => ({ ...s, entries: addEntry(s.entries, entry) }));
    pushToast(`Ouch. ${formatUSD(tier.fee)} marked as paid to a prop firm.`, 'coral');
  };

  const generateWallet = () => {
    try {
      const wallet = createWallet();
      setState((s) => ({ ...s, wallet }));
      pushToast('Local wallet created. The key stays in this browser.', 'plain');
    } catch {
      pushToast('Could not generate a wallet in this browser.', 'coral');
    }
  };

  const loadDemo = () => {
    const entries = makeDemoEntries(Date.now());
    let wallet = state.wallet;
    if (!wallet) {
      try {
        wallet = createWallet();
      } catch {
        wallet = null;
      }
    }
    setRevealedKey(false);
    setState((s) => ({ ...s, entries, wallet }));
    pushToast('Example ledger loaded: $974 kept, $746 burned. Erase it anytime from the footer.', 'plain');
  };

  const removeReceipt = (id: string) => {
    setState((s) => ({ ...s, entries: removeEntry(s.entries, id) }));
  };

  const submitRecorded = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = Number(recordAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      setRecordError('Enter a fee between $0.01 and $1,000,000.');
      return;
    }
    const parsed = recordDate ? new Date(`${recordDate}T12:00:00`).getTime() : Date.now();
    if (!Number.isFinite(parsed)) {
      setRecordError('Pick a valid date.');
      return;
    }
    const label = recordLabel.trim().slice(0, 60) || 'Prop firm fee';
    const entry: Entry = {
      id: uid(),
      kind: 'burn',
      amount: round2(amount),
      label,
      ts: Math.min(parsed, Date.now()),
      source: 'record',
    };
    setState((s) => ({ ...s, entries: addEntry(s.entries, entry) }));
    setRecordLabel('');
    setRecordAmount('');
    setRecordError('');
    pushToast(`Added ${formatUSD(entry.amount)} to "paid to prop firms".`, 'coral');
  };

  const resetAll = () => {
    if (!window.confirm('Erase your jar, wallet and ledger from this browser? This cannot be undone.')) return;
    setState(defaultState());
    setRevealedKey(false);
    setToasts([]);
    pushToast('Local jar, wallet and ledger erased.', 'plain');
  };

  return (
    <div className="app" id="top">
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-glow bg-glow-lime" aria-hidden="true" />
      <div className="bg-glow bg-glow-coral" aria-hidden="true" />

      <Ticker className="ticker-top" items={TOP_ITEMS} duration={52} />
      <Header saved={summary.saved} pulse={pulse} />
      {shared && <SharedBanner data={shared} />}

      <main>
        <Hero />
        <Ticker className="ticker-big" items={BIG_ITEMS} duration={36} />
        <ChallengeSection
          tier={tier}
          onSelect={(id) => setState((s) => ({ ...s, tierId: id }))}
          onKeep={keepFee}
          onBurn={payAnyway}
        />
        <TerminalSection tier={tier} onFailed={bankFailedFee} pushToast={pushToast} />
        <JarSection
          wallet={state.wallet}
          saved={summary.saved}
          keptCount={summary.keptCount}
          milestone={milestone}
          revealed={revealedKey}
          onToggleReveal={() => setRevealedKey((v) => !v)}
          onGenerate={generateWallet}
          pushToast={pushToast}
        />
        <DashboardSection
          summary={summary}
          receipts={receipts}
          series={series}
          recordLabel={recordLabel}
          recordAmount={recordAmount}
          recordDate={recordDate}
          recordError={recordError}
          onRecordLabel={setRecordLabel}
          onRecordAmount={setRecordAmount}
          onRecordDate={setRecordDate}
          onSubmitRecord={submitRecorded}
          onLoadDemo={loadDemo}
          onRemove={removeReceipt}
        />
        <ShareSection summary={summary} wallet={state.wallet} hasEntries={hasEntries} />
        <TruthSection />
      </main>

      <Footer onReset={resetAll} hasData={hasEntries || !!state.wallet} />
      <Toasts toasts={toasts} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function Header({ saved, pulse }: { saved: number; pulse: number }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="#top" aria-label="KeepYourFee home">
          <LogoMark size={34} />
          <Wordmark />
        </a>
        <nav className="nav" aria-label="Sections">
          <a href="#challenge">Challenge</a>
          <a href="#terminal">Terminal</a>
          <a href="#jar">Your jar</a>
          <a href="#dashboard">Dashboard</a>
          <a href="#share">Share</a>
          <a href="#truth">The truth</a>
        </nav>
        <a className="jar-chip" href="#jar" id="jar-chip" aria-label={`Jar balance ${formatUSD(saved)}. Go to your jar.`}>
          <span className="jar-chip-dot" aria-hidden="true" />
          <span className="jar-chip-label">JAR</span>
          <span className="jar-chip-amt">
            <Num value={saved} />
          </span>
          <span className="jar-chip-burst" key={pulse} aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}

function SharedBanner({ data }: { data: ShareData }) {
  return (
    <div className="shared-wrap">
      <div className="container">
        <div className="shared-banner">
          <div>
            <div className="micro mono lime">SHARED RECEIPT</div>
            <p className="shared-line">
              Someone kept <strong>{formatUSD(data.s)}</strong> in fees
              {data.k > 0 ? (
                <>
                  {' '}
                  instead of buying <strong>{data.k}</strong> challenge{data.k === 1 ? '' : 's'}
                </>
              ) : (
                ' so far'
              )}
              {data.b > 0 ? (
                <>
                  , after burning <strong className="coral">{formatUSD(data.b)}</strong> on prop firms first.
                </>
              ) : (
                '.'
              )}
            </p>
          </div>
          <a className="btn btn-lime" href="#challenge">
            Start your own jar
          </a>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Footer & toasts                                                     */
/* ------------------------------------------------------------------ */

function Footer({ onReset, hasData }: { onReset: () => void; hasData: boolean }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <a className="brand" href="#top" aria-label="KeepYourFee home">
              <LogoMark size={30} />
              <Wordmark />
            </a>
            <p className="footer-tag">Fail the challenge. Keep the fee.</p>
          </div>
          <div className="footer-links">
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
            <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
              MIT license
            </a>
            {hasData && (
              <button type="button" className="link-btn" onClick={onReset}>
                Erase my local data
              </button>
            )}
          </div>
        </div>
        <p className="footer-fine mono">
          NOT A PROP FIRM · NO TRADING · NO CUSTODY · NO REAL PAYMENTS · NO AFFILIATION WITH ANY REAL PROP FIRM
        </p>
      </div>
    </footer>
  );
}

function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
