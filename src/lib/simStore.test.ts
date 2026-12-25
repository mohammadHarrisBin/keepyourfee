import { describe, expect, it } from 'vitest';
import { getTier } from './keep';
import { createRun, formatPrice, type SimRun } from './sim';
import { createAccount, isValidEmail, sanitizeSimState } from './simStore';

const NOW = 1_800_000_000_100;

function runFor(tierId: string, seed = 7): SimRun {
  return createRun(getTier(tierId), NOW, seed);
}

describe('local demo account and storage', () => {
  it('accepts any email and password and never keeps the password', () => {
    expect(isValidEmail('trader@example.com')).toBe(true);
    expect(isValidEmail('  Trader@Example.COM ')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('')).toBe(false);
    const account = createAccount('  Trader@Example.COM ', '');
    expect(account.email).toBe('trader@example.com');
    expect(account.name).toBe('trader');
    expect(account.createdAt).toBeGreaterThan(0);
    expect(Object.keys(account).sort()).toEqual(['createdAt', 'email', 'name']);
    expect(createAccount('sam@example.com', 'Sam').name).toBe('Sam');
  });

  it('sanitizes junk into an empty state', () => {
    expect(sanitizeSimState(null)).toEqual({ account: null, session: false, run: null });
    expect(sanitizeSimState('junk')).toEqual({ account: null, session: false, run: null });
    expect(sanitizeSimState({ account: { email: 'bad' }, session: true, run: { tierId: '999k' } })).toEqual({
      account: null,
      session: false,
      run: null,
    });
  });

  it('keeps a valid account and run, and normalizes bad rows', () => {
    const run = { ...runFor('25k', 11), status: 'failed' as const, reason: 'Daily loss limit hit.', endedAt: NOW + 5000, jarCredited: true };
    const state = sanitizeSimState({ account: { email: 'A@B.CO', name: ' Ann ', createdAt: 5 }, session: true, run });
    expect(state.account).toEqual({ email: 'a@b.co', name: 'Ann', createdAt: 5 });
    expect(state.session).toBe(true);
    expect(state.run).toMatchObject({ id: run.id, tierId: '25k', status: 'failed', jarCredited: true, endedAt: NOW + 5000 });
    expect(state.run?.price).toBe(run.price);

    const fixed = sanitizeSimState({
      account: { email: 'x@y.co' },
      session: true,
      run: {
        id: 'r1',
        tierId: '50k',
        price: 2400,
        ticks: [2400, 'bad', -5, 2401],
        positions: [{ id: 'p', side: 'buy', lots: 0.5, entry: 2390, openedAt: 1 }, { side: 'hold', lots: 1, entry: 1 }, 'junk'],
        history: [{ id: 't', side: 'sell', lots: 0.1, entry: 2400, exit: 2390, pnl: 100, openedAt: 1, closedAt: 2 }, { side: 'buy' }],
      },
    });
    expect(fixed.account?.name).toBe('x');
    expect(fixed.run?.ticks).toEqual([2400, 2401]);
    expect(fixed.run?.positions).toHaveLength(1);
    expect(fixed.run?.history).toHaveLength(1);
    expect(fixed.run?.status).toBe('active');
    expect(fixed.session).toBe(true);
  });

  it('formats prices with two decimals and thousands separators', () => {
    expect(formatPrice(2352.4)).toBe('2,352.40');
    expect(formatPrice(99)).toBe('99.00');
  });
});
