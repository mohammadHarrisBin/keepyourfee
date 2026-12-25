import { type MouseEvent } from 'react';
import { SectionHead, CheckIcon } from './parts';
import { useReveal } from '../lib/useReveal';
import { TIERS, formatUSD, type Tier } from '../lib/keep';

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export function Hero() {
  const copyRef = useReveal<HTMLDivElement>();
  const artRef = useReveal<HTMLDivElement>();
  return (
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-copy reveal" ref={copyRef}>
          <div className="kicker mono">
            <span className="pulse-dot" /> PROP-FIRM CHALLENGE CHECKOUT · RE-ENGINEERED
          </div>
          <h1>
            FAIL THE
            <br />
            CHALLENGE.
            <br />
            <span className="lime">KEEP THE FEE.</span>
          </h1>
          <p className="lede">
            A prop firm sells you a shot at a funded account. Most buyers fail the challenge and buy it again.
            KeepYourFee is the same checkout with one change: the fee goes into a jar in <strong>your</strong> wallet
            instead of theirs.
          </p>
          <div className="cta-row">
            <a className="btn btn-lime btn-xl" href="#challenge">
              Pick a challenge <span aria-hidden="true">↓</span>
            </a>
            <a className="btn btn-ghost" href="#truth">
              Wait, is this a prop firm?
            </a>
          </div>
          <ul className="hero-facts">
            <li>
              <CheckIcon /> Not a real prop firm
            </li>
            <li>
              <CheckIcon /> No real payments
            </li>
            <li>
              <CheckIcon /> No custody
            </li>
          </ul>
        </div>

        <div className="hero-art reveal" ref={artRef}>
          <div
            className="receipt"
            role="img"
            aria-label="Example receipt: a 25K challenge fee of 179 dollars is kept by you instead of paid to a prop firm."
          >
            <div className="receipt-head">
              <span className="mono">ORDER #KYF-0025</span>
              <span className="mono lime">EVAL · 25K</span>
            </div>
            <div className="receipt-row">
              <span>25K challenge fee</span>
              <span className="mono">$179.00</span>
            </div>
            <div className="receipt-row">
              <span>Profit target (8%)</span>
              <span className="mono">$2,000.00</span>
            </div>
            <div className="receipt-row">
              <span>Your odds of a payout</span>
              <span className="mono">low</span>
            </div>
            <div className="receipt-row strike">
              <span>Paid to prop firm</span>
              <span className="mono">$179.00</span>
            </div>
            <div className="receipt-row total">
              <span>Kept by you</span>
              <span className="mono lime">$179.00</span>
            </div>
            <div className="receipt-rule" />
            <div className="receipt-foot mono">
              <span className="lime">✓</span> NOT CHARGED · STAYS WITH YOU
              <span className="caret" aria-hidden="true" />
            </div>
            <div className="stamp">FEE KEPT</div>
          </div>
          <div className="hero-note mono">
            <span className="lime">NO BACKEND.</span> YOUR BROWSER IS THE VAULT.
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 01 — Challenge picker                                               */
/* ------------------------------------------------------------------ */

export function ChallengeSection({
  tier,
  onSelect,
  onKeep,
  onBurn,
}: {
  tier: Tier;
  onSelect: (id: string) => void;
  onKeep: (ev: MouseEvent<HTMLButtonElement>) => void;
  onBurn: () => void;
}) {
  const headRef = useReveal<HTMLDivElement>();
  const tiersRef = useReveal<HTMLDivElement>();
  const checkoutRef = useReveal<HTMLDivElement>();
  return (
    <section className="section" id="challenge">
      <div className="container">
        <SectionHead
          headRef={headRef}
          num="01"
          kicker="PICK YOUR CHALLENGE"
          title={
            <>
              THE FEE IS THE ONLY <span className="lime">GUARANTEED LOSS.</span>
            </>
          }
          note="Real-ish account sizes at real-ish prices. Pick the one you were about to buy. Then do not buy it."
        />
        <div className="tiers reveal" ref={tiersRef} role="radiogroup" aria-label="Challenge size">
          {TIERS.map((t) => {
            const selected = t.id === tier.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="tier"
                onClick={() => onSelect(t.id)}
              >
                <span className="tier-badge" aria-hidden="true">
                  SELECTED
                </span>
                <span className="tier-top">
                  <span className="mono">CHALLENGE</span>
                  <span className="mono dim">KYF-{t.label}</span>
                </span>
                <span className="tier-size">{t.label}</span>
                <span className="tier-sub mono">${t.size.toLocaleString('en-US')} account</span>
                <span className="tier-fee">
                  <span className="mono">{formatUSD(t.fee)}</span>
                  <small>fee</small>
                </span>
                <span className="tier-rules">
                  <span>
                    <i>Target</i>
                    <b>{t.targetPct}%</b>
                  </span>
                  <span>
                    <i>Daily loss</i>
                    <b>{t.dailyLossPct}%</b>
                  </span>
                  <span>
                    <i>Max loss</i>
                    <b>{t.maxLossPct}%</b>
                  </span>
                  <span>
                    <i>Min days</i>
                    <b>{t.minDays}</b>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="checkout reveal" ref={checkoutRef}>
          <div className="checkout-info">
            <div className="micro mono lime">YOUR CHECKOUT</div>
            <div className="checkout-title">
              <span className="checkout-tier">{tier.label} CHALLENGE</span>
              <span className="checkout-fee mono">{formatUSD(tier.fee)}</span>
            </div>
            <p className="checkout-note">Same rules as the real thing. The difference: this fee stays yours.</p>
          </div>
          <div className="checkout-actions">
            <button type="button" className="btn btn-lime btn-xl" onClick={onKeep}>
              Keep the {formatUSD(tier.fee)} <span aria-hidden="true">→</span>
            </button>
            <button type="button" className="btn btn-burn" onClick={onBurn}>
              or pay it to a prop firm anyway
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
