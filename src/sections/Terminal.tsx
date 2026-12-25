import { useEffect, useRef, useState } from 'react';
import { SectionHead } from './parts';
import { useReveal } from '../lib/useReveal';
import { TerminalBoard } from './TerminalBoard';
import { TerminalAuth } from './TerminalAuth';
import { formatUSD, type Tier } from '../lib/keep';
import {
  TICK_MS,
  closePosition,
  createRun,
  dayPnl,
  equityOf,
  floatingPnl,
  lotsError,
  markJarCredited,
  openPosition,
  payoutFor,
  positionPnl,
  rulesFor,
  rulesForId,
  stepRun,
  type Side,
  type SimAccount,
  type SimState,
  type SimStep,
} from '../lib/sim';
import { loadSimState, saveSimState } from '../lib/simStore';

type ToastTone = 'lime' | 'coral' | 'plain';

function signed(n: number): string {
  return `${n >= 0 ? '+' : '−'}${formatUSD(Math.abs(n))}`;
}

export function TerminalSection({
  tier,
  onFailed,
  pushToast,
}: {
  tier: Tier;
  onFailed: (amount: number, label: string) => void;
  pushToast: (text: string, tone?: ToastTone) => void;
}) {
  const headRef = useReveal<HTMLDivElement>();
  const bodyRef = useReveal<HTMLDivElement>();
  const [sim, setSim] = useState<SimState>(() => loadSimState());
  const simRef = useRef(sim);
  simRef.current = sim;

  /* order form */
  const [lots, setLots] = useState('0.1');

  useEffect(() => {
    saveSimState(sim);
  }, [sim]);

  /* Apply the result of a tick or a close. A failed run pays its fee into the jar once. */
  const applyStep = (step: SimStep) => {
    let run = step.run;
    if (step.outcome === 'failed') {
      const payout = payoutFor(run);
      if (payout) {
        run = markJarCredited(run);
        onFailed(payout.amount, payout.label);
        pushToast(`Challenge failed. ${formatUSD(payout.amount)} moved into your jar.`, 'lime');
      }
    } else if (step.outcome === 'passed') {
      pushToast('Challenge passed. You beat the simulated rules.', 'lime');
    }
    setSim((prev) => ({ ...prev, run }));
  };
  const applyRef = useRef(applyStep);
  applyRef.current = applyStep;

  const run = sim.run;
  const active = sim.session && !!run && run.status === 'active';

  /* One simulated tick per second while a challenge is running. */
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const current = simRef.current;
      if (!current.run || current.run.status !== 'active') return;
      applyRef.current(stepRun(current.run, Date.now()));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [active, run?.id]);

  const onAuthed = (account: SimAccount) => {
    setSim((s) => ({ ...s, account, session: true }));
    pushToast(`Demo account ready, ${account.name}. Nothing left your browser.`, 'plain');
  };

  const logout = () => {
    setSim((s) => ({ ...s, session: false }));
    pushToast('Logged out. Your demo account stays on this device.', 'plain');
  };

  const startRun = () => {
    const fresh = createRun(tier);
    const rules = rulesFor(tier);
    setSim((s) => ({ ...s, run: fresh }));
    pushToast(`${rules.label} sim started. Rules: +${formatUSD(rules.target)} target, -${formatUSD(rules.dailyLoss)} day, -${formatUSD(rules.maxLoss)} max.`, 'plain');
  };

  const abandon = () => {
    if (!window.confirm('Abandon this simulated challenge? Open positions are discarded and nothing goes to your jar.')) return;
    setSim((s) => ({ ...s, run: null }));
  };

  const trade = (side: Side) => {
    const current = simRef.current;
    if (!current.run || current.run.status !== 'active') return;
    const lotsNum = Number(lots);
    const error = lotsError(lotsNum);
    if (error) {
      pushToast(error, 'coral');
      return;
    }
    const next = openPosition(current.run, side, lotsNum, Date.now());
    if (next.positions.length === current.run.positions.length) {
      pushToast('Could not open that order. Check the lot size or close a position first.', 'coral');
      return;
    }
    setSim((prev) => ({ ...prev, run: next }));
  };

  const closePos = (id: string) => {
    const current = simRef.current;
    if (!current.run) return;
    const pos = current.run.positions.find((p) => p.id === id);
    if (!pos) return;
    const pnl = positionPnl(pos, current.run.price);
    pushToast(`Closed ${pos.side === 'buy' ? 'BUY' : 'SELL'} ${pos.lots.toFixed(2)} lots: ${signed(pnl)}.`, pnl >= 0 ? 'lime' : 'coral');
    applyStep(closePosition(current.run, id, Date.now()));
  };

  const rules = run ? rulesForId(run.tierId) : rulesFor(tier);
  const lotsNum = Number(lots);
  const lotErr = lotsError(lotsNum);
  const equity = run ? equityOf(run) : 0;
  const floating = run ? floatingPnl(run) : 0;
  const day = run ? dayPnl(run) : 0;
  const change = run ? ((run.price - run.open) / run.open) * 100 : 0;
  const loggedIn = !!sim.account && sim.session;

  return (
    <section className="section" id="terminal">
      <div className="container">
        <SectionHead
          headRef={headRef}
          num="SIM"
          kicker="PAPER TRADING TERMINAL"
          title={
            <>
              TAKE THE CHALLENGE. <span className="lime">ON PAPER.</span>
            </>
          }
          note="A fake prop-firm terminal with rules that really run. The price ticks every second, your orders are simulated, and if you break a rule the fee you would have lost goes into your jar instead. No broker, no real money."
        />

        <div className="reveal" ref={bodyRef}>
          {!loggedIn ? (
            <TerminalAuth account={sim.account} onAuthed={onAuthed} />
          ) : (
            <>
              <div className="panel term-top">
                <div className="term-who">
                  <span className="term-avatar" aria-hidden="true">
                    {sim.account!.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <div className="micro mono">DEMO ACCOUNT · NOTHING LEAVES YOUR BROWSER</div>
                    <strong>{sim.account!.name}</strong> <span className="mono term-mail">{sim.account!.email}</span>
                  </div>
                </div>
                <div className="term-top-right">
                  <span className="net-pill mono">
                    <span className="dot" /> SIMULATION · NO REAL BROKER
                  </span>
                  <button type="button" className="btn-mini" onClick={logout}>
                    Log out
                  </button>
                </div>
              </div>

              {!run && (
                <div className="panel term-start">
                  <div>
                    <div className="micro mono lime">READY WHEN YOU ARE</div>
                    <h3 className="panel-title">START A {rules.label} CHALLENGE (SIM)</h3>
                    <p className="panel-note">
                      Uses the size you picked at the checkout. No fee is charged here: the fee is only a number that goes
                      into your jar if this simulated account fails.
                    </p>
                    <div className="term-rules-list mono">
                      <span>
                        ACCOUNT SIZE <b>{formatUSD(rules.size)}</b>
                      </span>
                      <span>
                        PROFIT TARGET <b>+{formatUSD(rules.target)}</b>
                      </span>
                      <span>
                        DAILY LOSS LIMIT <b>−{formatUSD(rules.dailyLoss)}</b>
                      </span>
                      <span>
                        MAX LOSS LIMIT <b>−{formatUSD(rules.maxLoss)}</b>
                      </span>
                      <span>
                        FEE IF YOU FAIL <b>+{formatUSD(rules.fee)} TO YOUR JAR</b>
                      </span>
                    </div>
                  </div>
                  <div className="term-start-actions">
                    <button type="button" className="btn btn-lime btn-xl" onClick={startRun}>
                      Start {rules.label} challenge <span aria-hidden="true">→</span>
                    </button>
                    <a className="btn btn-ghost" href="#challenge">
                      Change size in checkout
                    </a>
                  </div>
                </div>
              )}

              {run && run.status !== 'active' && (
                <div className={`panel term-result ${run.status}`}>
                  <div>
                    <div className="micro mono">{run.status === 'passed' ? 'RESULT · CHALLENGE PASSED' : 'RESULT · CHALLENGE FAILED'}</div>
                    <h3 className="term-result-title">
                      {run.status === 'passed' ? 'YOU BEAT THE SIMULATED RULES.' : `THE ${formatUSD(rules.fee)} FEE STAYED YOURS.`}
                    </h3>
                    <p className="panel-note">{run.reason}</p>
                    <p className="term-payout mono">
                      {run.status === 'failed' ? (
                        <>
                          <span className="lime">+{formatUSD(rules.fee)}</span> ADDED TO YOUR JAR · FAILED FEE KEPT
                        </>
                      ) : (
                        <>
                          <span className="lime">PASSED</span> MARKED ON THIS DEVICE · NO REAL PAYOUT
                        </>
                      )}
                    </p>
                  </div>
                  <div className="term-result-actions">
                    <button type="button" className="btn btn-lime" onClick={startRun}>
                      Start another {rules.label} challenge
                    </button>
                    <a className="btn btn-ghost" href="#challenge">
                      Pick another size
                    </a>
                    <a className="btn btn-ghost" href="#jar">
                      See your jar
                    </a>
                  </div>
                </div>
              )}

              {run && (
                <TerminalBoard
                  run={run}
                  rules={rules}
                  active={active}
                  equity={equity}
                  floating={floating}
                  day={day}
                  lots={lots}
                  lotsNum={lotsNum}
                  lotErr={lotErr}
                  change={change}
                  onLots={setLots}
                  onTrade={trade}
                  onClose={closePos}
                  onAbandon={abandon}
                />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
