import { describe, expect, it } from 'vitest';
import { TIERS, getTier } from './keep';
import {
  CONTRACT,
  MAX_LOTS,
  MAX_OPEN,
  MAX_TICKS,
  MIN_LOTS,
  closePosition,
  createRun,
  dayPnl,
  equityOf,
  evaluate,
  floatingPnl,
  lotsError,
  markJarCredited,
  nextPrice,
  openPosition,
  payoutFor,
  positionPnl,
  rulesFor,
  rulesForId,
  stepRun,
  type Position,
  type SimRun,
  type Side,
} from './sim';

const NOW = 1_800_000_000_000;

function runFor(tierId: string, seed = 7): SimRun {
  return createRun(getTier(tierId), NOW, seed);
}

function withPosition(run: SimRun, side: Side, lots: number, entry: number): SimRun {
  const position: Position = { id: 'pos-1', side, lots, entry, openedAt: run.startedAt };
  return { ...run, positions: [position] };
}

describe('sim rules follow the checkout tiers', () => {
  it('uses the same size, fee and percentages as each challenge tier', () => {
    expect(TIERS.map((t) => rulesFor(t).tierId)).toEqual(['5k', '10k', '25k', '50k', '100k']);
    expect(rulesFor(getTier('5k'))).toMatchObject({ size: 5000, fee: 49, target: 400, dailyLoss: 250, maxLoss: 500, minDays: 3 });
    expect(rulesFor(getTier('10k'))).toMatchObject({ size: 10000, fee: 89, target: 800, dailyLoss: 500, maxLoss: 1000 });
    expect(rulesFor(getTier('25k'))).toMatchObject({ size: 25000, fee: 179, target: 2000, dailyLoss: 1250, maxLoss: 2500 });
    expect(rulesFor(getTier('50k'))).toMatchObject({ size: 50000, fee: 299, target: 4000, dailyLoss: 2500, maxLoss: 5000 });
    expect(rulesFor(getTier('100k'))).toMatchObject({ size: 100000, fee: 499, target: 8000, dailyLoss: 5000, maxLoss: 10000 });
  });

  it('falls back to the 25K rules for an unknown tier id', () => {
    expect(rulesForId('nope')).toMatchObject({ tierId: '25k', fee: 179, target: 2000 });
  });
});

describe('seeded simulated price', () => {
  it('gives the same path for the same seed and different paths for different seeds', () => {
    const a = nextPrice(2352.4, 12345);
    const b = nextPrice(2352.4, 12345);
    expect(a).toEqual(b);
    expect(a.price).not.toBe(2352.4);
    expect(nextPrice(2352.4, 999).price).not.toBe(a.price);
  });

  it('creates a run at the tier size with a price seeded by the seed', () => {
    const r1 = createRun(getTier('25k'), NOW, 42);
    const r2 = createRun(getTier('25k'), NOW, 42);
    const r3 = createRun(getTier('25k'), NOW, 43);
    expect(r1.initial).toBe(25000);
    expect(r1.balance).toBe(25000);
    expect(r1.dayStart).toBe(25000);
    expect(r1.price).toBe(r2.price);
    expect(r1.ticks).toEqual([r1.price]);
    expect(r1.open).toBe(r1.price);
    expect(r1.status).toBe('active');
    expect(r1.price).not.toBe(r3.price);
  });

  it('ticks move the price, append to the chart and stay deterministic', () => {
    let a = runFor('25k', 99);
    let b = runFor('25k', 99);
    for (let i = 0; i < 12; i += 1) {
      a = stepRun(a, NOW + i * 1000).run;
      b = stepRun(b, NOW + i * 1000).run;
    }
    expect(a.ticks.length).toBe(13);
    expect(a.price).toBe(a.ticks[a.ticks.length - 1]);
    expect(a.price).not.toBe(a.open);
    expect(a.ticks).toEqual(b.ticks);
    expect(a.rng).toBe(b.rng);
  });

  it('keeps only the last MAX_TICKS points on the chart', () => {
    let run = runFor('100k', 5);
    for (let i = 0; i < MAX_TICKS + 25; i += 1) {
      const step = stepRun(run, NOW + i * 1000);
      if (step.run.status !== 'active') break;
      run = step.run;
    }
    expect(run.ticks.length).toBeLessThanOrEqual(MAX_TICKS);
    expect(run.ticks.length).toBe(Math.min(run.ticks.length, MAX_TICKS));
  });
});

describe('position P&L, equity and balance', () => {
  it('pays $100 per $1 move per lot, in the right direction', () => {
    const base = { id: 'p', lots: 1, entry: 2350, openedAt: NOW };
    expect(CONTRACT).toBe(100);
    expect(positionPnl({ ...base, side: 'buy' }, 2351)).toBe(100);
    expect(positionPnl({ ...base, side: 'sell' }, 2351)).toBe(-100);
    expect(positionPnl({ ...base, side: 'buy', lots: 0.1 }, 2351)).toBe(10);
    expect(positionPnl({ ...base, side: 'sell', lots: 0.5 }, 2349)).toBe(50);
  });

  it('adds floating P&L to balance for equity and day P&L', () => {
    const run = withPosition({ ...runFor('25k'), balance: 25200, dayStart: 25000, price: 2360 }, 'buy', 0.5, 2358);
    expect(floatingPnl(run)).toBe(100);
    expect(equityOf(run)).toBe(25300);
    expect(dayPnl(run)).toBe(300);
  });
});

describe('rule engine: max loss, daily loss, profit target', () => {
  it('passes the moment equity reaches the profit target', () => {
    const run = runFor('5k'); // target $400 above $5,000
    expect(evaluate({ ...run, balance: 5399.99 }).status).toBe('active');
    const passed = evaluate({ ...run, balance: 5400 });
    expect(passed.status).toBe('passed');
    expect(passed.reason).toMatch(/Profit target hit/);
  });

  it('fails the moment equity hits the daily loss limit', () => {
    const run = runFor('5k'); // daily limit $250 below the day start
    expect(evaluate({ ...run, balance: 4750.01 }).status).toBe('active');
    const failed = evaluate({ ...run, balance: 4750 });
    expect(failed.status).toBe('failed');
    expect(failed.reason).toMatch(/Daily loss limit hit/);
  });

  it('fails the moment equity hits the max loss limit', () => {
    const run = { ...runFor('5k'), dayStart: 4700 }; // day floor 4450, max floor 4500
    expect(evaluate({ ...run, balance: 4500.01 }).status).toBe('active');
    const failed = evaluate({ ...run, balance: 4500 });
    expect(failed.status).toBe('failed');
    expect(failed.reason).toMatch(/Max loss limit hit/);
  });

  it('counts floating P&L against the limits', () => {
    const run = withPosition({ ...runFor('25k'), price: 2340 }, 'buy', 1, 2352.5);
    const equity = equityOf(run); // 25000 - 1250
    expect(equity).toBeLessThanOrEqual(23750);
    expect(evaluate(run).status).toBe('failed');
    expect(evaluate(run).reason).toMatch(/Daily loss limit hit/);
  });

  it('never changes the result of a run that has already ended', () => {
    const over = { ...runFor('5k'), status: 'passed' as const, reason: 'done', balance: 100, endedAt: NOW };
    expect(evaluate(over)).toEqual({ status: 'passed', reason: 'done' });
  });

  it('scales the limits with the tier', () => {
    const big = runFor('100k'); // target $8,000, daily $5,000, max $10,000
    expect(evaluate({ ...big, balance: 99999 }).status).toBe('active');
    expect(evaluate({ ...big, balance: 95000 }).reason).toMatch(/Daily loss/);
    expect(evaluate({ ...big, balance: 108000 }).status).toBe('passed');
  });
});

describe('opening and closing positions', () => {
  it('validates lot sizes', () => {
    expect(lotsError(0.5)).toBeNull();
    expect(lotsError(MIN_LOTS)).toBeNull();
    expect(lotsError(MAX_LOTS)).toBeNull();
    expect(lotsError(0)).toMatch(/Minimum/);
    expect(lotsError(MAX_LOTS + 0.01)).toMatch(/Maximum/);
    expect(lotsError(Number.NaN)).toMatch(/Enter/);
  });

  it('opens a position at the current simulated price and rejects bad orders', () => {
    const run = runFor('25k');
    const up = { ...run, price: 2355.5 };
    const opened = openPosition(up, 'buy', 0.25, NOW + 1);
    expect(opened.positions).toHaveLength(1);
    expect(opened.positions[0]).toMatchObject({ side: 'buy', lots: 0.25, entry: 2355.5, openedAt: NOW + 1 });
    expect(openPosition(up, 'buy', 0, NOW).positions).toHaveLength(0);
    expect(openPosition(up, 'sell', 99, NOW).positions).toHaveLength(0);
    expect(openPosition(up, 'sell', Number.NaN, NOW).positions).toHaveLength(0);
  });

  it('caps the number of open positions', () => {
    let run = runFor('25k');
    for (let i = 0; i < MAX_OPEN + 3; i += 1) run = openPosition(run, 'buy', 0.1, NOW + i);
    expect(run.positions).toHaveLength(MAX_OPEN);
    expect(run.positions.length).toBeLessThanOrEqual(MAX_OPEN);
  });

  it('refuses orders once the run has ended', () => {
    const ended = { ...runFor('25k'), status: 'failed' as const, reason: 'x', endedAt: NOW };
    expect(openPosition(ended, 'buy', 1, NOW).positions).toHaveLength(0);
  });

  it('closes a position, moves P&L into balance and records the trade', () => {
    const run = withPosition({ ...runFor('25k'), price: 2360 }, 'buy', 0.5, 2358);
    const step = closePosition(run, 'pos-1', NOW + 5000);
    expect(step.outcome).toBe('none');
    expect(step.run.positions).toHaveLength(0);
    expect(step.run.balance).toBe(25100);
    expect(step.run.history).toHaveLength(1);
    expect(step.run.history[0]).toMatchObject({ side: 'buy', lots: 0.5, entry: 2358, exit: 2360, pnl: 100, closedAt: NOW + 5000 });
    expect(equityOf(step.run)).toBe(25100);
    expect(dayPnl(step.run)).toBe(100);
  });

  it('ignores an unknown position id', () => {
    const run = runFor('25k');
    const step = closePosition(run, 'missing', NOW);
    expect(step.outcome).toBe('none');
    expect(step.run).toBe(run);
  });

  it('passes the challenge when a closed trade reaches the target', () => {
    const run = withPosition({ ...runFor('25k'), price: 2360 }, 'buy', 1, 2340); // +$2,000 on close
    const step = closePosition(run, 'pos-1', NOW + 9000);
    expect(step.outcome).toBe('passed');
    expect(step.run.status).toBe('passed');
    expect(step.run.endedAt).toBe(NOW + 9000);
    expect(step.run.balance).toBe(27000);
    expect(step.run.history[0].pnl).toBe(2000);
    expect(step.reason).toMatch(/Profit target hit/);
  });

  it('fails the challenge when a closed trade breaches the daily loss limit and flat closes everything', () => {
    const base = runFor('5k');
    const run: SimRun = {
      ...base,
      price: 2350,
      positions: [
        { id: 'a', side: 'buy', lots: 1, entry: 2352.5, openedAt: NOW }, // -250 at 2350
        { id: 'b', side: 'buy', lots: 0.5, entry: 2350, openedAt: NOW }, // 0 at 2350
      ],
    };
    const step = closePosition(run, 'a', NOW + 3000);
    expect(step.outcome).toBe('failed');
    expect(step.run.status).toBe('failed');
    expect(step.reason).toMatch(/Daily loss limit hit/);
    expect(step.run.balance).toBe(4750);
    expect(step.run.positions).toHaveLength(0);
    expect(step.run.history).toHaveLength(2);
    expect(step.run.endedAt).toBe(NOW + 3000);
  });
});

describe('live stepping hits the limits', () => {
  it('finds a tick where a big long position clears the target and one where it fails', () => {
    let passSeed = -1;
    let failSeed = -1;
    for (let seed = 0; seed < 400 && (passSeed < 0 || failSeed < 0); seed += 1) {
      let run = openPosition(runFor('5k', seed), 'buy', 5, NOW);
      for (let i = 0; i < 20; i += 1) {
        const step = stepRun(run, NOW + (i + 1) * 1000);
        run = step.run;
        if (step.outcome === 'passed' && passSeed < 0) passSeed = seed;
        if (step.outcome === 'failed' && failSeed < 0) failSeed = seed;
        if (step.outcome !== 'none') break;
      }
    }
    expect(passSeed).toBeGreaterThanOrEqual(0);
    expect(failSeed).toBeGreaterThanOrEqual(0);

    let p = openPosition(runFor('5k', passSeed), 'buy', 5, NOW);
    for (let t = 1; t <= 20; t += 1) {
      const s = stepRun(p, NOW + t * 1000);
      p = s.run;
      if (s.outcome !== 'none') {
        expect(s.outcome).toBe('passed');
        expect(p.status).toBe('passed');
        expect(p.positions).toHaveLength(0);
        expect(p.history).toHaveLength(1);
        expect(p.endedAt).toBe(NOW + t * 1000);
        expect(equityOf(p)).toBeGreaterThanOrEqual(5400);
        break;
      }
    }

    let f = openPosition(runFor('5k', failSeed), 'buy', 5, NOW);
    for (let t = 1; t <= 20; t += 1) {
      const s = stepRun(f, NOW + t * 1000);
      f = s.run;
      if (s.outcome !== 'none') {
        expect(s.outcome).toBe('failed');
        expect(f.status).toBe('failed');
        expect(f.positions).toHaveLength(0);
        expect(f.history).toHaveLength(1);
        expect(equityOf(f)).toBeLessThanOrEqual(4750);
        break;
      }
    }
  });

  it('does not step a finished run', () => {
    const ended = { ...runFor('5k'), status: 'passed' as const, reason: 'done', endedAt: NOW };
    const step = stepRun(ended, NOW + 1000);
    expect(step.run).toBe(ended);
    expect(step.outcome).toBe('passed');
  });
});

describe('failed challenge fee goes into the jar', () => {
  it('pays the tier fee exactly once for a failed run', () => {
    const failed: SimRun = { ...runFor('50k'), status: 'failed', reason: 'Daily loss limit hit.', endedAt: NOW + 1000 };
    const payout = payoutFor(failed);
    expect(payout).toEqual({
      runId: failed.id,
      tierId: '50k',
      amount: 299,
      label: 'Failed the 50K challenge in the sim — fee kept',
    });
    expect(payoutFor(failed)).toEqual(payout);
    const credited = markJarCredited(failed);
    expect(credited.jarCredited).toBe(true);
    expect(payoutFor(credited)).toBeNull();
    expect(markJarCredited(credited)).toBe(credited);
  });

  it('uses the fee of each challenge size', () => {
    const cases: Array<[string, number, string]> = [
      ['5k', 49, '5K'],
      ['10k', 89, '10K'],
      ['25k', 179, '25K'],
      ['50k', 299, '50K'],
      ['100k', 499, '100K'],
    ];
    for (const [tierId, fee, label] of cases) {
      const failed: SimRun = { ...runFor(tierId), status: 'failed', reason: 'x', endedAt: NOW };
      const payout = payoutFor(failed);
      expect(payout?.amount).toBe(fee);
      expect(payout?.label).toContain(label);
    }
  });

  it('pays nothing for an active or a passed run', () => {
    expect(payoutFor(runFor('25k'))).toBeNull();
    const passed: SimRun = { ...runFor('25k'), status: 'passed', reason: 'Profit target hit.', endedAt: NOW };
    expect(payoutFor(passed)).toBeNull();
    expect(markJarCredited(passed)).toBe(passed);
  });

  it('pays out after a real failure through the rule engine, once credited', () => {
    const run = withPosition({ ...runFor('10k'), price: 2340 }, 'buy', 1, 2353); // -$1,300 floating, daily limit $500
    const step = stepRun(run, NOW + 1000);
    expect(step.outcome).toBe('failed');
    const payout = payoutFor(step.run);
    expect(payout?.amount).toBe(89);
    expect(payout?.label).toContain('10K');
    const credited = markJarCredited(step.run);
    expect(payoutFor(credited)).toBeNull();
  });
});
