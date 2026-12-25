import { SectionHead } from './parts';
import { SharePanel } from '../components/SharePanel';
import { useReveal } from '../lib/useReveal';
import type { Summary, WalletInfo } from '../lib/keep';

/* ------------------------------------------------------------------ */
/* 04 — Share                                                          */
/* ------------------------------------------------------------------ */

export function ShareSection({
  summary,
  wallet,
  hasEntries,
}: {
  summary: Summary;
  wallet: WalletInfo | null;
  hasEntries: boolean;
}) {
  const headRef = useReveal<HTMLDivElement>();
  return (
    <section className="section" id="share">
      <div className="container">
        <SectionHead
          headRef={headRef}
          num="04"
          kicker="SHARE THE RECEIPT"
          title={
            <>
              POST THE NUMBER. <span className="lime">MAKE IT LOUD.</span>
            </>
          }
          note="Download a savings card or copy a link. The link carries totals only: kept, burned, count. Never your key or address."
        />
        {hasEntries ? <ShareReady summary={summary} wallet={wallet} /> : <ShareEmpty />}
      </div>
    </section>
  );
}

function ShareReady({ summary, wallet }: { summary: Summary; wallet: WalletInfo | null }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div className="reveal" ref={ref}>
      <SharePanel summary={summary} address={wallet?.address ?? null} />
    </div>
  );
}

function ShareEmpty() {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div className="panel share-empty reveal" ref={ref}>
      <div>
        <div className="micro mono">CARD LOCKED</div>
        <p>Keep a fee or record a past loss, and your savings card appears here, ready to post.</p>
      </div>
      <a className="btn btn-ghost" href="#challenge">
        Keep a fee first
      </a>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 05 — The truth                                                      */
/* ------------------------------------------------------------------ */

export function TruthSection() {
  const headRef = useReveal<HTMLDivElement>();
  const cardsRef = useReveal<HTMLDivElement>();
  const fineRef = useReveal<HTMLDivElement>();
  return (
    <section className="section" id="truth">
      <div className="container">
        <SectionHead
          headRef={headRef}
          num="05"
          kicker="THE PART THAT ISN'T A JOKE"
          title={
            <>
              THE FEE IS CERTAIN. <span className="coral">THE PAYOUT IS NOT.</span>
            </>
          }
          note="Strip the stripes off a prop firm checkout and you get one product: a fee, paid up front, for a chance. KeepYourFee keeps the joke and drops the fee."
        />
        <div className="truth-grid reveal" ref={cardsRef}>
          <article className="panel truth-card">
            <div className="truth-num mono">A</div>
            <h3>THE FEE IS THE PRODUCT</h3>
            <p>
              Prop firms sell challenges. The fee is collected before you place a single trade. Most buyers fail,
              reset, and pay again. A payout is possible. The fee is certain.
            </p>
          </article>
          <article className="panel truth-card">
            <div className="truth-num mono">B</div>
            <h3>NO TRADING HAPPENS HERE</h3>
            <p>
              KeepYourFee is a checkout parody and a savings tracker. No orders, no market access, no funded accounts,
              no payouts. The only feature is keeping your money.
            </p>
          </article>
          <article className="panel truth-card">
            <div className="truth-num mono">C</div>
            <h3>ZERO CUSTODY</h3>
            <p>
              No backend, no accounts, no payments. Your wallet key and ledger live in this browser only. Clear the
              site data and they are gone. Nothing here touches real money.
            </p>
          </article>
        </div>
        <div className="panel fine-print reveal" ref={fineRef}>
          <div className="micro mono lime">THE FINE PRINT</div>
          <p>
            KeepYourFee is a parody and a personal savings tracker. It is not a prop firm, broker, exchange, or
            financial adviser. It does not offer trading, take payments, or hold funds. Any wallet is generated and
            stored locally in your browser; no blockchain transaction is made. If on-chain features are added later,
            they will use Base Sepolia testnet only and will say so plainly on this page. Nothing here is financial
            advice. Not affiliated with, or endorsed by, any real prop firm.{' '}
            <span className="mono">ENTERED ON YOUR OWN DEVICE, AT YOUR OWN RISK.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
