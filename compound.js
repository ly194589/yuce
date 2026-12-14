'use strict';

const Compound = (() => {
  const L = typeof window === 'undefined' ? require('./engine.js') : window.Lab;
  const K = typeof window === 'undefined' ? require('./keeper.js') : Keeper;
  const maxSizes = Object.freeze({
    ssq: Object.freeze([12, 8]),
    dlt: Object.freeze([11, 8]),
    fc3d: Object.freeze([9, 9, 9])
  });

  // Counts and fair-draw odds depend on the sizes only. A representative pool
  // also supplies these quantities when the archive is too short to backtest.
  function shape(game, sizes) {
    const spec = L.zones(game);
    if (!Array.isArray(sizes) || sizes.length !== spec.length ||
        spec.some(({ k }, i) => !Number.isInteger(sizes[i]) || sizes[i] < k || sizes[i] > maxSizes[game][i])) {
      throw new RangeError('复式分区选号数量有误');
    }
    if (spec.every(({ k }, i) => sizes[i] === k)) throw new RangeError('复式至少一个区或位置需多选号码');
    return spec.map(({ min }, i) => Array.from({ length: sizes[i] }, (_, n) => min + n));
  }

  function generate(game, rows, options = {}) {
    const { sizes, seed, count = 1 } = options;
    shape(game, sizes);
    if (!Number.isSafeInteger(count) || count < 1 || count > 10) throw new RangeError('每批可生成 1 至 10 组复式');
    const draw = L.createPoolSampler(game, rows, options).batch(seed);
    const pools = new Map();
    for (let i = 0; pools.size < count && i < 10000; i++) {
      const pool = draw();
      pools.set(JSON.stringify(pool), pool);
    }
    if (pools.size < count) throw new RangeError('无法生成足够的不同组合，请减少组数');
    return [...pools.values()];
  }

  function backtest(game, rows, options = {}) {
    const { sizes, count = 100, window = 100 } = options;
    const sample = shape(game, sizes);
    if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(window) || window < 1) {
      throw new RangeError('回测期数和窗口必须为正整数');
    }
    const start = Math.max(window, rows.length - count);
    const sampler = L.createPoolSampler(game, rows.slice(start - window, start), options);
    const records = [];
    let hits = 0, winning = 0;
    for (let i = start; i < rows.length; i++) {
      // Freeze the prediction before inspecting this draw. Only this result
      // and older draws may then be used for the next prediction.
      const pool = sampler.batch('roll-v1|' + rows[i - 1][0])();
      const row = rows[i];
      const winners = K.check(game, pool, row);
      if (winners > 0) hits++;
      winning += winners;
      records.push({ issue: row[0], date: row[1], pool, actual: row.slice(2), winning: winners });
      sampler.advance(rows[i - window], row);
    }
    return {
      records, tickets: K.count(game, sample), hits, winning,
      rate: records.length ? hits / records.length : null, expected: K.odds(game, sample)
    };
  }

  return Object.freeze({ generate, backtest, maxSizes });
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Compound;
