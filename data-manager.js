(function () {
  'use strict';

  const storageKey = 'caishu.draws.v1';
  const source = 'https://raw.githubusercontent.com/ahbencat/futurefortune/master/datas/';
  const names = { ssq: '双色球', dlt: '大乐透', fc3d: '福彩 3D' };
  const games = Object.keys(names);
  const storageError = '浏览器无法使用本地存储，请允许网站保存数据并检查可用空间。';
  let warning = '';

  function builtIn() {
    const result = {};
    for (const game of games) {
      result[game] = window.DRAW_DATA[game].map(([id, day, a, b]) => [id, day, [...a], [...b]]);
    }
    return result;
  }

  function validate(game, row, index, today) {
    const label = names[game] + '第 ' + (index + 1) + ' 条记录';
    if (!Array.isArray(row) || row.length !== 4) throw new Error(label + '应包含期号、开奖日期和两个号码数组。');
    const [id, day, a, b] = row;
    const idPattern = game === 'dlt' ? /^\d{5}$/ : /^\d{7}$/;
    if (typeof id !== 'string' || !idPattern.test(id) || id.endsWith('000')) throw new Error(label + '的期号无效，请按原始位数填写字符串。');
    const issue = names[game] + '第 ' + id + ' 期';
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) {
      throw new Error(issue + '日期无效，请使用 YYYY-MM-DD 格式。');
    }
    if (day > today) throw new Error(issue + '的日期晚于北京时间今天。');
    if (!day.slice(0, 4).endsWith(id.slice(0, -3))) throw new Error(issue + '与开奖年份不符。');
    function zone(values, count, max, name, digits = false) {
      const min = digits ? 0 : 1;
      if (!Array.isArray(values) || values.length !== count || [...values].some(n => !Number.isInteger(n) || n < min || n > max)) {
        throw new Error(issue + name + '应填写 ' + count + ' 个 ' + min + ' 至 ' + max + ' 的整数。');
      }
      if (!digits && new Set(values).size !== count) throw new Error(issue + name + '的号码不能重复。');
      return digits ? [...values] : [...values].sort((x, y) => x - y);
    }
    if (game === 'fc3d') {
      if (!Array.isArray(b) || b.length) throw new Error(issue + '第四项必须为空数组。');
      return [id, day, zone(a, 3, 9, '百、十、个位', true), []];
    }
    return game === 'ssq'
      ? [id, day, zone(a, 6, 33, '红球'), zone(b, 1, 16, '蓝球')]
      : [id, day, zone(a, 5, 35, '前区'), zone(b, 2, 12, '后区')];
  }

  // Work on a private copy. A single write after all games pass avoids partial imports.
  function append(data, payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Object.keys(payload).length ||
        Object.keys(payload).some(game => !Object.hasOwn(names, game))) {
      throw new Error('请导入包含 ssq、dlt 或 fc3d 的 JSON 对象。');
    }
    const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    let added = 0;
    for (const [game, rows] of Object.entries(payload)) {
      if (!Array.isArray(rows)) throw new Error(names[game] + '记录应为数组。');
      const target = data[game];
      const byId = new Map(target.map(row => [row[0], row]));
      const sorted = Array.from(rows, (row, i) => validate(game, row, i, today))
        .sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
      for (const row of sorted) {
        const [id, day] = row;
        const existing = byId.get(id);
        const issue = names[game] + '第 ' + id + ' 期';
        if (existing) {
          if (JSON.stringify(existing) !== JSON.stringify(row)) throw new Error(issue + '与已有记录冲突，请核对日期和号码。');
          continue;
        }
        const last = target.at(-1);
        if (last) {
          if (day <= last[1]) throw new Error(issue + '日期重复或过早，只能追加新开奖。');
          const yearChange = Number(day.slice(0, 4)) - Number(last[1].slice(0, 4));
          const expected = yearChange ? 1 : Number(last[0].slice(-3)) + 1;
          if (yearChange > 1 || Number(id.slice(-3)) !== expected) throw new Error(issue + '与第 ' + last[0] + ' 期不连续，请补齐中间期次。');
        }
        target.push(row);
        byId.set(id, row);
        added++;
      }
    }
    return added;
  }

  function read() {
    let text;
    try { text = window.localStorage.getItem(storageKey); }
    catch { throw new Error(storageError); }
    const data = builtIn();
    if (text !== null) {
      try { append(data, JSON.parse(text)); }
      catch { throw new Error('本地增量记录损坏或与内置数据冲突，请先恢复内置数据。'); }
    }
    return data;
  }

  function load() {
    warning = '';
    try { return read(); }
    catch (error) {
      warning = error.message;
      return builtIn();
    }
  }

  function merge(payload) {
    const data = read();
    if (append(data, payload)) {
      const extra = {};
      for (const game of games) {
        const rows = data[game].slice(window.DRAW_DATA[game].length);
        if (rows.length) extra[game] = rows;
      }
      try { window.localStorage.setItem(storageKey, JSON.stringify(extra)); }
      catch { throw new Error(storageError); }
    }
    warning = '';
    return data;
  }

  function reset() {
    try { window.localStorage.removeItem(storageKey); }
    catch { throw new Error(storageError); }
    warning = '';
    return builtIn();
  }

  // Only the known source typos are normalized. User-supplied dates are always checked as given.
  const correctedDates = new Map([
    ['2005113/2005-05-30', '2005-04-30'], ['2005126/2005-05-14', '2005-05-13'],
    ['2005127/2005-05-15', '2005-05-14'], ['2006193/2006-07-21', '2006-07-20']
  ]);
  function fromSource(game, rows) {
    if (!Array.isArray(rows) || !rows.length) throw new Error(names[game] + '数据源返回异常，未更新。');
    function numbers(values) {
      if (!Array.isArray(values)) return null;
      return values.map(v => typeof v === 'string' && /^\d{1,2}$/.test(v) ? Number(v) : v);
    }
    return rows.map(row => {
      if (!row || typeof row !== 'object') throw new Error(names[game] + '数据源记录无效，未更新。');
      const { issue_no: id, date } = row;
      return game === 'fc3d'
        ? [id, correctedDates.get(id + '/' + date) || date, numbers(row.numbers), []]
        : [id, date, numbers(row.front), numbers(row.back)];
    });
  }

  async function update() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let raw;
    try {
      raw = await Promise.all(games.map(async game => {
        const response = await fetch(source + game + '_all_data.json', {
          signal: controller.signal, cache: 'no-store', credentials: 'omit'
        });
        if (!response.ok) throw new Error();
        return response.json();
      }));
    } catch {
      controller.abort();
      throw new Error('无法获取 GitHub 开奖数据，请稍后重试或导入本地 JSON 文件。');
    } finally { clearTimeout(timeout); }
    // Re-read local changes made while the requests were in flight.
    return merge(Object.fromEntries(games.map((game, i) => [game, fromSource(game, raw[i])])));
  }

  window.Archive = Object.freeze({ load, merge, reset, update, get warning() { return warning; } });
})();
