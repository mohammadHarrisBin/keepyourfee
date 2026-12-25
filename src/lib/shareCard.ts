import { formatDate, formatUSD, shortAddress } from './keep';

export interface ShareCardOptions {
  saved: number;
  burned: number;
  keptCount: number;
  burnedCount: number;
  savedAsChallenges: number;
  address: string | null;
  now?: number;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Draws the 1200×630 share card onto a canvas using the app's own fonts and colours. */
export async function drawShareCard(canvas: HTMLCanvasElement, o: ShareCardOptions): Promise<void> {
  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const now = o.now ?? Date.now();
  try {
    await Promise.all([
      document.fonts.load('400 140px Anton'),
      document.fonts.load('600 32px Barlow'),
      document.fonts.load('500 20px "JetBrains Mono Variable"'),
      document.fonts.load('700 20px "JetBrains Mono Variable"'),
    ]);
  } catch {
    /* fallback fonts are fine */
  }

  const LIME = '#c8ff2e';
  const PAPER = '#f3f5ec';
  const INK = '#07090b';
  const MUTE = '#96a39b';
  const MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';
  const DISPLAY = 'Anton, "Arial Narrow", Impact, sans-serif';
  const BODY = 'Barlow, "Segoe UI", sans-serif';
  const spacing = (value: string) => {
    try {
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value;
    } catch {
      /* older canvas implementations */
    }
  };

  // background
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(226,255,180,0.07)';
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  let glow = ctx.createRadialGradient(W - 40, 10, 0, W - 40, 10, 560);
  glow.addColorStop(0, 'rgba(200,255,46,0.22)');
  glow.addColorStop(1, 'rgba(200,255,46,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  glow = ctx.createRadialGradient(20, H - 10, 0, 20, H - 10, 480);
  glow.addColorStop(0, 'rgba(255,92,69,0.16)');
  glow.addColorStop(1, 'rgba(255,92,69,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 26, 26, W - 52, H - 52, 26);
  ctx.strokeStyle = 'rgba(226,255,180,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = 62;
  ctx.textBaseline = 'alphabetic';

  // mark
  ctx.fillStyle = LIME;
  roundRect(ctx, left, 54, 46, 46, 13);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `400 31px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText('K', left + 23, 89);

  // wordmark
  ctx.textAlign = 'left';
  ctx.font = `400 29px ${DISPLAY}`;
  ctx.fillStyle = PAPER;
  const wKeep = ctx.measureText('KEEP YOUR ').width;
  ctx.fillText('KEEP YOUR ', left + 60, 88);
  ctx.fillStyle = LIME;
  ctx.fillText('FEE', left + 60 + wKeep, 88);

  // receipt tag
  spacing('2px');
  ctx.textAlign = 'right';
  ctx.fillStyle = MUTE;
  ctx.font = `500 16px ${MONO}`;
  ctx.fillText(`#SAVINGS-RECEIPT · ${formatDate(now, { withYear: true }).toUpperCase()}`, W - 62, 84);
  spacing('0px');

  // label with accent bar
  ctx.fillStyle = LIME;
  roundRect(ctx, left, 163, 7, 30, 3.5);
  ctx.fill();
  spacing('3px');
  ctx.textAlign = 'left';
  ctx.font = `700 21px ${MONO}`;
  ctx.fillStyle = LIME;
  ctx.fillText('FEES I KEPT', left + 22, 188);
  spacing('0px');

  // big amount
  const amount = formatUSD(o.saved);
  let size = 176;
  ctx.font = `400 ${size}px ${DISPLAY}`;
  while (ctx.measureText(amount).width > 640 && size > 84) {
    size -= 8;
    ctx.font = `400 ${size}px ${DISPLAY}`;
  }
  ctx.fillStyle = PAPER;
  ctx.fillText(amount, left - 4, 356);

  // stamp badge
  ctx.save();
  ctx.translate(1000, 316);
  ctx.rotate(-0.17);
  ctx.strokeStyle = 'rgba(200,255,46,0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(200,255,46,0.45)';
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LIME;
  ctx.textAlign = 'center';
  ctx.font = `400 56px ${DISPLAY}`;
  ctx.fillText('100%', 0, 8);
  spacing('4px');
  ctx.font = `700 19px ${MONO}`;
  ctx.fillText('KEPT', 0, 42);
  spacing('0px');
  ctx.restore();

  // subline
  const sub =
    o.keptCount > 0
      ? `in prop firm fees instead of buying ${o.keptCount} more challenge${o.keptCount === 1 ? '' : 's'}.`
      : 'kept so far. Zero challenge fees burned.';
  let subSize = 33;
  ctx.font = `600 ${subSize}px ${BODY}`;
  while (ctx.measureText(sub).width > W - 130 && subSize > 22) {
    subSize -= 2;
    ctx.font = `600 ${subSize}px ${BODY}`;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.fillText(sub, left, 424);

  // stat pills
  const pills: Array<{ text: string; fg: string; bg: string; border: string }> = [
    {
      text: `${o.keptCount} challenge${o.keptCount === 1 ? '' : 's'} skipped`,
      fg: LIME,
      bg: 'rgba(200,255,46,0.10)',
      border: 'rgba(200,255,46,0.55)',
    },
    {
      text: o.burned > 0 ? `${formatUSD(o.burned)} burned before that` : '$0 burned so far',
      fg: '#ff9d8f',
      bg: 'rgba(255,92,69,0.12)',
      border: 'rgba(255,92,69,0.55)',
    },
  ];
  if (o.savedAsChallenges > 0) {
    pills.push({
      text: `= ${o.savedAsChallenges} × 25K challenge${o.savedAsChallenges === 1 ? '' : 's'}`,
      fg: PAPER,
      bg: 'rgba(255,255,255,0.03)',
      border: 'rgba(226,255,180,0.28)',
    });
  }
  const pillH = 54;
  const pillY = 468;
  const gap = 14;
  let pillFont = 20;
  let pillPadX = 22;
  const measurePills = (fs: number) => {
    ctx.font = `600 ${fs}px ${MONO}`;
    return pills.reduce((sum, p) => sum + ctx.measureText(p.text).width + pillPadX * 2, 0) + gap * (pills.length - 1);
  };
  while (measurePills(pillFont) > W - 124 && pillFont > 14) {
    pillFont -= 1;
    pillPadX = Math.max(14, pillPadX - 1);
  }
  ctx.font = `600 ${pillFont}px ${MONO}`;
  ctx.textBaseline = 'middle';
  let px = left;
  for (const p of pills) {
    const tw = ctx.measureText(p.text).width;
    const pw = tw + pillPadX * 2;
    ctx.fillStyle = p.bg;
    roundRect(ctx, px, pillY, pw, pillH, pillH / 2);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, pillY, pw, pillH, pillH / 2);
    ctx.stroke();
    ctx.fillStyle = p.fg;
    ctx.textAlign = 'left';
    ctx.fillText(p.text, px + pillPadX, pillY + pillH / 2 + 1);
    px += pw + gap;
  }
  ctx.textBaseline = 'alphabetic';

  // footer
  ctx.strokeStyle = 'rgba(226,255,180,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, 558);
  ctx.lineTo(W - left, 558);
  ctx.stroke();
  spacing('1px');
  ctx.fillStyle = MUTE;
  ctx.font = `500 17px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(o.address ? `wallet ${shortAddress(o.address)} · local only` : 'no wallet · local ledger only', left, 594);
  spacing('0px');
  ctx.fillStyle = LIME;
  ctx.font = `400 23px ${DISPLAY}`;
  ctx.textAlign = 'right';
  ctx.fillText('FAIL THE CHALLENGE. KEEP THE FEE.', W - left, 595);
}
