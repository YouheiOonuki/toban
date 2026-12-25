// ===========================
// グループ分け — 画面の制御（group/index.html と en/index.html で共用）
// 決め方は calc.js（純粋関数）、文は text.js の TEXT[lang]（<html lang> で選ぶ）
// ===========================
(function () {
  'use strict';
  var C = window.Calc;
  var LANG = document.documentElement.lang === 'en' ? 'en' : 'ja';
  var T = window.TEXT[LANG];

  // --- ブラウザへの保存（README「ツールを追加するとき」12）。キーは "toban_" で始める ---
  var KEY_PREFIX = 'toban_';
  var store = {
    get: function (name, fallback) {
      try { var v = localStorage.getItem(KEY_PREFIX + name); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (name, value) {
      try { localStorage.setItem(KEY_PREFIX + name, JSON.stringify(value)); } catch (e) { /* 保存できなくても続ける */ }
    },
  };
  function $(id) { return document.getElementById(id); }
  function newSeed() {
    try { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; } catch (e) { return Math.floor(Math.random() * 4294967296); }
  }
  var esc = C.esc;
  function nowLabel() {
    var d = new Date();
    return LANG === 'en'
      ? d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) + ' ' + d.toTimeString().slice(0, 5)
      : d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.toTimeString().slice(0, 5);
  }

  var el = {
    names: $('names'), by: $('by'), n: $('n'), gender: $('gender'), star: $('star'),
    apart: $('apart'), together: $('together'), avoidPrev: $('avoid-prev'), title: $('title'), credit: $('print-credit'),
    made: $('made'), print: $('print'), summary: $('summary'), notes: $('notes'), sample: $('sample'), paper: $('paper'), paperTitle: $('paper-title'), paperCredit: $('paper-credit'), more: $('more'),
    groups: $('groups'), seedLabel: $('seed-label'), printArea: $('print-area'),
    peopleInfo: $('people-info'), prevInfo: $('prev-info'), history: $('history'), nextStep: $('next-step'),
  };

  var state = C.normalizeGroup(store.get('group', {}));
  var shared = null;        // 共有リンクで受け取った班。保存しても（state.received）、名簿・条件・数を変えるか「分け直す」まで、この班を出す
  var sharedMode = false;   // 受け取った画面は「保存する」まで端末のデータを書きかえない
  var last = null;   // いま出している班
  var example = false;      // 名簿が空で、班の例を出しているか
  var namesEdited = false;  // 名簿の欄を直した（直したときだけ、名簿の印から条件を入れる。保存してあった班は開いただけでは変えない）

  function readForm() {
    // 名簿の欄に人数の数だけ（例: 30）なら番号で分ける（「名簿の種類」の選択はやめた。ROADMAP 7.73 判断 2）
    var k = C.rosterNumber(el.names.value);
    return Object.assign({}, state, {
      people: k ? '' : el.names.value, numbers: k > 0, count: k ? String(k) : state.count, by: el.by.value, n: el.n.value,
      gender: el.gender.checked, star: el.star.checked, apart: el.apart.value, together: el.together.value,
      avoidPrev: el.avoidPrev.checked, title: el.title.value, credit: el.credit.checked,
    });
  }
  function apply(d) {
    d = C.normalizeGroup(d);
    el.names.value = d.numbers ? String(d.count) : d.people;
    el.by.value = d.by; el.n.value = d.n; el.gender.checked = d.gender; el.star.checked = d.star;
    el.apart.value = d.apart; el.together.value = d.together; el.avoidPrev.checked = d.avoidPrev;
    el.title.value = d.title; el.credit.checked = d.credit;
    state = d;
    setReceived(d.received);
  }
  function setReceived(v) {
    if (v) state.received = v; else delete state.received;
    shared = v ? C.decodeGroupShare('#s=' + v) : null;
  }

  var bar = window.YorozuScreen.fixedBar({ bar: 'fixbar', watch: 'print', jump: 'result-card', text: 'fixbar-text', onClick: function () { doPrint(); } });

  function peopleNow() {
    if (state.numbers) return { people: C.numberPeople(state.count), notes: [] };
    return C.parsePeople(state.people);
  }

  var compute = window.Make.hold(draw);
  function draw() {
    state = C.normalizeGroup(readForm());
    example = !sharedMode && C.isGroupEmpty(state);
    var notes = [], bad = [];
    var pp = shared ? { people: shared.people || C.numberPeople(shared.count), notes: [] } : example ? C.parsePeople(T.example) : peopleNow();
    if (!shared && (example || namesEdited)) {
      state = C.autoConds(state, pp.people);
      el.gender.checked = state.gender; el.star.checked = state.star;
    }
    namesEdited = false;
    // 例は読み上げの知らせ（aria-live）にしない。記録・当番表へのリンク（人数が URL に入る）も例では使わない
    $('result-main').setAttribute('aria-live', example ? 'off' : 'polite');
    $('decide').disabled = example;
    el.printArea.classList.toggle('is-example', example);
    el.paper.classList.toggle('is-example', example);
    var people = pp.people, names = people.map(function (p) { return p.name; });
    pp.notes.forEach(function (n) { notes.push(T[n.code](n)); });
    var gc = { M: 0, F: 0, none: 0, star: 0 };
    people.forEach(function (p) { if (p.g === 'M') gc.M++; else if (p.g === 'F') gc.F++; else gc.none++; if (p.star) gc.star++; });
    el.peopleInfo.textContent = people.length && !example ? T.people(people.length, gc) : '';
    var ap = C.parseSets(state.apart, names), tg = C.parseSets(state.together, names);
    var unknown = ap.unknown.concat(tg.unknown.filter(function (n) { return ap.unknown.indexOf(n) < 0; }));
    if (unknown.length && !shared) notes.push(T.unknownNames(unknown));
    var prevH = state.history[0] || null;
    el.prevInfo.textContent = T.prevInfo(prevH);
    var input = { people: people, by: state.by, n: state.n, gender: state.gender, star: state.star, apart: ap.sets, together: tg.sets,
      prev: state.avoidPrev && prevH ? [prevH.groups] : null };
    var res;
    if (shared) {
      res = { groups: shared.groups, sizes: shared.groups.map(function (g) { return g.length; }), pre: [], violations: [], repeats: 0 };
    } else {
      res = C.makeGroups(input, state.seed);
    }
    window.YorozuScreen.detailsSummary({
      'opt-cond': T.condState({ gender: state.gender, star: state.star, apart: ap.sets.length, together: tg.sets.length, avoidPrev: state.avoidPrev }),
      'opt-print': T.printState(printTitle()),
    });
    if (!people.length || !res.groups.length) {
      last = null;
      window.Make.made(el.made, [T.noPeople], true);
      el.summary.textContent = '';
      el.print.disabled = true;
      el.notes.innerHTML = notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
      el.groups.innerHTML = ''; el.printArea.innerHTML = '';
      el.sample.classList.add('is-empty');
      bar.set('');
      save();
      return;
    }
    if (res.groups.length < 2 && people.length > 1) bad.push(T.oneGroup);
    res.pre.forEach(function (n) { bad.push(T[n.code](n)); });
    var badGroups = {};
    res.violations.forEach(function (v) { bad.push(T[v.code](v)); if (v.group) badGroups[v.group - 1] = 1; });
    if (res.violations.length && !res.pre.length) bad.push(T.notKept);
    var sizes = res.groups.map(function (g) { return g.length; });
    var made = T.made(sizes);
    window.Make.made(el.made, made, false, example ? '<span class="ex-tag">' + esc(T.exampleTag) + '</span>' : '');
    el.summary.textContent = T.by({ one: res.groups.length < 2 && people.length > 1, bad: bad.length, kept: !shared && (input.apart.length || input.together.length || input.gender || input.star),
      prev: input.prev && !shared, repeats: res.repeats, people: people.length, shared: !!shared });
    el.print.disabled = false;
    el.sample.classList.remove('is-empty');
    if (input.prev && !shared) notes.push(T.repeats(res.repeats));
    el.notes.innerHTML = badHtml(bad) + notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
    var byName = {};
    people.forEach(function (p) { byName[p.name] = p; });
    last = { groups: res.groups, people: people, byName: byName };
    el.groups.innerHTML = res.groups.map(function (g, i) {
      return '<section class="group' + (badGroups[i] ? ' bad' : '') + (res.groups.length > SHOW + 2 && i >= SHOW ? ' is-more' : '') + '"><h3>' + esc(T.groupName(i)) + ' <small>' + esc(T.groupCount(g, byName)) + '</small></h3><ol>' +
        g.map(function (n) {
          var p = byName[n] || {};
          var tag = (p.g === 'M' ? (LANG === 'en' ? 'M' : '男') : p.g === 'F' ? (LANG === 'en' ? 'F' : '女') : '') + (p.star ? '★' : '');
          return '<li>' + esc(n) + (tag ? '<span class="g">' + tag + '</span>' : '') + '</li>';
        }).join('') + '</ol></section>';
    }).join('');
    cutPaper();
    el.seedLabel.textContent = T.seed(C.seedLabel(shared ? shared.seed : state.seed));
    if (el.nextStep) {
      el.nextStep.hidden = example;
      var a = el.nextStep.querySelector('a');
      if (a) a.href = a.getAttribute('data-base') + '#han=' + res.groups.length;
    }
    buildPrint();
    bar.set(example ? '' : made.join(''));
    save();
    if (!example) window.yzUsed?.();
  }
  /** 保存・書き出しに使う設定。例の名簿から入れた条件は入れない */
  function ownState() { return example ? C.autoConds(state, []) : state; }
  function save() { if (!sharedMode) store.set('group', ownState()); }

  // 守れない条件の理由は、最初の 1 行を出し、ほかは畳む（描き直しても、開いていれば開いたまま）
  function badHtml(bad) {
    var li = function (n) { return '<li class="bad">' + esc(n) + '</li>'; }, was = el.notes.querySelector('details');
    return bad.slice(0, 1).map(li).join('') + (bad.length > 1 ? '<li class="others"><details' + (was && was.open ? ' open' : '') + '><summary>' + T.others(bad.length - 1) + '</summary><ul class="notes">' + bad.slice(1).map(li).join('') + '</ul></details></li>' : '');
  }

  // 見本は、狭い幅では初めの 6 班まで（下の設定まで遠くならないように）。ボタンで全部出す
  var SHOW = 6, whole = false;
  function cutPaper() {
    var n = last.groups.length, cut = n > SHOW + 2;
    el.paper.classList.toggle('is-cut', cut && !whole);
    el.groups.classList.toggle('cols3', n > 6);
    el.more.hidden = !cut;
    el.more.textContent = whole ? T.less : T.more(n - SHOW);
    el.more.setAttribute('aria-expanded', String(whole));
  }
  el.more.addEventListener('click', function () { whole = !whole; cutPaper(); });

  function printTitle() { return state.title || T.printTitle; }

  function buildPrint() {
    if (!last) { el.printArea.innerHTML = ''; return; }
    var title = printTitle();
    el.paperTitle.textContent = title;
    el.paperCredit.textContent = T.credit;
    el.paperCredit.hidden = !el.credit.checked;
    var maxLen = Math.max.apply(null, last.groups.map(function (g) { return g.length; }));
    var many = last.groups.length > 8 || maxLen > 8;
    var cls = 'p-groups' + (last.groups.length > 6 ? ' cols3' : '') + (many ? ' small' : '');
    var h = '<div class="sheet"><h1 class="p-title">' + esc(title) + '</h1><div class="' + cls + '">' +
      last.groups.map(function (g, i) {
        return '<section class="p-group"><h2>' + esc(T.groupName(i)) + '</h2><ol>' + g.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ol></section>';
      }).join('') + '</div>';
    if (el.credit.checked) h += '<p class="p-credit">' + esc(T.credit) + '</p>';
    el.printArea.innerHTML = h + '</div>';
  }
  function doPrint() { buildPrint(); window.print(); }

  function renderHistory() {
    el.history.innerHTML = state.history.length
      ? state.history.map(function (h) { return '<li>' + esc(T.historyItem(h)) + ': ' + h.groups.map(function (g, i) { return esc(T.groupName(i)) + ' ' + g.map(esc).join('・'); }).join(' / ') + '</li>'; }).join('')
      : '<li>' + esc(T.historyNone) + '</li>';
  }

  var timer = 0;
  function onInput(e) {
    if (!e.target.closest('#opt-print')) setReceived('');   // 印刷の設定だけなら、受け取った班のまま
    clearTimeout(timer);
    timer = setTimeout(compute, 250);
  }
  el.names.addEventListener('input', function () { namesEdited = true; });
  // 本人が外した条件は、名簿を直しても入れ直さない
  el.gender.addEventListener('change', function () { state.genderAuto = this.checked ? '' : 'off'; });
  el.star.addEventListener('change', function () { state.starAuto = this.checked ? '' : 'off'; });
  document.querySelectorAll('.watch').forEach(function (box) {
    box.addEventListener('input', onInput);
    box.addEventListener('change', onInput);
  });
  $('print').addEventListener('click', doPrint);
  $('reroll').addEventListener('click', function () { setReceived(''); state.seed = newSeed(); compute(); });
  $('decide').addEventListener('click', function () {
    if (!last || example) return;
    state.history = C.addHistory(state.history, { at: nowLabel(), groups: last.groups });
    save();
    renderHistory();
    $('decide-msg').textContent = T.decided;
    compute();
  });

  // --- 共有リンク（# 以降。既定は名前を入れない） ---
  $('share').addEventListener('click', function () {
    var msg = $('share-msg'), box = $('share-url');
    if (!last || example) { msg.textContent = T.noPeople; return; }
    var withNames = $('share-names').checked;
    if (withNames && !window.confirm(T.shareConfirmNames)) return;
    var hash = C.encodeGroupShare({ people: last.people, seed: shared ? shared.seed : state.seed, groups: last.groups, title: state.title }, withNames);
    var url = location.href.split('#')[0] + '#s=' + hash;
    box.value = url; box.hidden = false;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { msg.textContent = T.shareDone; }, function () { msg.textContent = T.shareCopyFail; });
    else msg.textContent = T.shareCopyFail;
  });

  // --- ファイルへの書き出し・読み込み（README「ツールを追加するとき」20。決定 D31）。当番表のデータも一緒に ---
  var TOOL = 'toban';
  $('backup-export').addEventListener('click', function () {
    var data = { duty: C.normalizeDuty(store.get('duty', {})), group: ownState() };
    var blob = new Blob([JSON.stringify(C.buildBackup(TOOL, data), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = C.backupFileName(TOOL);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $('backup-msg').textContent = T.exported;
  });
  $('backup-import').addEventListener('click', function () { $('backup-file').click(); });
  $('backup-file').addEventListener('change', function () {
    var file = this.files && this.files[0], msg = $('backup-msg');
    this.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { msg.textContent = T.tooBig; return; }
    file.text().then(function (text) {
      var r = C.parseBackup(text, TOOL, ['group']);
      if (!r.ok) { msg.textContent = LANG === 'en' ? T.readFail + ' ' + T.tooBig.split('. ')[1] : r.error; return; }
      if (!window.confirm(T.importConfirm)) return;
      sharedMode = false; $('shared-banner').hidden = true;
      apply(r.data.group);
      if (r.data.duty) store.set('duty', C.normalizeDuty(r.data.duty));
      renderHistory();
      compute();
      msg.textContent = T.imported;
    }, function () { msg.textContent = T.readFail; });
  });

  // --- 読み込み時 ---
  apply(store.get('group', {}));
  if (!state.seed) state.seed = newSeed();
  var fromShare = /^#s=/.test(location.hash) ? C.decodeGroupShare(location.hash) : null;
  if (fromShare) {
    sharedMode = true;
    var list = fromShare.people || C.numberPeople(fromShare.count);
    apply(Object.assign({}, state, {
      people: fromShare.people ? list.map(function (p) { return p.name + (p.g === 'M' ? ',男' : p.g === 'F' ? ',女' : '') + (p.star ? '★' : ''); }).join('\n') : '',
      numbers: !fromShare.people, count: fromShare.count, by: 'count', n: fromShare.groups.length, seed: fromShare.seed, title: fromShare.title,
      apart: '', together: '', avoidPrev: false, gender: false, star: false,
      received: location.hash.slice(3),
    }));
    $('shared-banner').hidden = false;
    $('shared-msg').textContent = T.shared(C.seedLabel(fromShare.seed), !!fromShare.people);
    $('shared-save').addEventListener('click', function () {
      sharedMode = false; save();
      $('shared-banner').hidden = true;
      history.replaceState(null, '', location.pathname);
      $('shared-msg').textContent = T.savedShared;
    });
  }
  renderHistory();
  compute();
  document.documentElement.classList.remove('js-loading');
  window.addEventListener('beforeprint', buildPrint);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', function () { navigator.serviceWorker.register(document.querySelector('link[rel="manifest"]').getAttribute('href').replace('manifest.webmanifest', 'sw.js')).catch(function () {}); });
  }
})();
