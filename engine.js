/* Rows must be in chronological order: [issue, ISO date, front/digits, back]. */
(function () {
  'use strict';

  function zone(label, max, k, min = 1) {
    return Object.freeze({ label, min, max, k });
  }
  const rules = {
    ssq: Object.freeze([zone('红球', 33, 6), zone('蓝球', 16, 1)]),
    dlt: Object.freeze([zone('前区', 35, 5), zone('后区', 12, 2)]),
    fc3d: Object.freeze(['百位', '十位', '个位'].map(label => zone(label, 9, 1, 0)))
  };
  const tails = { 水: [1, 6], 火: [2, 7], 木: [3, 8], 金: [4, 9], 土: [5, 0] };

  function zones(game) {
    if (!Object.hasOwn(rules, game)) throw new RangeError('未知彩种');
    return rules[game];
  }

  function positive(value) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new RangeError('期数和注数必须是正整数');
    return value;
  }

  // The same traversal handles positional counts in 3D and zone counts in SSQ/DLT.
  function eachNumber(game, row, visit) {
    if (game === 'fc3d') {
      row[2].forEach((n, position) => visit(position, n));
    } else {
      for (const n of row[2]) visit(0, n);
      for (const n of row[3]) visit(1, n);
    }
  }

  function stats(game, rows, limit = Math.max(1, rows.length)) {
    const spec = zones(game);
    const length = Math.min(rows.length, positive(limit));
    const fields = spec.map(({ min, max }) => Array.from({ length: max - min + 1 },
      (_, i) => ({ n: i + min, count: 0, gap: length })));
    for (let i = rows.length - length; i < rows.length; i++) {
      eachNumber(game, rows[i], (z, n) => {
        const cell = fields[z][n - spec[z].min];
        cell.count++;
        cell.gap = rows.length - 1 - i;
      });
    }
    return fields;
  }

  // Local deterministic PRNG for repeatable experiments. Never replace Math.random.
  function randomSource(game, seed) {
    if (seed == null) return Math.random;
    let h = 2166136261;
    for (const ch of game + '|' + seed) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return () => {
      h = (h + 0x6d2b79f5) | 0;
      let x = Math.imul(h ^ (h >>> 15), h | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  function checkMode(mode) {
    if (!['weighted', 'random', 'balanced', 'mystic'].includes(mode)) {
      throw new RangeError('未知选号方式');
    }
  }

  // Uniform baseline weight 1. Adding counts implements Laplace smoothing.
  function weightsFor(spec, mode, seed) {
    const lucky = mode === 'mystic' ? tails[String(seed).trim().slice(-1)] : null;
    return spec.map(({ min, max }) => Array.from({ length: max - min + 1 },
      (_, index) => lucky?.includes((min + index) % 10) ? 2 : 1));
  }

  function update(game, weights, row, delta) {
    const spec = rules[game];
    eachNumber(game, row, (z, n) => { weights[z][n - spec[z].min] += delta; });
  }

  function choose(weights, total, random) {
    let cursor = random() * total;
    for (let i = 0; i < weights.length; i++) {
      cursor -= weights[i];
      if (cursor < 0) return i;
    }
    throw new RangeError('权重总和异常');
  }

  function sample({ min, k }, weights, random) {
    const pool = weights.slice();
    let total = pool.reduce((a, b) => a + b, 0);
    const result = [];
    while (result.length < k) {
      const i = choose(pool, total, random);
      result.push(min + i);
      total -= pool[i];
      pool[i] = 0;
    }
    return result.sort((a, b) => a - b);
  }

  // Each 3D position has an independent pool, sampled without replacement within it.
  function balanced(game, main, spec = rules[game]) {
    const { min, max } = rules[game][0];
    const size = max - min + 1;
    const k = main.length;
    const odd = main.reduce((s, n) => s + n % 2, 0);
    if (Math.abs(2 * odd - k) > 1) return false;
    const mean = k * (min + max) / 2;
    const fields = game === 'fc3d' ? spec : [spec[0]];
    const variance = fields.reduce((sum, field) => sum +
      field.k * (size * size - 1) / 12 * (size - field.k) / (size - 1), 0);
    return Math.abs(main.reduce((a, b) => a + b, 0) - mean) <= Math.sqrt(variance);
  }

  function samplePool(game, spec, mode, weights, random) {
    for (let attempt = 0; attempt < 1000; attempt++) {
      const picks = spec.map((zone, i) => sample(zone, weights[i], random));
      if (mode !== 'balanced' || balanced(game, game === 'fc3d' ? picks.flat() : picks[0], spec)) return picks;
    }
    throw new Error('生成均衡组合失败，请重试');
  }

  function sampleTicket(game, mode, weights, random) {
    const picks = samplePool(game, rules[game], mode, weights, random);
    return game === 'fc3d' ? [picks.flat(), []] : picks;
  }

  function initialWeights(game, rows, mode, window, seed) {
    const weights = weightsFor(rules[game], mode, seed);
    if (mode === 'weighted') {
      for (let i = Math.max(0, rows.length - window); i < rows.length; i++) {
        update(game, weights, rows[i], 1);
      }
    }
    return weights;
  }

  // Share the single-ticket sampler and rolling counts with multi-number pools.
  function createPoolSampler(game, rows, { sizes, mode = 'weighted', window = 100, element = '木' }) {
    const fields = zones(game);
    checkMode(mode);
    positive(window);
    if (mode === 'mystic' && !Object.hasOwn(tails, element)) throw new RangeError('未知五行元素');
    if (!Array.isArray(sizes) || sizes.length !== fields.length) throw new RangeError('分区数量有误');
    const spec = fields.map((zone, i) => {
      const k = sizes[i];
      if (!Number.isInteger(k) || k < zone.k || k > zone.max - zone.min + 1) throw new RangeError('分区选号数有误');
      return { ...zone, k };
    });
    const weights = initialWeights(game, rows, mode, window, element);
    return {
      batch(seed) {
        const random = randomSource(game, seed);
        return () => samplePool(game, spec, mode, weights, random);
      },
      advance(outgoing, incoming) {
        if (mode !== 'weighted') return;
        update(game, weights, outgoing, -1);
        update(game, weights, incoming, 1);
      }
    };
  }

  // For very skewed 3D data, draw directly from the remaining finite support
  // instead of repeatedly rejecting a near-certain duplicate.
  function remaining3D(weights, mode, seen, random, results, count) {
    const candidates = [], mass = [];
    let total = 0;
    for (let n = 0; n < 1000; n++) {
      const digits = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
      if (seen.has(digits.join(',')) || (mode === 'balanced' && !balanced('fc3d', digits))) continue;
      const weight = digits.reduce((w, d, p) => w * weights[p][d], 1);
      candidates.push(digits);
      mass.push(weight);
      total += weight;
    }
    while (results.length < count) {
      const index = choose(mass, total, random);
      results.push([candidates[index], []]);
      total -= mass[index];
      mass[index] = 0;
    }
  }

  function generate(game, rows, { mode = 'weighted', window = 100, count = 1, seed } = {}) {
    zones(game);
    checkMode(mode);
    positive(count);
    positive(window);
    if (game === 'fc3d' && count > (mode === 'balanced' ? 510 : 1000)) {
      throw new RangeError('注数超过当前模式的不同组合总数');
    }
    const random = randomSource(game, seed);
    const weights = initialWeights(game, rows, mode, window, seed);
    const results = [], seen = new Set();
    let duplicates = 0;
    while (results.length < count) {
      const ticket = sampleTicket(game, mode, weights, random);
      const key = ticket.flat().join(',');
      if (seen.has(key)) {
        duplicates++;
        if (game === 'fc3d' && duplicates >= 16) {
          remaining3D(weights, mode, seen, random, results, count);
          break;
        }
        if (duplicates > 100000) throw new RangeError('无法生成足够的不同组合，请减少注数');
        continue;
      }
      seen.add(key);
      results.push(ticket);
    }
    return results;
  }

  function score(game, ticket, actual) {
    if (game === 'fc3d') return ticket[0].filter((n, i) => n === actual[0][i]).length;
    return ticket.reduce((sum, set, i) => sum + set.filter(n => actual[i].includes(n)).length, 0);
  }

  // Conditional on any earlier data and any fixed ticket, each independent
  // zone has hypergeometric overlap H(N, k, k). In 3D each k=1 zone is Bernoulli.
  function nullModel(spec) {
    let expected = 0, variance = 0, maxHits = 0;
    for (const { min, max, k } of spec) {
      const size = max - min + 1, p = k / size;
      maxHits += k;
      expected += k * p;
      variance += k * p * (1 - p) * (size - k) / (size - 1);
    }
    return { expected, variance, maxHits };
  }

  function backtest(game, rows, { mode = 'weighted', window = 100, count = 100 } = {}) {
    const spec = zones(game);
    checkMode(mode);
    if (mode === 'mystic') throw new RangeError('五行娱乐模式不参与回测');
    const start = Math.max(positive(window), rows.length - positive(count));
    const { expected, variance, maxHits } = nullModel(spec);
    const records = [];
    if (start >= rows.length) return { mean: null, expected, low: null, high: null, records };

    const weights = initialWeights(game, rows.slice(start - window, start), mode, window);
    let sum = 0;
    for (let i = start; i < rows.length; i++) {
      // Neither the tested row nor any future row affects this prediction.
      const random = randomSource(game, 'roll-v1|' + rows[i - 1][0]);
      const ticket = sampleTicket(game, mode, weights, random);
      const [issue, date, main, extra] = rows[i];
      const actual = [main.slice(), extra.slice()];
      const hits = score(game, ticket, actual);
      records.push({ issue, date, ticket, actual, hits });
      sum += hits;
      if (mode === 'weighted') {
        update(game, weights, rows[i - window], -1);
        update(game, weights, rows[i], 1);
      }
    }
    const halfWidth = 1.96 * Math.sqrt(variance / records.length);
    return {
      mean: sum / records.length, expected,
      low: Math.max(0, expected - halfWidth), high: Math.min(maxHits, expected + halfWidth), records
    };
  }

  const api = Object.freeze({ zones, stats, generate, backtest, createPoolSampler });
  if (typeof window !== 'undefined') window.Lab = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
