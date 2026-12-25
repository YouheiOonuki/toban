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
test('グループ分け（日本語・英語）も同じ順。主のボタンは 1 つで面の中', () => {
  for (const f of ['group/index.html', 'en/index.html']) {
    const h = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-set', 'id="names"', 'id="by"', 'id="n"', 'class="v3-sample"', 'id="reroll"', 'id="paper"', 'class="v3-fold"', 'id="opt-cond"', 'class="v3-rest"', 'id="print-area"'].map((s) => h.indexOf(s));
    assert.ok(at[0] > 0, f);
    assert.deepEqual(at, [...at].sort((a, b) => a - b), f);
    assert.equal(h.split('btn-primary').length - 1, 1);
    assert.equal(h.match(/<h1>([^<]+)<\/h1>/)[1], h.match(/"name": "([^"]+)"/)[1]);
    assert.doesNotMatch(h, /app-header|app-main|app-footer|class="fixbar|道具/);
    assert.ok(h.indexOf('../make.js') < h.indexOf('../group.js'));
  }
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').includes("'./make.js'"));
});
test('献立も同じ順。主のボタンは 1 つで面の中。面の 1 行と 2 行目', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'kondate/index.html'), 'utf8'), K = require('../kondate/kondate-calc.js');
  const at = ['<main class="v3-make">', '<h1>', 'class="v3-out"', 'id="made"', 'class="btn-primary"', 'class="v3-set"', 'id="dishes"', 'id="start"', 'id="weeks"', 'class="v3-sample"', 'id="reroll"', 'id="paper"', 'class="v3-fold"', 'id="opt-rule"', 'class="v3-rest"', 'id="print-area"'].map((s) => h.indexOf(s));
  assert.ok(at[0] > 0);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.equal(h.split('btn-primary').length - 1, 1);
  assert.equal(h.match(/<h1>([^<]+)<\/h1>/)[1], h.match(/"name": "([^"]+)"/)[1]);
  assert.doesNotMatch(h, /app-header|app-main|app-footer|class="fixbar|道具(?!の説明)/);
  assert.equal(K.made(1, 14).join(''), 'A4 1枚・14日分の献立');
  assert.equal(K.by(12, 2, true, 0), '12品・同じ料理は 2回まで');
  assert.equal(K.by(40, 1, false, 0), '40品・同じ料理なし');
  assert.equal(K.by(40, 1, false, 2), '40品・決まった日 2つ');
});
test('面の 1 行: 枚数・人数か班の数・日数か週の数', () => {
  assert.equal(TEXT.duty.made(1, ['1班', '2班'], 21, 'day').join(''), 'A4 1枚・2班 × 21日');
  assert.equal(TEXT.duty.made(2, ['1班', 'たろう'], 4, 'week').join(''), 'A4 2枚・2人 × 4週');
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
  // 紙の 4 分の 1 より高い頭は、次の紙で繰り返さない
  const tall = (head) => [{ top: 0, bottom: head, head: 0, join: 'next' }, ...Array.from({ length: 5 }, (_, i) => ({ top: head + i * 35, bottom: head + i * 35 + 35, head }))];
  assert.equal(C.pageCount(tall(30), 100), 3);   // 2 枚目は 35 が 2 行
  assert.equal(C.pageCount(tall(25), 100), 3); assert.equal(C.pageCount(tall(20), 100), 3);
  assert.equal(C.pageCount(rows(10).map((r) => ({ ...r, bottom: r.bottom + 0.2 })), 100), 2);   // 0.2px でも越えれば次の紙
});

let hasPw = true;
try { require.resolve('playwright'); } catch (e) { hasPw = false; }
// 本物の画面: NODE_PATH=<playwright を入れた node_modules> node --test tests/v3-make.test.js
test('打つ間・設定を選ぶ間に、触っている欄が動かない', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 664], [390, 844], [1280, 800]]) {
      const p = await b.newPage({ viewport: { width, height } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href);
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
test('グループ分け: 名簿と数を替えても、くじを引き直しても、触っている物が動かない', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    for (const f of ['group', 'en']) for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
      const p = await b.newPage({ viewport: { width, height } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', f, 'index.html')).href);
      const still = async (see, act, name) => {
        await p.locator(see).scrollIntoViewIfNeeded();
        await p.focus(see);
        await p.waitForTimeout(50);
        const top = () => p.evaluate((q) => document.querySelector(q).getBoundingClientRect().top, see), y = await top();
        await act();
        await p.waitForTimeout(350);
        assert.ok(Math.abs(await top() - y) <= 1, `${f} ${width}x${height} ${name}: ${y} → ${await top()}`);
      };
      const put = (s, v) => p.evaluate(([q, t]) => { const e = document.querySelector(q); e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, [s, v]);
      await still('#names', () => put('#names', '120'), '120 人');
      await still('#n', () => put('#n', '30'), '30 班');
      await still('#n', () => put('#n', '3'), '3 班');
      await still('#reroll', () => p.click('#reroll'), 'くじを引き直す');
      await p.evaluate(() => { document.getElementById('opt-cond').open = true; });
      await still('#apart', () => put('#apart', '1、2、3、4、5'), '別の班');
      await p.close();
    }
  } finally { await b.close(); }
});
test('献立: 幅 320・390 で 7 日ぶんが画面の中。料理・期間・設定を替えても、触っている物が動かない', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
      const p = await b.newPage({ viewport: { width, height } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', 'kondate/index.html')).href);
      const out = await p.evaluate(() => { const box = document.getElementById('paper').getBoundingClientRect(); return [...document.querySelectorAll('#paper td, #paper td span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > box.right || r.left < box.left); }).length; });
      assert.equal(out, 0, width + ': 見本からはみ出た物');
      const still = async (see, act, name) => {
        await p.locator(see).first().scrollIntoViewIfNeeded();
        await p.locator(see).first().focus();
        await p.waitForTimeout(50);
        const top = () => p.evaluate((q) => document.querySelector(q).getBoundingClientRect().top, see), y = await top();
        await act();
        await p.waitForTimeout(80);
        assert.ok(Math.abs(await top() - y) <= 1, `${width}x${height} ${name}: ${y} → ${await top()}`);
      };
      const put = (s, v, t = 'input') => p.evaluate(([q, x, y]) => { const e = document.querySelector(q); e.value = x; e.dispatchEvent(new Event(y, { bubbles: true })); }, [s, v, t]);
      await still('#dishes', () => put('#dishes', 'カレー,肉\n鮭,魚'), '2 品');
      await still('#dishes', () => put('#dishes', ''), '空');
      await still('#dishes', () => put('#dishes', Array.from({ length: 40 }, (_, i) => '料理' + i + ',肉').join('\n')), '40 品');
      await still('#weeks', () => put('#weeks', '5', 'change'), '5 週');
      await still('#weeks', () => put('#weeks', '1', 'change'), '1 週');
      await still('#reroll', () => p.click('#reroll'), 'くじを引き直す');
      await p.evaluate(() => { document.getElementById('opt-rule').open = document.getElementById('opt-print').open = true; });
      await still('#memo', () => p.click('#memo'), 'メモ');
      await still('#fixed', () => put('#fixed', '金: カレー'), '決まった日');
      await p.close();
    }
  } finally { await b.close(); }
});

test('グループ分け: 守れない条件の理由は 1 行と「ほか N 件」。設定「印刷」の右は、紙に出る見出し', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch();
  try {
    for (const [f, more, title] of [['group', /^ほか \d+ 件$/, '見出し: 班分け'], ['en', /^\d+ more$/, 'Title: Groups']]) {
      const p = await b.newPage({ viewport: { width: 390, height: 844 } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', f, 'index.html')).href);
      const state = () => p.textContent('#opt-print .opt-state');
      assert.equal(await state(), title);
      assert.ok(title.endsWith(await p.textContent('#print-area .p-title')));
      const put = (s, v) => p.evaluate(([q, t]) => { const e = document.querySelector(q); e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, [s, v]);
      await put('#title', '理科');
      await p.waitForTimeout(350);   // 打つ間は少し待ってから描く
      assert.equal(await state(), title.replace(/: .*/, ': 理科'));
      await put('#names', '1\n2\n3\n4\n5\n6\n7\n8'.replace(/\d/g, 'な$&'));
      await put('#n', '2');
      await put('#apart', 'な1、な2、な3、な4、な5');
      await p.waitForTimeout(350);
      assert.equal(await p.locator('#notes li.bad:visible').count(), 1);
      assert.match(await p.textContent('#notes summary'), more);
      await p.click('#notes summary');
      const n = await p.locator('#notes li.bad:visible').count();
      assert.equal(n, 1 + Number((await p.textContent('#notes summary')).match(/\d+/)[0]));
      await p.evaluate(() => document.getElementById('reroll').click());
      await p.waitForTimeout(350);
      assert.ok(await p.locator('#notes li.bad:visible').count() > 1);   // 引き直しても開いたまま
      await p.close();
    }
  } finally { await b.close(); }
});

test('当番表: 「横にスクロール」は、表が見本に入らない時だけ、紙の外（上）に出る。印刷には出ない', { skip: !hasPw && 'playwright が無い' }, async () => {
  assert.ok(html.indexOf('id="side"') > 0 && html.indexOf('id="side"') < html.indexOf('id="paper"'));
  const b = await require('playwright').chromium.launch();
  try {
    for (const width of [320, 390, 1280]) {
      const p = await b.newPage({ viewport: { width, height: 844 } });
      await p.route(/^https?:/, (r) => r.abort());
      await p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', 'index.html')).href);
      const see = () => p.evaluate(() => { const s = document.getElementById('side'), q = document.getElementById('paper'); return { shown: s.getClientRects().length > 0, over: q.scrollWidth > q.clientWidth + 1, above: s.getBoundingClientRect().bottom <= q.getBoundingClientRect().top, inside: q.textContent.includes('横にスクロール') || document.getElementById('print-area').textContent.includes('横にスクロール'), page: document.documentElement.scrollWidth <= innerWidth }; });
      let m = await see();
      assert.deepEqual([m.shown, m.over, m.inside, m.page], [false, false, false, true], width + ' 例');
      await p.fill('#people', Array.from({ length: 20 }, (_, i) => 'なまえ' + i).join('\n'));
      await p.fill('#duties', Array.from({ length: 12 }, (_, i) => '体育館ステージ' + 'あいうえおかきくけこさし'[i]).join('\n'));
      await p.waitForTimeout(400);
      m = await see();
      assert.deepEqual([m.shown, m.inside, m.page], [m.over, false, true], String(width));
      if (width < 800) assert.deepEqual([m.shown, m.above], [true, true], String(width));
      await p.emulateMedia({ media: 'print' });
      assert.equal(await p.isVisible('#side'), false);
      await p.emulateMedia({ media: 'screen' });
      await p.fill('#duties', ''); await p.waitForTimeout(400);
      assert.equal(await p.isVisible('#side'), false, width + ' 当番が空');
      await p.close();
    }
  } finally { await b.close(); }
});

test('面の紙の枚数は、刷った PDF の枚数と同じ（当番表・献立）。表が紙の幅に入らず縮む時も', { skip: !hasPw && 'playwright が無い' }, async () => {
  const b = await require('playwright').chromium.launch(), A = [...'あいうえおかきくけこさし'];
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    await p.route(/^https?:/, (r) => r.abort());
    const go = (f) => p.goto(require('node:url').pathToFileURL(path.join(__dirname, '..', f)).href);
    const put = (v) => p.evaluate((o) => { for (const [k, x] of Object.entries(o)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = x; else e.value = x; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); } }, v);
    const seen = new Set();
    const same = async (name) => {
      await p.waitForTimeout(400);
      const made = await p.textContent('#made'), pdf = (await p.pdf({ preferCSSPageSize: true })).toString('latin1');
      const n = (pdf.match(/\/Type\s*\/Page(?!s)/g) || []).length;
      assert.ok(n > 0); assert.equal(Number(made.match(/A4 (\d+)枚/)[1]), n, name + ': ' + made);
      seen.add(n);
    };
    await go('index.html');
    for (const [d, duty, who, end, counts, credit, title] of [
      [2, '当番', '名前', '2027-01-15', true, true, ''], [12, '体育館ステージ', '名前', '2027-01-31', true, true, ''], [12, '当番', '名前', '2027-04-30', true, true, ''],
      [3, 'ゴミ捨て場までの運搬', 'Alexander-', '2027-01-31', true, true, ''], [12, '日直', 'Alexander-', '2027-02-28', true, true, ''], [6, '二階の理科準備室と廊下の窓', '出席番号つきの長い名前', '2027-01-15', false, false, ''], [12, '二階の理科準備室と廊下の窓', '出席番号つきの長い名前', '2027-01-15', false, true, '三学期の掃除と給食の当番表']]) {
      await put({ people: A.map((x) => who + x).join('\n'), duties: A.slice(0, d).map((x) => duty + x).join('\n'), start: '2027-01-04', end, 'print-counts': counts, 'print-credit': credit, title });
      await same([d, duty, who, end].join(' '));
    }
    await go('kondate/index.html');
    for (const weeks of ['1', '3', '5']) { await put({ weeks }); await same('献立 ' + weeks + ' 週'); }
    assert.ok(seen.size > 1);
  } finally { await b.close(); }
});
