import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  TIERS,
  addEntry,
  buildSeries,
  createWallet,
  decodeShare,
  encodeShare,
  formatUSD,
  getTier,
  makeDemoEntries,
  milestoneFor,
  niceCeil,
  removeEntry,
  round2,
  sanitizeState,
  shortAddress,
  summarize,
  type Entry,
} from './keep';

function entry(partial: Partial<Entry> & Pick<Entry, 'kind' | 'amount'>): Entry {
  return {
    id: `t-${Math.random().toString(36).slice(2)}`,
    label: 'test',
    ts: 1_700_000_000_000,
    source: partial.kind,
    ...partial,
  };
}

describe('tiers', () => {
  it('offers 5K to 100K accounts with rising fees', () => {
    expect(TIERS.map((t) => t.label)).toEqual(['5K', '10K', '25K', '50K', '100K']);
    expect(TIERS.map((t) => t.fee)).toEqual([49, 89, 179, 299, 499]);
    for (let i = 1; i < TIERS.length; i++) {
      expect(TIERS[i].fee).toBeGreaterThan(TIERS[i - 1].fee);
      expect(TIERS[i].size).toBeGreaterThan(TIERS[i - 1].size);
    }
  });

  it('falls back to the 25K tier for unknown ids', () => {
    expect(getTier('nope').id).toBe('25k');
    expect(getTier('50k').fee).toBe(299);
  });
});

describe('summarize', () => {
  it('returns zeros for an empty ledger', () => {
    expect(summarize([])).toEqual({
      saved: 0,
      burned: 0,
      total: 0,
      keptCount: 0,
      burnedCount: 0,
      savedAsChallenges: 0,
      keptSharePct: null,
    });
  });

  it('separates kept fees from burned fees', () => {
    const entries = [
      entry({ kind: 'keep', amount: 179 }),
      entry({ kind: 'keep', amount: 49 }),
      entry({ kind: 'burn', amount: 89 }),
    ];
    const s = summarize(entries);
    expect(s.saved).toBe(228);
    expect(s.burned).toBe(89);
    expect(s.total).toBe(317);
    expect(s.keptCount).toBe(2);
    expect(s.burnedCount).toBe(1);
    expect(s.keptSharePct).toBe(72);
  });

  it('converts savings into skipped 25K challenges', () => {
    const saved = Array.from({ length: 4 }, () => entry({ kind: 'keep', amount: 179 }));
    expect(summarize(saved).savedAsChallenges).toBe(4);
    expect(summarize([...saved, entry({ kind: 'keep', amount: 178 })]).savedAsChallenges).toBe(4);
    expect(summarize([...saved, entry({ kind: 'keep', amount: 179 })]).savedAsChallenges).toBe(5);
  });

  it('handles cents without floating point noise', () => {
    const s = summarize([
      entry({ kind: 'keep', amount: 0.1 }),
      entry({ kind: 'keep', amount: 0.2 }),
    ]);
    expect(s.saved).toBe(0.3);
    expect(s.keptSharePct).toBe(100);
  });
});

describe('demo ledger', () => {
  it('is internally consistent', () => {
    const now = 1_800_000_000_000;
    const entries = makeDemoEntries(now);
    const s = summarize(entries);
    expect(s.saved).toBe(974);
    expect(s.burned).toBe(746);
    expect(s.keptCount).toBe(6);
    expect(s.burnedCount).toBe(4);
    expect(s.savedAsChallenges).toBe(5);
    for (const e of entries) {
      expect(e.ts).toBeLessThan(now);
      expect(e.amount).toBeGreaterThan(0);
    }
  });
});

describe('ledger helpers', () => {
  it('adds entries in time order and removes by id', () => {
    const a = entry({ kind: 'keep', amount: 49, ts: 300 });
    const b = entry({ kind: 'burn', amount: 89, ts: 100 });
    const merged = addEntry([a], b);
    expect(merged.map((e) => e.ts)).toEqual([100, 300]);
    expect(removeEntry(merged, a.id)).toHaveLength(1);
    expect(removeEntry(merged, 'missing')).toHaveLength(2);
  });
});

describe('buildSeries', () => {
  it('returns no points when there are no entries', () => {
    expect(buildSeries([], 0)).toEqual([]);
  });

  it('starts at zero, accumulates both lines and ends at "now"', () => {
    const now = 10 * DAY_MS;
    const entries = [
      entry({ kind: 'burn', amount: 100, ts: 3 * DAY_MS }),
      entry({ kind: 'keep', amount: 50, ts: 5 * DAY_MS }),
      entry({ kind: 'keep', amount: 25, ts: 5 * DAY_MS }),
    ];
    const pts = buildSeries(entries, now);
    expect(pts[0]).toEqual({ ts: 2 * DAY_MS, kept: 0, burned: 0 });
    expect(pts[1]).toEqual({ ts: 3 * DAY_MS, kept: 0, burned: 100 });
    expect(pts[2]).toEqual({ ts: 5 * DAY_MS, kept: 75, burned: 100 });
    expect(pts[pts.length - 1]).toEqual({ ts: now, kept: 75, burned: 100 });
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].kept).toBeGreaterThanOrEqual(pts[i - 1].kept);
      expect(pts[i].burned).toBeGreaterThanOrEqual(pts[i - 1].burned);
    }
  });

  it('does not add a second end point when the last entry is in the future', () => {
    const pts = buildSeries([entry({ kind: 'keep', amount: 10, ts: 5000 })], 1000);
    expect(pts[pts.length - 1].ts).toBe(5000);
  });
});

describe('milestones', () => {
  it('tracks progress toward the next milestone', () => {
    expect(milestoneFor(0)).toMatchObject({ prev: 0, next: 500, progress: 0, complete: false });
    expect(milestoneFor(250).progress).toBeCloseTo(0.5);
    expect(milestoneFor(974)).toMatchObject({ prev: 500, next: 1000, complete: false });
    expect(milestoneFor(974).progress).toBeCloseTo(0.948);
    expect(milestoneFor(25_000)).toMatchObject({ complete: true, progress: 1 });
    expect(milestoneFor(50_000)).toMatchObject({ complete: true, progress: 1 });
  });
});

describe('formatting', () => {
  it('formats whole and fractional dollars', () => {
    expect(formatUSD(0)).toBe('$0');
    expect(formatUSD(1234.5)).toBe('$1,234.50');
    expect(formatUSD(round2(0.1 + 0.2))).toBe('$0.30');
  });

  it('picks nice axis ceilings', () => {
    expect(niceCeil(0)).toBe(100);
    expect(niceCeil(73)).toBe(100);
    expect(niceCeil(150)).toBe(200);
    expect(niceCeil(974)).toBe(1000);
    expect(niceCeil(2300)).toBe(2500);
    expect(niceCeil(4200)).toBe(5000);
  });
});

describe('share links', () => {
  it('round-trips totals', () => {
    const data = { v: 1 as const, s: 974, k: 6, b: 746 };
    const encoded = encodeShare(data);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeShare(encoded)).toEqual(data);
  });

  it('rejects junk and out-of-range payloads', () => {
    expect(decodeShare(null)).toBeNull();
    expect(decodeShare('')).toBeNull();
    expect(decodeShare('not-valid-base64!!')).toBeNull();
    expect(decodeShare(btoa('{"v":2,"s":1,"k":1,"b":1}'))).toBeNull();
    expect(decodeShare(btoa('{"v":1,"s":-5,"k":1,"b":1}'))).toBeNull();
    expect(decodeShare(btoa('{"v":1,"s":1,"k":1.5,"b":"x"}'))).toBeNull();
    expect(decodeShare(btoa('nope'))).toBeNull();
  });

  it('clamps negative values on encode', () => {
    const decoded = decodeShare(encodeShare({ v: 1, s: -10, k: -3, b: -1 }));
    expect(decoded).toEqual({ v: 1, s: 0, k: 0, b: 0 });
  });
});

describe('local wallet', () => {
  it('creates a real EVM keypair with a valid checksum address', () => {
    const w = createWallet();
    expect(w.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
    expect(w.privateKey).toMatch(/^0x[0-9a-f]{64}$/);
    expect(w.createdAt).toBeGreaterThan(0);
    expect(shortAddress(w.address)).toMatch(/^0x[0-9a-fA-F]{4}…[0-9a-fA-F]{4}$/);
  });
});

describe('sanitizeState', () => {
  it('falls back on junk', () => {
    expect(sanitizeState(null)).toEqual({ version: 1, entries: [], wallet: null, tierId: '25k' });
    expect(sanitizeState({ entries: 'nope', wallet: 3, tierId: '999k' }).entries).toEqual([]);
  });

  it('keeps valid data and drops broken rows', () => {
    const state = sanitizeState({
      version: 1,
      tierId: '50k',
      entries: [
        { id: 'a', kind: 'keep', amount: 179, label: 'ok', ts: 5, source: 'keep' },
        { id: 'b', kind: 'keep', amount: -1, label: 'bad', ts: 5, source: 'keep' },
        { id: 'c', kind: 'steal', amount: 5, label: 'bad', ts: 5, source: 'keep' },
        'junk',
      ],
      wallet: { address: `0x${'a'.repeat(40)}`, privateKey: `0x${'b'.repeat(64)}`, createdAt: 7 },
    });
    expect(state.tierId).toBe('50k');
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0].amount).toBe(179);
    expect(state.wallet?.address).toBe(`0x${'a'.repeat(40)}`);
    expect(sanitizeState({ wallet: { address: '0xabc', privateKey: '0xdef' } }).wallet).toBeNull();
  });
});
