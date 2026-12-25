// グループ分け: 開いた時点で例の班が見える・名簿の「,男」「,女」★ で条件が入る（yorozu-plans Q-2244）。
// group.js を小さな偽の画面で動かし、例が保存・書き出し・共有・記録に入らないことも見る
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../calc.js');
const TEXT = require('../text.js');
const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** group.js を動かす。saved: 端末の保存（toban_group）、hash: 開いた URL の # 以降 */
function open({ lang = 'ja', saved = null, hash = '' } = {}) {
  const els = {}, blobs = [], copied = [], bars = [], timers = [];
  let used = 0;
  const store = saved ? { toban_group: JSON.stringify(saved) } : {};
  const el = () => {
    const cls = new Set(), on = {}, attrs = {};
    let html = '';
    return {
      value: '', hidden: false, checked: false, disabled: false, on, attrs, link: null,
      get innerHTML() { return html; }, set innerHTML(v) { html = v; },
      get textContent() { return html.replace(/<[^>]*>/g, ''); }, set textContent(v) { html = C.esc(v); },
      classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, f) => { if (f) cls.add(c); else cls.delete(c); }, contains: (c) => cls.has(c) },
      addEventListener: (t, f) => { (on[t] ||= []).push(f); },
      setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k] ?? null,
      querySelector() { return (this.link ||= Object.assign(el(), { attrs: {}, getAttribute: () => '../' })); },
      closest: () => null, appendChild() {}, click() {}, remove() {}, focus() {},
    };
  };
  const $ = (id) => (els[id] ||= el());
  const watch = el();
  $('n').value = '6'; $('by').value = 'count'; $('print-credit').checked = true;
  const window = {
    Calc: C, TEXT, confirm: () => true, print() {}, addEventListener() {}, yzUsed: () => { used++; },
    Make: { made: (e, parts, none, before) => { e.innerHTML = (before || '') + parts.join(''); }, hold: (f) => f },
    YorozuScreen: { fixedBar: () => ({ set: (t) => bars.push(t) }), detailsSummary: (s) => { window.opt = s; } },
  };
  vm.runInNewContext(read('group.js'), {
    window, console, location: { hash, href: 'http://x/toban/group/' + hash, pathname: '/toban/group/', protocol: 'http:', hostname: 'x' }, history: { replaceState() {} },
    document: { documentElement: { lang, classList: { remove() {} } }, getElementById: $, createElement: el, body: el(), querySelectorAll: () => [watch] },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    navigator: { clipboard: { writeText: (t) => { copied.push(t); return Promise.resolve(); } } },
    setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout: (i) => { timers[i - 1] = null; },
    URL: { createObjectURL: () => '', revokeObjectURL() {} }, Blob: function (p) { blobs.push(p.join('')); },
  });
  const fire = (id, type) => {
    for (const f of $(id).on[type] || []) f.call($(id), { target: $(id) });
    if (type !== 'click') for (const f of watch.on[type] || []) f({ target: $(id) });
    timers.splice(0).forEach((f) => f && f());
  };
  return {
    $, fire, blobs, copied, bars, used: () => used, saved: () => JSON.parse(store.toban_group || 'null'), raw: () => JSON.stringify(store), cond: () => window.opt['opt-cond'],
    names(t) { $('names').value = t; fire('names', 'input'); },
    check(id, v) { $(id).checked = v; fire(id, 'input'); fire(id, 'change'); },
    groups: () => [...$('groups').innerHTML.matchAll(/<h3>.*?<small>(.*?)<\/small>/g)].map((m) => m[1]),
  };
}
const EX = C.parsePeople(TEXT.ja.example).people;
const noExample = (s) => { for (const p of EX) assert.ok(!s.includes(p.name), p.name); };
// 行の例: 男 12・女 12・★ 4 人
const CLASS = Array.from({ length: 24 }, (_, i) => '生徒' + (i + 1) + (i < 12 ? ',男' : ',女') + (i % 7 === 0 ? '★' : '')).join('\n');

test('行の例: 男 12・女 12・★ 4 人を貼って 4 班 → 条件を開かずに、4 班とも 男 3・女 3・★1（どのくじ番号でも）', () => {
  const people = C.parsePeople(CLASS).people;
  assert.deepEqual([people.filter((p) => p.g === 'M').length, people.filter((p) => p.g === 'F').length, people.filter((p) => p.star).length], [12, 12, 4]);
  const p = open();
  p.$('n').value = '4';
  p.names(CLASS);
  for (let i = 0; i < 30; i++) {
    assert.deepEqual(p.groups(), Array(4).fill('6人（男3・女3）★1'));
    p.fire('reroll', 'click');
  }
  assert.equal(p.$('made').textContent, '4班・1班 6人');
  assert.equal(p.$('summary').textContent, '条件はすべて守れています');
  assert.equal(p.cond(), '男女・★');
  assert.deepEqual([p.$('gender').checked, p.$('star').checked], [true, true]);
  assert.ok(p.used() > 0);
});

test('開いた時点: 例の印と 6 班（どれも 男 2・女 2・★1）。名簿の欄は空、読み上げ・使った数の合図・固定バー・当番表へのリンクは無し', () => {
  const p = open();
  assert.deepEqual(p.groups(), Array(6).fill('4人（男2・女2）★1'));
  assert.match(p.$('made').innerHTML, /^<span class="ex-tag">例<\/span>6班・1班 4人$/);
  assert.equal(p.$('names').value, '');
  assert.equal(p.$('people-info').textContent, '');
  assert.equal(p.$('result-main').attrs['aria-live'], 'off');
  assert.equal(p.$('next-step').hidden, true);
  assert.equal(p.$('print').disabled, false);
  assert.equal(p.$('paper').classList.contains('is-example'), true);
  assert.deepEqual(p.bars, ['']);
  p.fire('reroll', 'click');
  assert.equal(p.used(), 0);
  // 欄の placeholder は例の頭と同じ名前
  const ph = /id="names"[^>]*placeholder="例：&#10;([^"]*)&#10;…"/.exec(read('group/index.html'))[1].split('&#10;');
  assert.deepEqual(ph, TEXT.ja.example.split('\n').slice(0, ph.length));
});

test('例は保存・書き出し・共有リンク・記録に入らない。例から入れた条件も保存しない', () => {
  const p = open();
  const clean = () => { noExample(p.raw()); const s = p.saved(); assert.deepEqual([s.people, s.gender, s.star, s.genderAuto, s.starAuto, s.history.length], ['', false, false, '', '', 0]); };
  clean();
  assert.equal(p.$('decide').disabled, true);
  p.fire('decide', 'click'); clean();
  p.$('share-names').checked = true;
  p.fire('share', 'click');
  assert.deepEqual(p.copied, []);
  assert.equal(p.$('share-url').value, '');
  p.fire('backup-export', 'click');
  assert.equal(p.blobs.length, 1);
  noExample(p.blobs[0]);
  assert.deepEqual([JSON.parse(p.blobs[0]).data.group.gender, JSON.parse(p.blobs[0]).data.group.people], [false, '']);
  // 印刷は例の印つき。自分の名簿を入れたら印も例の名前も無い
  p.fire('print', 'click');
  assert.equal(p.$('print-area').classList.contains('is-example'), true);
  p.names('赤井\n白井\n黒井\n緑川\n青山\n紫野\n茶谷');
  assert.equal(p.$('print-area').classList.contains('is-example'), false);
  for (const id of ['groups', 'print-area', 'made']) { noExample(p.$(id).innerHTML); assert.doesNotMatch(p.$(id).innerHTML, /ex-tag/); }
  assert.equal(p.$('result-main').attrs['aria-live'], 'polite');
  assert.equal(p.$('decide').disabled, false);
  assert.equal(p.$('next-step').hidden, false);
  assert.equal(p.cond(), 'なし');   // 印の無い名簿には、例の条件を残さない
  p.names('');
  assert.match(p.$('made').innerHTML, /ex-tag/);   // 欄を空にしたら例に戻る
  clean();
});

test('本人が外した条件は、名簿を直しても・開き直しても入れ直さない。もう一方は入る', () => {
  const p = open();
  p.names(CLASS);
  p.check('gender', false);
  assert.equal(p.cond(), '★');
  p.names(CLASS + '\n生徒25,男');
  assert.deepEqual([p.$('gender').checked, p.$('star').checked], [false, true]);
  const q = open({ saved: p.saved() });
  q.names(CLASS);
  assert.equal(q.cond(), '★');
  q.check('gender', true);
  assert.equal(q.cond(), '男女・★');
  q.names('青木\n井上');   // 本人が入れた条件は、印が無くなっても外さない。自動の★は外れる
  assert.equal(q.cond(), '男女');
});

test('保存した名簿・別の班だけの入力・記録の在る人・共有リンクには例を出さない。保存した班は開いただけでは変わらない', () => {
  const none = (p) => { assert.doesNotMatch(p.$('made').innerHTML, /ex-tag/); noExample(p.$('groups').innerHTML); };
  const old = { people: CLASS, n: 4, by: 'count', seed: 5 };   // 前の版の保存（Auto の項目が無い）
  const p = open({ saved: old });
  none(p);
  assert.equal(p.cond(), 'なし');
  const people = C.parsePeople(CLASS).people;
  const was = C.makeGroups({ people, by: 'count', n: 4, gender: false, star: false, apart: [], together: [], prev: null }, 5).groups;
  assert.deepEqual([...p.$('groups').innerHTML.matchAll(/<li>([^<]*)/g)].map((m) => m[1]), was.flat());
  none(open({ saved: { people: '30', numbers: true, count: 30 } }));
  for (const s of [{ apart: '赤井、白井' }, { together: '赤井、白井' }, { history: [{ at: 'x', groups: [['赤井']] }] }]) {
    const q = open({ saved: s });
    none(q);
    assert.equal(q.$('groups').innerHTML, '');
  }
  for (const withNames of [true, false]) {
    const hash = '#s=' + C.encodeGroupShare({ people: C.parsePeople('赤井,男\n白井,女').people, seed: 3, groups: [['赤井'], ['白井']], title: '' }, withNames);
    const q = open({ hash });
    none(q);
    assert.equal(q.groups().length, 2);
    assert.equal(q.saved(), null);
    q.names('');
    none(q);
  }
});

test('面の 2 行目: 守れなかった・条件なし・1 班だけ・前回と比べた時・名簿が無い時', () => {
  const p = open();
  const by = () => p.$('summary').textContent;
  p.$('n').value = '2';
  p.names('赤井\n白井\n黒井\n緑川');
  assert.equal(by(), '4人・条件なし');
  p.$('apart').value = '赤井、白井、黒井';
  p.fire('apart', 'input');
  assert.equal(by(), '守れなかった条件があります');
  assert.match(p.$('notes').innerHTML, /「別の班」の 3 人/);
  p.$('apart').value = '赤井、白井';
  p.fire('apart', 'input');
  assert.equal(by(), '条件はすべて守れています');
  p.$('n').value = '1';
  p.$('apart').value = '';
  p.fire('n', 'input');
  assert.equal(by(), '班が 1つだけです');
  p.$('n').value = '2';
  p.fire('n', 'input');
  p.fire('decide', 'click');
  p.check('avoid-prev', true);
  assert.match(by(), /^前回と同じ班の/);
  p.names('');
  assert.deepEqual([p.$('made').textContent, by(), p.$('print').disabled], [TEXT.ja.noPeople, '', true]);   // 記録が在るので例は出ない
  assert.equal(TEXT.ja.made([4, 5]).join(''), '2班・1班 4〜5人');
});

test('英語の画面も同じ: 例の印と 6 班（どれも 2 M・2 F・★1）、名簿の印で条件が入る、placeholder は例の頭', () => {
  const p = open({ lang: 'en' });
  assert.equal(p.$('made').textContent, 'Example6 groups of 4');
  assert.equal(p.$('summary').textContent, 'All conditions are met');
  assert.deepEqual(p.groups(), Array(6).fill('4 (2 M, 2 F) ★1'));
  assert.equal(p.saved().people, '');
  const ph = /id="names"[^>]*placeholder="Example:&#10;([^"]*)&#10;…"/.exec(read('en/index.html'))[1].split('&#10;');
  assert.deepEqual(ph, TEXT.en.example.split('\n').slice(0, ph.length));
  p.names('Alex, M\nBlake, F ★\nCasey');
  assert.equal(p.cond(), 'gender, ★');
  assert.doesNotMatch(p.$('made').innerHTML, /ex-tag/);
});
