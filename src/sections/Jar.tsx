import { SectionHead, type ToastTone } from './parts';
import { Num } from '../components/Num';
import { JarVisual } from '../components/JarVisual';
import { useReveal } from '../lib/useReveal';
import { copyToClipboard, shortAddress, type Milestone, type WalletInfo } from '../lib/keep';

/* ------------------------------------------------------------------ */
/* 02 — Jar & local wallet                                             */
/* ------------------------------------------------------------------ */

export function JarSection({
  wallet,
  saved,
  keptCount,
  milestone,
  revealed,
  onToggleReveal,
  onGenerate,
  pushToast,
}: {
  wallet: WalletInfo | null;
  saved: number;
  keptCount: number;
  milestone: Milestone;
  revealed: boolean;
  onToggleReveal: () => void;
  onGenerate: () => void;
  pushToast: (text: string, tone?: ToastTone) => void;
}) {
  const headRef = useReveal<HTMLDivElement>();
  const copyRef = useReveal<HTMLDivElement>();
  const cardRef = useReveal<HTMLDivElement>();

  const copy = async (text: string, what: string) => {
    const ok = await copyToClipboard(text);
    if (ok) pushToast(`${what} copied.`, 'plain');
    else pushToast('Copy failed. Select the text and copy it manually.', 'coral');
  };

  return (
    <section className="section" id="jar">
      <div className="container">
        <SectionHead
          headRef={headRef}
          num="02"
          kicker="YOUR JAR"
          title={
            <>
              A WALLET YOU ACTUALLY <span className="lime">CONTROL.</span>
            </>
          }
          note="Every kept fee lands in a jar saved in your browser, next to a wallet key that was generated on your device. Nothing is sent to a server, because there is no server."
        />
        <div className="jar-grid">
          <div className="panel wallet-copy reveal" ref={copyRef}>
            <ul className="fact-list">
              <li>
                <span className="fact-ico mono">01</span>
                <div>
                  <strong>Keys made in your browser.</strong>
                  <p>A real EVM keypair, generated locally from your device's random source. The site never sees it.</p>
                </div>
              </li>
              <li>
                <span className="fact-ico mono">02</span>
                <div>
                  <strong>Saved on this device only.</strong>
                  <p>The key and the ledger live in this browser's local storage. No account, no login, no sync.</p>
                </div>
              </li>
              <li>
                <span className="fact-ico mono">03</span>
                <div>
                  <strong>No custody. No payments.</strong>
                  <p>KeepYourFee has no backend and takes no money. It cannot move, freeze or touch your jar.</p>
                </div>
              </li>
              <li>
                <span className="fact-ico mono">04</span>
                <div>
                  <strong>No chain transactions.</strong>
                  <p>
                    Nothing is sent on-chain. If an on-chain jar is ever added, it will run on Base Sepolia testnet
                    only, and this page will say so.
                  </p>
                </div>
              </li>
            </ul>
            <div className="callout">
              <strong className="mono">HEADS UP</strong>
              <p>
                The private key sits unencrypted in this browser. Treat this wallet as a novelty ledger, not a vault
                for real savings. Clear the site data and the key is gone forever.
              </p>
            </div>
          </div>

          <div className="panel jar-card reveal" ref={cardRef}>
            <div className="jar-stage">
              <JarVisual saved={saved} milestone={milestone} />
            </div>
            <div className="jar-total">
              <Num value={saved} className="jar-amount" />
              <span className="jar-total-label mono">IN YOUR JAR</span>
            </div>
            <div className="jar-progress">
              <div className="jar-progress-row mono">
                <span>{milestone.complete ? 'Milestone cleared' : `Next: ${milestone.name}`}</span>
                <span className="lime">{Math.round(milestone.progress * 100)}%</span>
              </div>
              <div className="meter">
                <span style={{ width: `${Math.max(saved > 0 ? 4 : 0, milestone.progress * 100)}%` }} />
              </div>
              <div className="jar-sub mono">
                {keptCount === 0
                  ? 'NO FEES KEPT YET'
                  : `${keptCount} FEE${keptCount === 1 ? '' : 'S'} KEPT · STILL 100% YOURS`}
              </div>
            </div>
            <div className="jar-divider" />
            {wallet ? (
              <div className="wallet-box">
                <div className="wallet-row">
                  <div>
                    <div className="micro mono">YOUR LOCAL WALLET</div>
                    <code className="addr">{shortAddress(wallet.address)}</code>
                  </div>
                  <div className="wallet-btns">
                    <button type="button" className="btn-mini" onClick={() => copy(wallet.address, 'Wallet address')}>
                      Copy address
                    </button>
                    <button type="button" className="btn-mini" onClick={onToggleReveal} aria-expanded={revealed}>
                      {revealed ? 'Hide key' : 'Reveal key'}
                    </button>
                  </div>
                </div>
                {revealed && (
                  <div className="key-box">
                    <div className="micro mono coral">PRIVATE KEY · KEEP IT PRIVATE</div>
                    <code className="key-value">{wallet.privateKey}</code>
                    <div className="wallet-btns">
                      <button type="button" className="btn-mini" onClick={() => copy(wallet.privateKey, 'Private key')}>
                        Copy key
                      </button>
                    </div>
                    <p className="key-warn">
                      Anyone with this key controls this address. On this site the address holds nothing of value unless
                      you send something to it. Do not send real funds.
                    </p>
                  </div>
                )}
                <div className="net-pill mono">
                  <span className="dot" /> NETWORK: NONE · LOCAL LEDGER ONLY
                </div>
              </div>
            ) : (
              <div className="wallet-empty">
                <div>
                  <div className="micro mono">NO WALLET YET</div>
                  <p>Your first kept fee creates one automatically. Or make it now.</p>
                </div>
                <button type="button" className="btn btn-ghost" onClick={onGenerate}>
                  Generate my local wallet
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
