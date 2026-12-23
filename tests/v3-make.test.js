'use strict';
// 出力を作る画面の形（yorozu-plans Q-2527・D2191）: 面（1 行と主のボタン 1 つ）→ 主な入力 → 見本 → 折りたたみの設定。紙の枚数の数え方
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../calc.js'), TEXT = require('../text.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('面 → 主な入力 → 見本 → 折りたたみの設定 → そのほかの順。主のボタンは 1 つで面の中。h1 と JSON-LD の name が同じ', () => {
  const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-set"', 'id="people"', 'id="duties"', 'id="start"', 'class="v3-sample"', 'class="v3-fold"', 'id="opt-end"', 'class="v3-rest"', 'id="print-area"'].map((s) => html.indexOf(s));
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
  assert.equal(TEXT.duty.by(3, 4, ['たろう'], 0), '1人 3〜4回（差 1回）');
  assert.equal(TEXT.duty.by(3, 3, ['1班'], 0), '1班 3回'); assert.equal(TEXT.duty.by(20, 21, ['たろう'], 42), '空き 42か所・1人 20〜21回');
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

let hasPw = true;
try { require.resolve('playwright'); } catch (e) { hasPw = false; }
// 本物の画面: NODE_PATH=<playwright を入れた node_modules> node --test tests/v3-make.test.js
test('打つ間・設定を選ぶ間に、触っている欄が動かない（ブラウザの位置の直しを切って見る）', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 664], [390, 844], [1280, 800]]) {
      const p = await b.newPage({ viewport: { width, height } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href);
      await p.addStyleTag({ content: '* { overflow-anchor: none !important }' });
      const top = (s) => p.evaluate((q) => document.querySelector(q).getBoundingClientRect().top, s);
      // 字を入れる時にブラウザがカーソルを見える所へ出す動きは数えない（値を直に入れ、ページの伸び縮みだけを見る）
      const put = (s, v) => p.evaluate(([q, t]) => { const e = document.querySelector(q); e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, [s, v]);
      const still = async (see, act, name) => {
        await p.focus(see);
        await p.waitForTimeout(50);
        const y = await top(see);
        await act();
        await p.waitForTimeout(350);
        assert.ok(Math.abs(await top(see) - y) <= 1, `${width}x${height} ${name}: ${y} → ${await top(see)}`);
      };
      await still('#duties', () => put('#duties', 'ほうき 2\nぞうきん 2\n黒板\nごみ捨て'), '当番を足す');
      await still('#people', () => put('#people', ''), '名前を消す');
      await still('#people', () => put('#people', '青木\n井上\n上田'), '名前を入れる（空きが出る）');
      await still('#people', () => put('#people', Array.from({ length: 40 }, (_, i) => 'たろう' + i).join('\n')), '40 人');
      await still('#duties', () => put('#duties', ''), '当番を消す');
      await still('#duties', () => put('#duties', '日直'), '当番を入れる');
      await p.evaluate(() => { document.getElementById('opt-unit').open = true; });
      await p.locator('input[value=week]').scrollIntoViewIfNeeded();
      await still('input[value=week]', () => p.check('input[value=week]'), '週ごとにする');
      await p.close();
    }
  } finally { await b.close(); }
});
