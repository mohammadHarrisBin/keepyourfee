import { Wallet } from 'ethers';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type EntryKind = 'keep' | 'burn';
export type EntrySource = 'keep' | 'burn' | 'record';

export interface Entry {
  id: string;
  kind: EntryKind;
  amount: number;
  label: string;
  ts: number;
  source: EntrySource;
}

export interface WalletInfo {
  address: string;
  privateKey: string;
  createdAt: number;
}

export interface AppState {
  version: 1;
  entries: Entry[];
  wallet: WalletInfo | null;
  tierId: string;
}

export interface Tier {
  id: string;
  size: number;
  label: string;
  fee: number;
  targetPct: number;
  dailyLossPct: number;
  maxLossPct: number;
  minDays: number;
}

export interface Summary {
  saved: number;
  burned: number;
  total: number;
  keptCount: number;
  burnedCount: number;
  savedAsChallenges: number;
  keptSharePct: number | null;
}

export interface SeriesPoint {
  ts: number;
  kept: number;
  burned: number;
}

export interface Milestone {
  prev: number;
  next: number;
  name: string;
  progress: number;
  complete: boolean;
}

export interface ShareData {
  v: 1;
  s: number;
  k: number;
  b: number;
}

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

export const STORAGE_KEY = 'keepyourfee:v1';
export const REFERENCE_TIER_ID = '25k';
export const REPO_URL = 'https://github.com/mohammadHarrisBin/keepyourfee';
export const DAY_MS = 86_400_000;

/** Typical evaluation prices, rounded to look like the real thing. */
export const TIERS: Tier[] = [
  { id: '5k', size: 5_000, label: '5K', fee: 49, targetPct: 8, dailyLossPct: 5, maxLossPct: 10, minDays: 3 },
  { id: '10k', size: 10_000, label: '10K', fee: 89, targetPct: 8, dailyLossPct: 5, maxLossPct: 10, minDays: 3 },
  { id: '25k', size: 25_000, label: '25K', fee: 179, targetPct: 8, dailyLossPct: 5, maxLossPct: 10, minDays: 4 },
  { id: '50k', size: 50_000, label: '50K', fee: 299, targetPct: 8, dailyLossPct: 5, maxLossPct: 10, minDays: 4 },
  { id: '100k', size: 100_000, label: '100K', fee: 499, targetPct: 8, dailyLossPct: 5, maxLossPct: 10, minDays: 5 },
];

export const MILESTONES: Array<{ at: number; name: string }> = [
  { at: 500, name: 'First $500 kept' },
  { at: 1_000, name: '$1,000 kept' },
  { at: 2_500, name: '$2,500 kept' },
  { at: 5_000, name: '$5,000 kept' },
  { at: 10_000, name: '$10,000 kept' },
  { at: 25_000, name: '$25,000 kept — a funded 25K, paid by you, to you' },
];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getTier(id: string): Tier {
  return TIERS.find((t) => t.id === id) ?? TIERS.find((t) => t.id === REFERENCE_TIER_ID) ?? TIERS[0];
}

export function formatUSD(n: number): string {
  const value = Number.isFinite(n) ? n : 0;
  const whole = Math.abs(value % 1) < 0.005;
  return (
    '$' +
    value.toLocaleString('en-US', {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    })
  );
}

export function formatDate(ts: number, opts: { withYear?: boolean } = {}): string {
  return new Date(ts).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: opts.withYear ? 'numeric' : undefined,
  });
}

export function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function shortAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window !== 'undefined' && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function uid(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/* ------------------------------------------------------------------ */
/* Tiers & labels                                                      */
/* ------------------------------------------------------------------ */

export function keepLabel(tier: Tier): string {
  return `Kept a ${tier.label} challenge fee`;
}

export function burnLabel(tier: Tier): string {
  return `${tier.label} challenge — paid anyway`;
}

/* ------------------------------------------------------------------ */
/* Wallet (local only, no network, no custody)                         */
/* ------------------------------------------------------------------ */

export function createWallet(): WalletInfo {
  const wallet = Wallet.createRandom();
  return {
    address: wallet.address,
    privateKey: wallet.privateKey,
    createdAt: Date.now(),
  };
}

/* ------------------------------------------------------------------ */
/* Summaries                                                           */
/* ------------------------------------------------------------------ */

export function summarize(entries: Entry[]): Summary {
  let saved = 0;
  let burned = 0;
  let keptCount = 0;
  let burnedCount = 0;
  for (const e of entries) {
    if (e.kind === 'keep') {
      saved += e.amount;
      keptCount += 1;
    } else {
      burned += e.amount;
      burnedCount += 1;
    }
  }
  saved = round2(saved);
  burned = round2(burned);
  const total = round2(saved + burned);
  const refFee = getTier(REFERENCE_TIER_ID).fee;
  return {
    saved,
    burned,
    total,
    keptCount,
    burnedCount,
    savedAsChallenges: refFee > 0 ? Math.floor(saved / refFee) : 0,
    keptSharePct: total > 0 ? Math.round((saved / total) * 100) : null,
  };
}

/** Add an entry to a ledger. Returns a new array, sorted by time. */
export function addEntry(entries: Entry[], entry: Entry): Entry[] {
  return [...entries, entry].sort((a, b) => a.ts - b.ts);
}

export function removeEntry(entries: Entry[], id: string): Entry[] {
  return entries.filter((e) => e.id !== id);
}

/** Cumulative kept/burned points for the running-total chart. */
export function buildSeries(entries: Entry[], now: number = Date.now()): SeriesPoint[] {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => a.ts - b.ts);
  const first = sorted[0].ts;
  const points: SeriesPoint[] = [{ ts: first - DAY_MS, kept: 0, burned: 0 }];
  let kept = 0;
  let burned = 0;
  for (const e of sorted) {
    if (e.kind === 'keep') kept = round2(kept + e.amount);
    else burned = round2(burned + e.amount);
    const last = points[points.length - 1];
    if (last.ts === e.ts) {
      last.kept = kept;
      last.burned = burned;
    } else {
      points.push({ ts: e.ts, kept, burned });
    }
  }
  const lastTs = sorted[sorted.length - 1].ts;
  const end = Math.max(now, lastTs);
  const last = points[points.length - 1];
  if (last.ts < end) points.push({ ts: end, kept: last.kept, burned: last.burned });
  return points;
}

/** Where the jar sits between savings milestones. */
export function milestoneFor(saved: number): Milestone {
  const value = Math.max(0, saved);
  let prev = 0;
  for (const m of MILESTONES) {
    if (value < m.at) {
      return {
        prev,
        next: m.at,
        name: m.name,
        progress: Math.max(0, Math.min(1, (value - prev) / (m.at - prev))),
        complete: false,
      };
    }
    prev = m.at;
  }
  const top = MILESTONES[MILESTONES.length - 1];
  return { prev, next: top.at, name: top.name, progress: 1, complete: true };
}

/** Nice axis ceiling: 1, 2, 2.5 or 5 × 10^n. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 100;
  const exp = Math.floor(Math.log10(value));
  const base = Math.pow(10, exp);
  const frac = value / base;
  const step = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
  return step * base;
}

/* ------------------------------------------------------------------ */
/* Share links (totals only — never the key or address)                */
/* ------------------------------------------------------------------ */

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeShare(data: ShareData): string {
  const clean: ShareData = {
    v: 1,
    s: Math.max(0, round2(Number.isFinite(data.s) ? data.s : 0)),
    k: Math.max(0, Math.round(Number.isFinite(data.k) ? data.k : 0)),
    b: Math.max(0, round2(Number.isFinite(data.b) ? data.b : 0)),
  };
  return toBase64Url(JSON.stringify(clean));
}

export function decodeShare(encoded: string | null | undefined): ShareData | null {
  if (!encoded) return null;
  const raw = fromBase64Url(encoded.trim());
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ShareData> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.v !== 1) return null;
    const { s, k, b } = parsed;
    if (typeof s !== 'number' || !Number.isFinite(s) || s < 0 || s > 1e9) return null;
    if (typeof k !== 'number' || !Number.isFinite(k) || k < 0 || k > 1e6) return null;
    if (typeof b !== 'number' || !Number.isFinite(b) || b < 0 || b > 1e9) return null;
    return { v: 1, s: round2(s), k: Math.round(k), b: round2(b) };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Demo ledger (for the empty chart)                                   */
/* ------------------------------------------------------------------ */

export function makeDemoEntries(now: number = Date.now()): Entry[] {
  const rows: Array<[EntryKind, number, string, number, EntrySource]> = [
    ['burn', 89, '10K challenge — first try', 38, 'record'],
    ['burn', 179, '25K challenge — reset', 31, 'record'],
    ['burn', 179, '25K challenge — one more reset', 24, 'record'],
    ['burn', 299, '50K challenge — tilt buy', 17, 'record'],
    ['keep', 89, 'Kept a 10K challenge fee', 13, 'keep'],
    ['keep', 179, 'Kept a 25K challenge fee', 10, 'keep'],
    ['keep', 49, 'Kept a 5K challenge fee', 8, 'keep'],
    ['keep', 179, 'Kept a 25K challenge fee', 6, 'keep'],
    ['keep', 299, 'Kept a 50K challenge fee', 3.5, 'keep'],
    ['keep', 179, 'Kept a 25K challenge fee', 1.2, 'keep'],
  ];
  return rows.map(([kind, amount, label, daysAgo, source], i) => ({
    id: `demo-${i + 1}`,
    kind,
    amount,
    label,
    ts: now - Math.round(daysAgo * DAY_MS),
    source,
  }));
}

/* ------------------------------------------------------------------ */
/* Local storage                                                       */
/* ------------------------------------------------------------------ */

export function defaultState(): AppState {
  return { version: 1, entries: [], wallet: null, tierId: REFERENCE_TIER_ID };
}

function sanitizeEntry(input: unknown): Entry | null {
  if (!input || typeof input !== 'object') return null;
  const e = input as Record<string, unknown>;
  if (e.kind !== 'keep' && e.kind !== 'burn') return null;
  const amount = typeof e.amount === 'number' ? e.amount : Number(e.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const ts = typeof e.ts === 'number' && Number.isFinite(e.ts) ? e.ts : Date.now();
  const label = typeof e.label === 'string' && e.label.trim() ? e.label.trim().slice(0, 80) : e.kind === 'keep' ? 'Kept a challenge fee' : 'Prop firm fee';
  const source: EntrySource = e.source === 'keep' || e.source === 'burn' || e.source === 'record' ? e.source : e.kind;
  return {
    id: typeof e.id === 'string' && e.id ? e.id.slice(0, 64) : uid(),
    kind: e.kind,
    amount: round2(Math.min(amount, 1e9)),
    label,
    ts,
    source,
  };
}

export function sanitizeState(input: unknown): AppState {
  const fallback = defaultState();
  if (!input || typeof input !== 'object') return fallback;
  const obj = input as Record<string, unknown>;
  const entries = Array.isArray(obj.entries)
    ? obj.entries
        .map(sanitizeEntry)
        .filter((e): e is Entry => e !== null)
        .slice(0, 5000)
    : [];
  let wallet: WalletInfo | null = null;
  const w = obj.wallet;
  if (w && typeof w === 'object') {
    const rec = w as Record<string, unknown>;
    if (
      typeof rec.address === 'string' &&
      rec.address.startsWith('0x') &&
      rec.address.length >= 20 &&
      typeof rec.privateKey === 'string' &&
      rec.privateKey.startsWith('0x') &&
      rec.privateKey.length >= 20
    ) {
      wallet = {
        address: rec.address,
        privateKey: rec.privateKey,
        createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : Date.now(),
      };
    }
  }
  const tierId = typeof obj.tierId === 'string' && TIERS.some((t) => t.id === obj.tierId) ? obj.tierId : fallback.tierId;
  return { version: 1, entries, wallet, tierId };
}

export function loadState(): AppState {
  try {
    if (typeof localStorage === 'undefined') return defaultState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return sanitizeState(JSON.parse(raw) as unknown);
  } catch {
    return defaultState();
  }
}

export function saveState(state: AppState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked — the app still works for this session */
  }
}
