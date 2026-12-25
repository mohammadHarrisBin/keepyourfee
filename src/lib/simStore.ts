import { TIERS, round2 } from './keep';
import {
  MAX_LOTS,
  MAX_OPEN,
  MAX_TICKS,
  MIN_LOTS,
  SIM_KEY,
  START_PRICE,
  rulesForId,
  type Position,
  type RunStatus,
  type SimAccount,
  type SimRun,
  type SimState,
  type Trade,
} from './sim';

/* ------------------------------------------------------------------ */
/* Local demo account                                                  */
/* ------------------------------------------------------------------ */

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Builds a local demo account. No password is stored and nothing leaves the browser. */
export function createAccount(email: string, name: string): SimAccount {
  const clean = email.trim().toLowerCase();
  const cleanName = name.trim().slice(0, 40) || clean.split('@')[0].slice(0, 40) || 'trader';
  return { email: clean, name: cleanName, createdAt: Date.now() };
}

/* ------------------------------------------------------------------ */
/* Local storage                                                       */
/* ------------------------------------------------------------------ */

export function defaultSimState(): SimState {
  return { account: null, session: false, run: null };
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function cleanPosition(input: unknown): Position | null {
  if (!input || typeof input !== 'object') return null;
  const p = input as Record<string, unknown>;
  if (p.side !== 'buy' && p.side !== 'sell') return null;
  const lots = num(p.lots, NaN);
  const entry = num(p.entry, NaN);
  if (!Number.isFinite(lots) || !Number.isFinite(entry) || entry <= 0) return null;
  return {
    id: typeof p.id === 'string' && p.id ? p.id.slice(0, 64) : `pos-${Math.random().toString(36).slice(2, 10)}`,
    side: p.side,
    lots: Math.max(MIN_LOTS, Math.min(MAX_LOTS, round2(lots))),
    entry,
    openedAt: num(p.openedAt, Date.now()),
  };
}

function cleanTrade(input: unknown): Trade | null {
  if (!input || typeof input !== 'object') return null;
  const t = input as Record<string, unknown>;
  if (t.side !== 'buy' && t.side !== 'sell') return null;
  const lots = num(t.lots, NaN);
  const entry = num(t.entry, NaN);
  const exit = num(t.exit, NaN);
  const pnl = num(t.pnl, NaN);
  if (![lots, entry, exit, pnl].every(Number.isFinite)) return null;
  return {
    id: typeof t.id === 'string' ? t.id.slice(0, 64) : 'trade',
    side: t.side,
    lots,
    entry,
    exit,
    pnl,
    openedAt: num(t.openedAt, Date.now()),
    closedAt: num(t.closedAt, Date.now()),
  };
}

function cleanRun(input: unknown): SimRun | null {
  if (!input || typeof input !== 'object') return null;
  const r = input as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) return null;
  if (typeof r.tierId !== 'string' || !TIERS.some((t) => t.id === r.tierId)) return null;
  const rules = rulesForId(r.tierId);
  const initial = num(r.initial, rules.size);
  const ticks = Array.isArray(r.ticks)
    ? r.ticks.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0).slice(-MAX_TICKS)
    : [];
  const price = num(r.price, ticks[ticks.length - 1] ?? START_PRICE);
  const seed = num(r.seed, 1);
  const status: RunStatus = r.status === 'passed' || r.status === 'failed' ? r.status : 'active';
  return {
    id: r.id.slice(0, 80),
    tierId: r.tierId,
    seed,
    rng: num(r.rng, seed),
    startedAt: num(r.startedAt, Date.now()),
    initial,
    balance: num(r.balance, initial),
    dayStart: num(r.dayStart, initial),
    price,
    open: num(r.open, ticks[0] ?? price),
    ticks: ticks.length > 0 ? ticks : [price],
    positions: Array.isArray(r.positions)
      ? r.positions.map(cleanPosition).filter((p): p is Position => p !== null).slice(0, MAX_OPEN)
      : [],
    history: Array.isArray(r.history)
      ? r.history.map(cleanTrade).filter((t): t is Trade => t !== null).slice(-200)
      : [],
    status,
    endedAt: status === 'active' ? null : num(r.endedAt, Date.now()),
    reason: typeof r.reason === 'string' ? r.reason.slice(0, 300) : null,
    jarCredited: r.jarCredited === true,
  };
}

export function sanitizeSimState(input: unknown): SimState {
  if (!input || typeof input !== 'object') return defaultSimState();
  const obj = input as Record<string, unknown>;
  let account: SimAccount | null = null;
  if (obj.account && typeof obj.account === 'object') {
    const a = obj.account as Record<string, unknown>;
    if (typeof a.email === 'string' && isValidEmail(a.email)) {
      const email = a.email.trim().toLowerCase();
      account = {
        email,
        name: typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 40) : email.split('@')[0].slice(0, 40) || 'trader',
        createdAt: num(a.createdAt, Date.now()),
      };
    }
  }
  return {
    account,
    session: account !== null && obj.session === true,
    run: cleanRun(obj.run),
  };
}

export function loadSimState(): SimState {
  try {
    if (typeof localStorage === 'undefined') return defaultSimState();
    const raw = localStorage.getItem(SIM_KEY);
    if (!raw) return defaultSimState();
    return sanitizeSimState(JSON.parse(raw) as unknown);
  } catch {
    return defaultSimState();
  }
}

export function saveSimState(state: SimState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SIM_KEY, JSON.stringify(state));
  } catch {
    /* storage blocked or full — the simulator still works for this session */
  }
}
