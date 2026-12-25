import { formatUSD, getTier, round2, type Tier } from './keep';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Side = 'buy' | 'sell';
export type RunStatus = 'active' | 'passed' | 'failed';
export type Outcome = 'none' | 'passed' | 'failed';

export interface Position {
  id: string;
  side: Side;
  lots: number;
  entry: number;
  openedAt: number;
}

export interface Trade {
  id: string;
  side: Side;
  lots: number;
  entry: number;
  exit: number;
  pnl: number;
  openedAt: number;
  closedAt: number;
}

export interface SimRules {
  tierId: string;
  label: string;
  size: number;
  fee: number;
  target: number;
  dailyLoss: number;
  maxLoss: number;
  minDays: number;
}

export interface SimRun {
  id: string;
  tierId: string;
  seed: number;
  rng: number;
  startedAt: number;
  initial: number;
  balance: number;
  dayStart: number;
  price: number;
  open: number;
  ticks: number[];
  positions: Position[];
  history: Trade[];
  status: RunStatus;
  endedAt: number | null;
  reason: string | null;
  jarCredited: boolean;
}

export interface SimAccount {
  email: string;
  name: string;
  createdAt: number;
}

export interface SimState {
  account: SimAccount | null;
  session: boolean;
  run: SimRun | null;
}

export interface SimStep {
  run: SimRun;
  outcome: Outcome;
  reason: string | null;
}

export interface JarPayout {
  runId: string;
  tierId: string;
  amount: number;
  label: string;
}

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

export const SIM_KEY = 'keepyourfee:sim:v1';
export const SYMBOL = 'XAU/USD';
export const SYMBOL_NAME = 'Simulated gold';
export const CONTRACT = 100; // 1 lot = 100 ounces, so $1 of price = $100 per lot
export const MIN_LOTS = 0.01;
export const MAX_LOTS = 5;
export const MAX_OPEN = 8;
export const MAX_TICKS = 180;
export const TICK_MS = 1000;
export const START_PRICE = 2352.4;
const SIGMA = 0.0011;
const DRIFT = 0.000015;

/* ------------------------------------------------------------------ */
/* Rules (same percentages as the checkout tiers)                      */
/* ------------------------------------------------------------------ */

export function rulesFor(tier: Tier): SimRules {
  return {
    tierId: tier.id,
    label: tier.label,
    size: tier.size,
    fee: tier.fee,
    target: round2((tier.size * tier.targetPct) / 100),
    dailyLoss: round2((tier.size * tier.dailyLossPct) / 100),
    maxLoss: round2((tier.size * tier.maxLossPct) / 100),
    minDays: tier.minDays,
  };
}

export function rulesForId(tierId: string): SimRules {
  return rulesFor(getTier(tierId));
}

export function formatPrice(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ------------------------------------------------------------------ */
/* Seeded price feed (mulberry32, so the same seed gives the same path) */
/* ------------------------------------------------------------------ */

export function nextRandom(seed: number): { value: number; seed: number } {
  const a = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: a };
}

/** One simulated tick: a small random walk with a tiny upward drift. */
export function nextPrice(price: number, rng: number): { price: number; rng: number } {
  let seed = rng;
  let sum = 0;
  for (let i = 0; i < 4; i += 1) {
    const step = nextRandom(seed);
    seed = step.seed;
    sum += step.value;
  }
  const z = (sum - 2) / 0.57735;
  const next = price * (1 + DRIFT + z * SIGMA);
  return { price: Math.max(1, round2(next)), rng: seed };
}

/* ------------------------------------------------------------------ */
/* P&L                                                                 */
/* ------------------------------------------------------------------ */

export function positionPnl(position: Position, price: number): number {
  const direction = position.side === 'buy' ? 1 : -1;
  return round2((price - position.entry) * direction * position.lots * CONTRACT);
}

export function floatingPnl(run: SimRun): number {
  return round2(run.positions.reduce((sum, p) => sum + positionPnl(p, run.price), 0));
}

export function equityOf(run: SimRun): number {
  return round2(run.balance + floatingPnl(run));
}

export function dayPnl(run: SimRun): number {
  return round2(equityOf(run) - run.dayStart);
}

/* ------------------------------------------------------------------ */
/* Rule engine                                                         */
/* ------------------------------------------------------------------ */

/**
 * Checks the prop-firm rules against current equity. Order: max loss, daily
 * loss, profit target. A run that is already over keeps its status.
 */
export function evaluate(run: SimRun): { status: RunStatus; reason: string | null } {
  if (run.status !== 'active') return { status: run.status, reason: run.reason };
  const rules = rulesForId(run.tierId);
  const equity = equityOf(run);
  const maxFloor = round2(run.initial - rules.maxLoss);
  const dayFloor = round2(run.dayStart - rules.dailyLoss);
  const target = round2(run.initial + rules.target);
  if (equity <= maxFloor) {
    return {
      status: 'failed',
      reason: `Max loss limit hit. Equity fell to ${formatUSD(equity)}. The floor was ${formatUSD(maxFloor)} (${formatUSD(rules.maxLoss)} below the ${formatUSD(run.initial)} start).`,
    };
  }
  if (equity <= dayFloor) {
    return {
      status: 'failed',
      reason: `Daily loss limit hit. Equity fell to ${formatUSD(equity)}. The floor for today was ${formatUSD(dayFloor)} (${formatUSD(rules.dailyLoss)} below the ${formatUSD(run.dayStart)} day start).`,
    };
  }
  if (equity >= target) {
    return {
      status: 'passed',
      reason: `Profit target hit. Equity reached ${formatUSD(equity)}, ${formatUSD(rules.target)} above the ${formatUSD(run.initial)} start.`,
    };
  }
  return { status: 'active', reason: null };
}

function closeAllAt(run: SimRun, price: number, now: number): SimRun {
  if (run.positions.length === 0) return run;
  let balance = run.balance;
  const trades: Trade[] = run.positions.map((p) => {
    const pnl = positionPnl(p, price);
    balance = round2(balance + pnl);
    return { id: p.id, side: p.side, lots: p.lots, entry: p.entry, exit: price, pnl, openedAt: p.openedAt, closedAt: now };
  });
  return { ...run, balance: round2(balance), positions: [], history: [...run.history, ...trades] };
}

function finish(run: SimRun, status: RunStatus, reason: string | null, now: number): SimRun {
  const flat = closeAllAt(run, run.price, now);
  return { ...flat, status, reason, endedAt: now };
}

/* ------------------------------------------------------------------ */
/* Run lifecycle                                                       */
/* ------------------------------------------------------------------ */

export function createRun(tier: Tier, now: number = Date.now(), seed?: number): SimRun {
  const s = (seed ?? Math.floor((now % 2147483647) ^ Math.floor(Math.random() * 0x7fffffff))) | 0;
  const first = nextRandom(s);
  const rules = rulesFor(tier);
  const price = round2(START_PRICE + (first.value - 0.5) * 28);
  return {
    id: `run-${now.toString(36)}-${Math.abs(first.seed % 100000)}`,
    tierId: tier.id,
    seed: s,
    rng: first.seed,
    startedAt: now,
    initial: rules.size,
    balance: rules.size,
    dayStart: rules.size,
    price,
    open: price,
    ticks: [price],
    positions: [],
    history: [],
    status: 'active',
    endedAt: null,
    reason: null,
    jarCredited: false,
  };
}

/** Advances the price by one tick and checks the rules. */
export function stepRun(run: SimRun, now: number = Date.now()): SimStep {
  if (run.status !== 'active') return { run, outcome: run.status, reason: run.reason };
  const moved = nextPrice(run.price, run.rng);
  const ticks = [...run.ticks, moved.price].slice(-MAX_TICKS);
  let next: SimRun = { ...run, price: moved.price, rng: moved.rng, ticks };
  const check = evaluate(next);
  if (check.status !== 'active') next = finish(next, check.status, check.reason, now);
  return { run: next, outcome: check.status === 'active' ? 'none' : check.status, reason: check.reason };
}

export function lotsError(lots: number): string | null {
  if (!Number.isFinite(lots)) return 'Enter a lot size.';
  if (lots < MIN_LOTS) return `Minimum lot size is ${MIN_LOTS}.`;
  if (lots > MAX_LOTS) return `Maximum is ${MAX_LOTS} lots in this demo.`;
  return null;
}

/** Opens a simulated market position at the current simulated price. Invalid orders return the run unchanged. */
export function openPosition(run: SimRun, side: Side, lotsInput: number, now: number = Date.now()): SimRun {
  if (run.status !== 'active') return run;
  const lots = round2(lotsInput);
  if (lotsError(lots) !== null || run.positions.length >= MAX_OPEN) return run;
  const position: Position = {
    id: `pos-${run.history.length + run.positions.length + 1}-${now.toString(36)}`,
    side,
    lots,
    entry: run.price,
    openedAt: now,
  };
  return { ...run, positions: [...run.positions, position] };
}

/** Closes one open position at the current simulated price and checks the rules again. */
export function closePosition(run: SimRun, id: string, now: number = Date.now()): SimStep {
  if (run.status !== 'active') return { run, outcome: run.status, reason: run.reason };
  const position = run.positions.find((p) => p.id === id);
  if (!position) return { run, outcome: 'none', reason: null };
  const pnl = positionPnl(position, run.price);
  const trade: Trade = {
    id: position.id,
    side: position.side,
    lots: position.lots,
    entry: position.entry,
    exit: run.price,
    pnl,
    openedAt: position.openedAt,
    closedAt: now,
  };
  let next: SimRun = {
    ...run,
    balance: round2(run.balance + pnl),
    positions: run.positions.filter((p) => p.id !== id),
    history: [...run.history, trade],
  };
  const check = evaluate(next);
  if (check.status !== 'active') next = finish(next, check.status, check.reason, now);
  return { run: next, outcome: check.status === 'active' ? 'none' : check.status, reason: check.reason };
}

/* ------------------------------------------------------------------ */
/* Payout to the jar                                                   */
/* ------------------------------------------------------------------ */

/**
 * When a simulated account fails, the challenge fee is paid into the user's
 * jar. Returns null for active or passed runs, and for a failed run that was
 * already credited, so a failure can only ever pay out once.
 */
export function payoutFor(run: SimRun): JarPayout | null {
  if (run.status !== 'failed' || run.jarCredited) return null;
  const rules = rulesForId(run.tierId);
  return {
    runId: run.id,
    tierId: rules.tierId,
    amount: rules.fee,
    label: `Failed the ${rules.label} challenge in the sim — fee kept`,
  };
}

export function markJarCredited(run: SimRun): SimRun {
  if (run.status !== 'failed' || run.jarCredited) return run;
  return { ...run, jarCredited: true };
}
