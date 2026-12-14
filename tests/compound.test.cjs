'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const C = require('../compound');
const K = require('../keeper');
const L = require('../engine');
const browser = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve('../data/history.js'), 'utf8'), browser);
const data = structuredClone(browser.window.DRAW_DATA);
const formats = { ssq: [7, 2], dlt: [6, 3], fc3d: [2, 2, 2] };
const modes = ['weighted', 'random', 'balanced', 'mystic'];

for (const [game, sizes] of Object.entries(formats)) {
  const rows = data[game];
  test(game + ' generates distinct reproducible pools at typical and upper sizes', () => {
    for (const mode of modes) for (const shape of [sizes, C.maxSizes[game]]) {
      const options = { sizes: shape, count: 10, mode, seed: 'test', element: '土', window: 30 };
      const pools = C.generate(game, rows, options);
      assert.deepEqual(pools, C.generate(game, rows.slice(-30), options));
      assert.equal(new Set(pools.map(String)).size, 10);
      for (const pool of pools) {
        assert.ok(K.count(game, pool) > 1);
        assert.deepEqual(pool.map(a => a.length), shape);
        for (const a of pool) assert.deepEqual(a, a.slice().sort((x, y) => x - y));
        if (mode !== 'balanced') continue;
        const main = game === 'fc3d' ? pool.flat() : pool[0];
        const { max, min } = L.zones(game)[0], n = max - min + 1;
        const fields = game === 'fc3d' ? shape : [shape[0]];
        const variance = fields.reduce((s, k) => s + k * (n + 1) * (n - k) / 12, 0);
        const sum = main.reduce((s, a) => s + a, 0);
        assert.ok(Math.abs(sum - main.length * (min + max) / 2) <= Math.sqrt(variance));
        assert.ok(Math.abs(2 * main.filter(a => a % 2).length - main.length) <= 1);
      }
    }
  });

  test(game + ' replays past-only pools, exact odds and per-draw win counts', () => {
    for (const mode of modes) {
      const options = { sizes, mode, window: 30, count: 150, element: '火' };
      const result = C.backtest(game, rows, options);
      assert.equal(result.tickets, { ssq: 14, dlt: 18, fc3d: 8 }[game]);
      assert.equal(result.records.length, options.count);
      let hits = 0, winning = 0;
      result.records.forEach((r, j) => {
        const i = rows.length - options.count + j;
        const [pool] = C.generate(game, rows.slice(i - options.window, i), {
          ...options, count: 1, seed: 'roll-v1|' + rows[i - 1][0]
        });
        assert.deepEqual(r.pool, pool);
        assert.deepEqual([r.issue, r.date, ...r.actual], rows[i]);
        assert.equal(r.winning, K.check(game, pool, rows[i]));
        assert.equal(result.expected, K.odds(game, pool));
        hits += Number(r.winning > 0);
        winning += r.winning;
      });
      assert.equal(result.hits, hits);
      assert.equal(result.winning, winning);
      assert.equal(result.rate, hits / options.count);
      assert.deepEqual(C.backtest(game, rows, { ...options, count: 10 }).records, result.records.slice(-10));
    }
  });
}

test('insufficient history, single-ticket formats and invalid inputs', () => {
  const short = C.backtest('fc3d', data.fc3d.slice(0, 100), { sizes: [1, 3, 2] });
  assert.deepEqual(short, { records: [], hits: 0, winning: 0, tickets: 6, expected: 0.006, rate: null });
  for (const sizes of [[], [6, 1], [5, 2], [6, 9], [13, 1], [6, 1.5]]) {
    assert.throws(() => C.generate('ssq', [], { sizes }), RangeError);
    assert.throws(() => C.backtest('ssq', [], { sizes }), RangeError);
  }
  for (const options of [{ count: 0 }, { window: 0 }, { mode: 'mystic', element: 'x' }]) {
    assert.throws(() => C.backtest('dlt', [], { sizes: [5, 3], ...options }), RangeError);
  }
});
