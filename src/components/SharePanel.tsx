import { useEffect, useRef, useState } from 'react';
import { copyToClipboard, encodeShare, formatUSD, type Summary } from '../lib/keep';
import { drawShareCard } from '../lib/shareCard';

export function SharePanel({ summary, address }: { summary: Summary; address: string | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState<'idle' | 'done' | 'fail'>('idle');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    void drawShareCard(canvas, {
      saved: summary.saved,
      burned: summary.burned,
      keptCount: summary.keptCount,
      burnedCount: summary.burnedCount,
      savedAsChallenges: summary.savedAsChallenges,
      address,
      now: Date.now(),
    });
  }, [summary.saved, summary.burned, summary.keptCount, summary.burnedCount, summary.savedAsChallenges, address]);

  const buildUrl = () => {
    const payload = encodeShare({ v: 1, s: summary.saved, k: summary.keptCount, b: summary.burned });
    return `${window.location.origin}${window.location.pathname}?share=${payload}`;
  };

  const shareText = () => {
    const count = summary.keptCount;
    return `Fail the challenge. Keep the fee.\nI kept ${formatUSD(summary.saved)} in prop firm fees instead of buying ${count} more challenge${count === 1 ? '' : 's'}.`;
  };

  const onDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'keepyourfee-card.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  };

  const onCopyLink = async () => {
    const ok = await copyToClipboard(buildUrl());
    setCopied(ok ? 'done' : 'fail');
    window.setTimeout(() => setCopied('idle'), 2200);
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const onNativeShare = async () => {
    try {
      await navigator.share({ title: 'KeepYourFee', text: shareText(), url: buildUrl() });
    } catch {
      /* the user closed the share sheet */
    }
  };

  return (
    <div className="share-grid panel">
      <div className="share-preview">
        <canvas ref={canvasRef} className="share-canvas" aria-label="Your shareable savings card preview" />
      </div>
      <div className="share-actions">
        <div className="micro mono lime">READY TO POST</div>
        <h3 className="panel-title">YOUR SAVINGS CARD</h3>
        <p className="panel-note">
          A 1200×630 receipt with your number on it. Download the PNG, or copy a read-only link that shows your totals to anyone who opens it.
        </p>
        <div className="share-btns">
          <button type="button" className="btn btn-lime btn-block" onClick={onDownload}>
            Download card (PNG)
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={onCopyLink}>
            {copied === 'done' ? 'Link copied ✓' : copied === 'fail' ? 'Copy failed — try again' : 'Copy share link'}
          </button>
          {canShare && (
            <button type="button" className="btn btn-ghost btn-block" onClick={onNativeShare}>
              Share…
            </button>
          )}
        </div>
        <p className="share-privacy mono">LINK CARRIES TOTALS ONLY · NO KEY · NO ADDRESS</p>
      </div>
    </div>
  );
}
