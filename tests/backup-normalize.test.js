// バックアップを読んだ中身の正規化など、この repo だけの確かめ。形の確かめは共通の本体（同じフォルダの backup.test.js。値は backup.values.json）にある（yorozu-plans 7.271）。
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildBackup, parseBackup, normalizeDuty, normalizeGroup, encodeGroupShare, encodeDutyShare } = require('../calc.js');

const TOOL = 'toban';
const DATA = { duty: normalizeDuty({ people: '青木\n井上', duties: '日直' }), group: normalizeGroup({ people: '青木,男', history: [{ at: 'x', groups: [['青木']] }] }) };

test('書き出し→読み込み→正規化で同じ中身', () => {
  const r = parseBackup(JSON.stringify(buildBackup(TOOL, DATA)), TOOL, ['group']);
  assert.equal(r.ok, true);
  assert.deepEqual(normalizeDuty(r.data.duty), DATA.duty);
  assert.deepEqual(normalizeGroup(r.data.group), DATA.group);
});

test('受け取って保存した割り当て（received）は、書き出し→読み込みでも残る。無い・読めない物は持たない', () => {
  const g = encodeGroupShare({ people: [{ name: '青木' }, { name: '井上' }], seed: 3, groups: [['井上'], ['青木']] }, true);
  const d = encodeDutyShare({ people: ['青木', '井上'], duties: [{ name: '日直', k: 1 }], settings: { start: '2026-12-01', end: '2026-12-02' }, seed: 3, table: [[[1]], [[0]]] }, true);
  const r = parseBackup(JSON.stringify(buildBackup(TOOL, { duty: normalizeDuty({ received: d }), group: normalizeGroup({ received: g }) })), TOOL, ['group']);
  assert.equal(normalizeGroup(r.data.group).received, g);
  assert.equal(normalizeDuty(r.data.duty).received, d);
  for (const bad of [undefined, null, 1, '', 'x', d]) assert.ok(!('received' in normalizeGroup({ received: bad })));
  assert.ok(!('received' in normalizeDuty({ received: g })));
});
