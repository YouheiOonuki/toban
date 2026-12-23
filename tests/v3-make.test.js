'use strict';
// 出力を作る画面の形（yorozu-plans Q-2527・D2191）: 面（1 行と主のボタン 1 つ）→ 見本 → 設定。紙の枚数の数え方
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../calc.js'), TEXT = require('../text.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('面 → 見本 → 設定 → そのほかの順。主のボタンは 1 つで面の中。h1 と JSON-LD の name が同じ', () => {
  const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-sample"', 'class="v3-set"', 'id="people"', 'id="opt-end"', 'class="v3-rest"', 'id="print-area"'].map((s) => html.indexOf(s));
  assert.ok(at[0] > 0);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.equal(html.split('btn-primary').length - 1, 1);
  assert.equal(html.match(/<h1>([^<]+)<\/h1>/)[1], html.match(/"name": "([^"]+)"/)[1]);
  assert.ok(html.indexOf('./skin-v3.css') > html.indexOf('./style.css'));
  assert.doesNotMatch(html, /app-header|app-main|app-footer/);
});
test('面の 1 行: 枚数・人数か班の数・日数か週の数', () => {
  assert.equal(TEXT.duty.made(1, ['1班', '2班'], 21, 'day').join(''), 'A4 1枚。2班 × 21日');
  assert.equal(TEXT.duty.made(2, ['1班', 'たろう'], 4, 'week').join(''), 'A4 2枚。2人 × 4週');
  assert.equal(TEXT.duty.summary(3, 4, ['たろう']), '1 人 3〜4 回（差 1 回）');
  assert.equal(TEXT.duty.summary(3, 3, ['1班']), '1 班 3 回');
});
test('pageCount: 行の途中で切らず次の紙へ。次の紙では表の頭を繰り返す。離さない組は一緒に送る', () => {
  const rows = (n, y = 0) => Array.from({ length: n }, (_, i) => ({ top: y + i * 10, bottom: y + i * 10 + 10, head: 10 }));
  assert.equal(C.pageCount(rows(10), 100), 1);
  assert.equal(C.pageCount(rows(11), 100), 2);
  assert.equal(C.pageCount(rows(19), 100), 2);   // 2 枚目は頭 10 と 9 行
  assert.equal(C.pageCount(rows(20), 100), 3);
  assert.equal(C.pageCount([...rows(10), { top: 100, bottom: 104, head: 0, join: 'prev' }], 100), 2);
  assert.equal(C.pageCount([...rows(9), { top: 90, bottom: 98, head: 0, join: 'next' }, { top: 98, bottom: 108, head: 0 }], 100), 2);
  assert.ok(Math.abs(C.A4_INNER - 1031.8) < 0.1);
});
