'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Lab = require('../engine.js');

const browser = { window: {} };
vm.runInNewContext(fs.readFileSync(require.resolve('../data/history.js'), 'utf8'), browser);
const data = structuredClone(browser.window.DRAW_DATA);
const expected = { ssq: 36 / 33 + 1 / 16, dlt: 25 / 35 + 4 / 12, fc3d: .3 };
const ranges = { ssq: [81, 123], dlt: [69, 111], fc3d: [9, 18] };
const modes = ['weighted', 'balanced', 'random'];

function verifyTicket(game, [main, extra], mode) {
  const parts = game === 'fc3d' ? main.map(n => [n]) : [main, extra];
  if (game === 'fc3d') assert.deepEqual(extra, []);
  assert.equal(parts.length, Lab.zones(game).length);
  Lab.zones(game).forEach(({ min, max, k }, i) => {
    const part = parts[i];
    assert.equal(part.length, k);
    assert.equal(new Set(part).size, k);
    assert.deepEqual(part, part.slice().sort((a, b) => a - b));
    assert.ok(part.every(n => Number.isInteger(n) && min <= n && n <= max));
  });
  if (mode === 'balanced') {
    const [low, high] = ranges[game];
    const sum = main.reduce((a, b) => a + b, 0);
    assert.ok(sum >= low && sum <= high);
    assert.ok(Math.abs(2 * main.filter(n => n % 2).length - main.length) <= 1);
  }
}

test('plain browser script and CommonJS export the same interface', () => {
  vm.runInNewContext(fs.readFileSync(require.resolve('../engine.js'), 'utf8'), browser);
  assert.deepEqual(Object.keys(browser.window.Lab), Object.keys(Lab));
  assert.deepEqual(Lab.zones('ssq').map(z => z.label), ['红球', '蓝球']);
  assert.deepEqual(Lab.zones('dlt').map(z => z.label), ['前区', '后区']);
  assert.deepEqual(Lab.zones('fc3d').map(z => z.label), ['百位', '十位', '个位']);
});

test('stats distinguish zero, repeats, absent numbers and gaps by position', () => {
  const draws = [[1, '', [0, 1, 2], []], [2, '', [0, 1, 1], []], [3, '', [9, 1, 0], []]];
  const [a, b, c] = Lab.stats('fc3d', draws, 2);
  assert.deepEqual(a[0], { n: 0, count: 1, gap: 1 });
  assert.deepEqual(b[1], { n: 1, count: 2, gap: 0 });
  assert.deepEqual(c[2], { n: 2, count: 0, gap: 2 });
  assert.deepEqual(c[0], { n: 0, count: 1, gap: 0 });
  assert.equal(Lab.stats('fc3d', draws, 100)[1][8].gap, 3);
  assert.deepEqual(Lab.stats('ssq', [], 5)[0][0], { n: 1, count: 0, gap: 0 });
});

test('short history has honest empty results; invalid options fail fast', () => {
  const result = Lab.backtest('ssq', data.ssq.slice(0, 100), { window: 100, count: 50 });
  assert.deepEqual(result.records, []);
  assert.deepEqual([result.mean, result.low, result.high], [null, null, null]);
  assert.throws(() => Lab.backtest('ssq', [], { mode: 'mystic' }), RangeError);
  assert.throws(() => Lab.generate('fc3d', [], { mode: 'balanced', count: 511 }), RangeError);
  assert.throws(() => Lab.generate('fc3d', [], { count: 1001 }), RangeError);
  assert.throws(() => Lab.stats('other', [], 30), RangeError);
  assert.throws(() => Lab.stats('ssq', [], -1), RangeError);
});

test('fixed-seed 3D sampling uses position-specific frequency and smoothing', () => {
  const rows = Array(100).fill(['', '', [9, 0, 9], []]);
  const one = Lab.generate('fc3d', rows, { mode: 'weighted', seed: 'test', count: 1000 });
  assert.equal(new Set(one.map(t => t[0].join(''))).size, 1000);
  assert.ok(one.some(([n]) => n.join('') === '000'));
  const balanced = Lab.generate('fc3d', rows, { mode: 'balanced', seed: 'test', count: 510 });
  assert.equal(new Set(balanced.map(t => t[0].join(''))).size, 510);
  for (const t of balanced) verifyTicket('fc3d', t, 'balanced');
  let matched = 0;
  for (let i = 0; i < 1000; i++) {
    const [[n]] = Lab.generate('fc3d', rows, { mode: 'weighted', seed: i });
    matched += n.join('') === '909';
  }
  assert.ok(matched > 700 && matched < 850);
});

test('five-element tails receive twice the ordinary weight', () => {
  for (const [element, tails] of Object.entries({ 水: [1, 6], 火: [2, 7], 木: [3, 8], 金: [4, 9], 土: [5, 0] })) {
    let matching = 0;
    for (let i = 0; i < 1000; i++) {
      const [[digits]] = Lab.generate('fc3d', [], { mode: 'mystic', seed: i + element });
      matching += digits.filter(n => tails.includes(n)).length;
    }
    // Two double-weighted digits among ten have probability 4/12.
    assert.ok(matching > 890 && matching < 1110);
  }
});

for (const [game, rows] of Object.entries(data)) {
  test(game + ' counts, gaps and zone boundaries match raw data', () => {
    const subset = rows.slice(-100);
    const fields = Lab.stats(game, rows, 100);
    for (const [z, { min, max, k }] of Lab.zones(game).entries()) {
      assert.equal(fields[z].length, max - min + 1);
      assert.equal(fields[z].reduce((sum, v) => v.count + sum, 0), 100 * k);
      for (const { n, count, gap } of fields[z]) {
        const hit = row => game === 'fc3d' ? row[2][z] === n : row[2 + z].includes(n);
        assert.equal(count, subset.filter(hit).length);
        assert.equal(gap, 99 - subset.findLastIndex(hit));
      }
    }
  });

  test(game + ' all four methods give legal, distinct, reproducible tickets', () => {
    for (const mode of [...modes, 'mystic']) {
      const params = { mode, window: 30, count: 50, seed: '2026-12-14|水' };
      const tickets = Lab.generate(game, rows, params);
      assert.equal(tickets.length, 50);
      assert.equal(new Set(tickets.map(t => JSON.stringify(t))).size, 50);
      assert.deepEqual(tickets, Lab.generate(game, rows.slice(-30), params));
      for (const t of tickets) verifyTicket(game, t, mode);
    }
  });

  for (const mode of modes) {
    test(game + ' ' + mode + ' full history walk-forward uses no future data', () => {
      const window = 100, count = rows.length;
      const out = Lab.backtest(game, rows, { mode, window, count });
      const { records, mean, low, high } = out;
      assert.equal(records.length, rows.length - window);
      assert.ok(Math.abs(out.expected - expected[game]) < 1e-12);
      assert.ok(low < out.expected && high > out.expected);
      if (game === 'fc3d') assert.ok(Math.abs(high - .3 - 1.96 * Math.sqrt(.27 / records.length)) < 1e-12);
      let total = 0;
      records.forEach(({ issue, date, ticket, actual, hits }, index) => {
        const i = index + window;
        assert.deepEqual([issue, date, ...actual], rows[i]);
        const score = game === 'fc3d'
          ? actual[0].filter((n, p) => ticket[0][p] === n).length
          : actual[0].filter(n => ticket[0].includes(n)).length + actual[1].filter(n => ticket[1].includes(n)).length;
        assert.equal(hits, score);
        total += hits;
        if (index % 137 === 0 || i === rows.length - 1) {
          // Recreate a tested draw from its actual past only. Any look-ahead or
          // off-by-one error in the rolling weights breaks this equality.
          const seed = 'roll-v1|' + rows[i - 1][0];
          const [replay] = Lab.generate(game, rows.slice(i - window, i), { mode, window, seed });
          assert.deepEqual(ticket, replay);
        }
      });
      assert.equal(mean, total / records.length);
      const latest = Lab.backtest(game, rows, { mode, window, count: 30 });
      assert.deepEqual(latest.records, records.slice(-30));
      const past = rows.slice(0, 121);
      past[120] = rows.at(-1);
      const changed = Lab.backtest(game, past, { mode, window, count: 21 });
      assert.deepEqual(changed.records.map(r => r.ticket), records.slice(0, 21).map(r => r.ticket));
    });
  }
}
