import fs from 'node:fs/promises';
import path from 'node:path';

const source = 'https://raw.githubusercontent.com/ahbencat/futurefortune/master/datas';
const datasets = [
  ['ssq', 'ssq_all_data.json'],
  ['dlt', 'dlt_all_data.json'],
  ['fc3d', 'fc3d_all_data.json'],
];
// Latest records cross-checked against lottery-center announcements as of 2026-12-14.
const officialSupplements = {
  ssq: [{ date: '2026-12-13', issue_no: '2026143', front: ['07', '15', '17', '21', '27', '30'], back: ['14'] }],
  fc3d: [{ date: '2026-12-13', issue_no: '2026333', numbers: ['8', '6', '3'] }],
};
// Dates cross-checked against contemporary reports linked in data/DATA_SOURCE.md.
const dateCorrections = new Map([
  ['2005113', ['2005-05-30', '2005-04-30']],
  ['2005126', ['2005-05-14', '2005-05-13']],
  ['2005127', ['2005-05-15', '2005-05-14']],
  ['2006193', ['2006-07-21', '2006-07-20']],
]);
const root = path.resolve(import.meta.dirname, '..');
const dataDir = path.join(root, 'data');
await fs.mkdir(dataDir, { recursive: true });

function fail(name, index, reason) {
  throw new Error(`${name}[${index}] ${reason}`);
}
function validate(name, rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`${name} is empty or malformed`);
  const issues = new Set();
  let lastDate = '';
  const compact = rows.map((row, i) => {
    if (!row || typeof row.issue_no !== 'string' || !/^\d{5,7}$/.test(row.issue_no)) fail(name, i, 'invalid issue number');
    if (issues.has(row.issue_no)) fail(name, i, `duplicate issue ${row.issue_no}`);
    issues.add(row.issue_no);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || Number.isNaN(Date.parse(`${row.date}T00:00:00Z`))) fail(name, i, 'invalid date');
    if (new Date(row.date).toISOString().slice(0, 10) !== row.date || row.date <= lastDate) fail(name, i, 'dates must be valid and increasing');
    const sameYear = lastDate.slice(0, 4) === row.date.slice(0, 4);
    const expected = sameYear ? Number(rows[i - 1].issue_no.slice(-3)) + 1 : 1;
    if (row.issue_no.length !== (name === 'dlt' ? 5 : 7) || !row.date.slice(0, 4).endsWith(row.issue_no.slice(0, -3)) || Number(row.issue_no.slice(-3)) !== expected) fail(name, i, 'issue sequence or year mismatch');
    lastDate = row.date;
    if (name === 'fc3d') {
      if (!Array.isArray(row.numbers) || row.numbers.length !== 3 || row.numbers.some(n => !/^\d$/.test(String(n)))) fail(name, i, 'expected three digits');
      return [row.issue_no, row.date, row.numbers.map(Number), []];
    }
    const frontCount = name === 'ssq' ? 6 : 5;
    const backCount = name === 'ssq' ? 1 : 2;
    const frontMax = name === 'ssq' ? 33 : 35;
    const backMax = name === 'ssq' ? 16 : 12;
    const validSet = (values, count, max) => Array.isArray(values) && values.length === count && values.every(v => /^\d{1,2}$/.test(String(v)) && Number(v) >= 1 && Number(v) <= max) && new Set(values.map(Number)).size === count;
    if (!validSet(row.front, frontCount, frontMax)) fail(name, i, `invalid ${frontCount}-number front zone`);
    if (!validSet(row.back, backCount, backMax)) fail(name, i, `invalid ${backCount}-number back zone`);
    return [row.issue_no, row.date, row.front.map(Number), row.back.map(Number)];
  });
  return compact;
}

const output = {};
const old = JSON.parse((await fs.readFile(path.join(dataDir,'history.js'),'utf8')).trim().split(' = ')[1].slice(0,-1));
const today = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const files = new Map();
for (const [name, file] of datasets) {
  const response = await fetch(`${source}/${file}`, { headers: { 'User-Agent': 'LotteryResearchApp/1.0' } });
  if (!response.ok) throw new Error(`Download failed for ${file}: HTTP ${response.status}`);
  const text = await response.text();
  const raw = JSON.parse(text);
  files.set(file, JSON.stringify(raw)+'\n');
  for (const row of officialSupplements[name] ?? []) {
    const existing = raw.findIndex(item => item.issue_no === row.issue_no);
    if (existing === -1) raw.push(row);
    else if (Object.keys(row).some(key => String(raw[existing][key]) !== String(row[key]))) {
      fail(name, existing, 'upstream differs from announcement, check source');
    }
  }
  if (name === 'fc3d') {
    for (const row of raw) {
      const patch = dateCorrections.get(row.issue_no);
      if (patch && row.date === patch[0]) row.date = patch[1];
    }
  }
  output[name] = validate(name, raw);
  const previous = old[name];
  if (output[name].at(-1)[1] > today || JSON.stringify(output[name].slice(0,previous.length)) !== JSON.stringify(previous)) {
    throw Error(name + ' 发现未来日期、旧记录冲突或历史回退，取消更新');
  }
  console.log(name + ' 新增 ' + (output[name].length-previous.length) + ' 期');
  console.log(`${name}: ${output[name].length} records, ${output[name][0][1]}–${output[name].at(-1)[1]}`);
}
for (const [file,text] of files) await fs.writeFile(path.join(dataDir,file),text,'utf8');
const script = 'window.DRAW_DATA = ' + JSON.stringify(output) + ';\n';
await fs.writeFile(path.join(dataDir, 'history.js.tmp'), script, 'utf8');
await fs.rename(path.join(dataDir, 'history.js.tmp'), path.join(dataDir, 'history.js'));
console.log(`Wrote ${path.join(dataDir, 'history.js')}`);
