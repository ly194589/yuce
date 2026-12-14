const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.join(__dirname, '../data-manager.js'), 'utf8');
const base = {
  ssq: [['2024001', '2024-01-02', [1, 3, 5, 7, 9, 11], [1]]],
  dlt: [['24001', '2024-01-01', [1, 2, 3, 4, 5], [1, 2]]],
  fc3d: [['2024001', '2024-01-01', [9, 9, 8], []]]
};
const add3 = ['2024002', '2024-01-02', [0, 3, 0], []];
const addS = ['2024002', '2024-01-04', [1, 3, 5, 7, 9, 33], [16]];
const addD = ['24002', '2024-01-03', [1, 2, 3, 4, 35], [2, 12]];
const plain = data => JSON.parse(JSON.stringify(data));
function create(input = base, fetch = () => { throw new Error('offline'); }) {
  const entries = new Map();
  const localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key)
  };
  const window = { DRAW_DATA: plain(input), localStorage };
  const context = vm.createContext({ window, fetch, setTimeout, clearTimeout, AbortController });
  vm.runInContext(code, context);
  return { api: window.Archive, window, entries, reload: () => vm.runInContext(code, context) };
}

function mock(source) {
  return async url => {
    const game = url.split('/').at(-1).split('_')[0];
    return { ok: true, json: async () => source[game] };
  };
}

const raw = {
  ssq: [{ issue_no: '2024002', date: addS[1], front: ['01', '03', '05', '07', '09', '33'], back: ['16'] }],
  dlt: [{ issue_no: '24002', date: addD[1], front: ['01', '02', '03', '04', '35'], back: ['02', '12'] }],
  fc3d: [{ issue_no: '2024002', date: add3[1], numbers: ['0', '3', '0'] }]
};

test('离线读取与重置不会修改内置记录或其他存储项', () => {
  const { api, entries, window } = create();
  entries.set('user.favorites', 'keep');
  api.load().ssq[0][2].pop();
  assert.deepEqual(window.DRAW_DATA, base);
  api.merge({ fc3d: [add3] });
  assert.deepEqual(plain(api.reset()), base);
  assert.deepEqual([...entries], [['user.favorites', 'keep']]);
});

test('多彩种倒序导入，分区排序与去重，3D 保留前导零和位置，只持久化增量', () => {
  const { api, entries, reload, window } = create();
  const third = ['2024003', '2024-01-03', [1, 2, 0], []];
  const unsorted = plain(addS);
  unsorted[2].reverse();
  const result = api.merge({ fc3d: [third, add3, add3], ssq: [unsorted, ...base.ssq] });
  assert.deepEqual(plain(result.fc3d), [...base.fc3d, add3, third]);
  assert.deepEqual(plain(result.ssq.at(-1)), addS);
  assert.equal(entries.size, 1);
  assert.deepEqual(JSON.parse([...entries.values()][0]), { ssq: [addS], fc3d: [add3, third] });
  reload();
  assert.deepEqual(plain(window.Archive.load()), plain(result));
  assert.deepEqual(plain(window.Archive.merge(result)), plain(result));
});

test('跨年期号从 001 开始，拒绝重复日期、缺期、年份不符与无效日历日期', () => {
  const { api } = create();
  assert.throws(() => api.merge({ fc3d: [['2025002', '2025-01-02', [1, 2, 3], []]] }), /不连续/);
  assert.throws(() => api.merge({ fc3d: [['2024002', '2024-01-01', [1, 2, 3], []]] }), /日期/);
  assert.throws(() => api.merge({ fc3d: [['2024002', '2025-01-01', [1, 2, 3], []]] }), /年份/);
  assert.throws(() => api.merge({ fc3d: [['2024002', '2024-02-30', [1, 2, 3], []]] }), /日期/);
  assert.throws(() => api.merge({ fc3d: [['9999001', '9999-01-01', [1, 2, 3], []]] }), /晚于/);
  assert.equal(api.merge({ dlt: [['25001', '2025-01-01', [1, 2, 3, 4, 5], [1, 2]]] }).dlt.length, 2);
});

test('拒绝新旧记录冲突，整批取消并保留上次成功的导入', () => {
  const { api, entries } = create();
  const before = api.merge({ ssq: [addS] });
  const saved = [...entries];
  assert.throws(() => api.merge({ dlt: [addD], ssq: [[addS[0], addS[1], addS[2], [9]]] }), /冲突/);
  assert.throws(() => api.merge({ fc3d: [add3, [add3[0], add3[1], [3, 0, 0], []]] }), /冲突/);
  assert.deepEqual([...entries], saved);
  assert.deepEqual(plain(api.load()), plain(before));
});

test('拒绝未知字段、错误结构、越界、重号和非整数', () => {
  const { api, entries } = create();
  for (const payload of [null, [], {}, { foo: [] }, { ssq: 3 }, { dlt: [[]] }, { dlt: [[24002, addD[1], addD[2], addD[3]]] },
    { fc3d: [[add3[0], add3[1], [1, 2, 3], [1]]] }, { fc3d: [[add3[0], add3[1], [0, 0, '1'], []]] },
    { ssq: [[addS[0], addS[1], addS[2], [17]]] }, { ssq: [[addS[0], addS[1], [1, 2, 3, 4, 5, 5], [1]]] },
    { dlt: [[addD[0], addD[1], [1, 2, 3, 4, 36], [1, 2]]] }, { dlt: [[addD[0], addD[1], addD[2], [2, 2]]] },
    { fc3d: [[add3[0], add3[1], [0, 0.1, 0], []]] }]) {
    assert.throws(() => api.merge(payload), /[一-龥]/);
  }
  assert.equal(entries.size, 0);
});

test('存储禁用、容量不足或本地数据损坏时仍可查询内置数据', () => {
  const { api, entries, window } = create();
  api.merge({ ssq: [addS] });
  entries.set([...entries.keys()][0], '{bad');
  assert.deepEqual(plain(api.load()), base);
  assert.match(api.warning, /损坏/);
  assert.throws(() => api.merge({ fc3d: [add3] }), /损坏/);
  api.reset();
  window.localStorage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => api.merge({ ssq: [addS] }), /本地存储/);
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('disabled'); } });
  assert.deepEqual(plain(api.load()), base);
  assert.match(api.warning, /本地存储/);
  assert.throws(() => api.reset(), /本地存储/);
  assert.throws(() => api.merge({ fc3d: [add3] }), /本地存储/);
});

test('在线刷新补齐三种记录，可反复执行，保留请求期间的手动追加', async () => {
  const { api } = create(base, mock(raw));
  const pending = api.update();
  const third = ['2024003', '2024-01-03', [7, 2, 0], []];
  api.merge({ fc3d: [add3, third] });
  const result = plain(await pending);
  assert.deepEqual(result, { ssq: [...base.ssq, addS], dlt: [...base.dlt, addD], fc3d: [...base.fc3d, add3, third] });
  assert.deepEqual(plain(await api.update()), result);
  assert.deepEqual(plain(api.load()), result);
});

test('网络失败、无效响应或任一彩种校验失败时均不写入', async () => {
  for (const fetch of [undefined, async () => ({ ok: false }), mock({ ...raw, ssq: [] }), mock({ ...raw, dlt: [null] }),
    mock({ ...raw, fc3d: [{ ...raw.fc3d[0], numbers: ['1', '2', 'X'] }] })]) {
    const { api, entries } = create(base, fetch);
    await assert.rejects(api.update(), /[一-龥]/);
    assert.equal(entries.size, 0);
  }
});

test('用完整历史及上游原始数据进行离线刷新，保留日期校正和补录', async () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../data/history.js'), 'utf8'), { window });
  const upstream = Object.fromEntries(Object.keys(base).map(game => [game, require('../data/' + game + '_all_data.json')]));
  const { api, entries } = create(window.DRAW_DATA, mock(upstream));
  const result = await api.update();
  assert.deepEqual(plain(result), plain(window.DRAW_DATA));
  assert.equal(entries.size, 0);
  for (const rows of Object.values(result)) {
    assert.ok(rows.length > 2500);
    assert.ok(rows.every((r, i) => !i || rows[i - 1][1] < r[1]));
  }
});
