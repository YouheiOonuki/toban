// ===========================
// 当番表 — 画面の制御（index.html）
// 決め方は calc.js（純粋関数）、祝日は constants.js、文は text.js の TEXT.duty
// ===========================
(function () {
  'use strict';
  var C = window.Calc, K = window.Constants, T = window.TEXT.duty;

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
  function localYmd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var WD = '日月火水木金土';
  var DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
  var el = {
    people: $('people'), duties: $('duties'), start: $('start'), end: $('end'), unavail: $('unavail'),
    skipHol: $('skip-hol'), title: $('title'), printCounts: $('print-counts'), printCredit: $('print-credit'),
    made: $('made'), print: $('print'), paper: $('paper'), more: $('more'), summary: $('summary'), notes: $('notes'), countsBox: $('d-counts'), counts: $('counts'), seedLabel: $('seed-label'),
    printArea: $('print-area'), reroll: $('reroll'), rerollRow: $('reroll-row'), holInfo: $('hol-info'), days: $('days'),
  };
  DAY_ORDER.forEach(function (d) {
    var l = document.createElement('label');
    l.className = 'check day';
    l.innerHTML = '<input type="checkbox" value="' + d + '"> ' + WD[d];
    el.days.appendChild(l);
  });
  function radio(name) { var r = document.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
  function setRadio(name, v) { var r = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (r) r.checked = true; }

  var state = C.normalizeDuty(store.get('duty', {}));
  var shared = null;        // 共有リンクで受け取った表（何か変えるまで、この表を出す）
  var sharedMode = false;   // 受け取った画面は「保存する」まで端末のデータを書きかえない

  function readForm() {
    return {
      people: el.people.value, duties: el.duties.value, unavail: el.unavail.value, seed: state.seed,
      credit: el.printCredit.checked, counts: el.printCounts.checked,
      settings: {
        start: el.start.value, end: el.end.value, unit: radio('unit'), order: radio('order'), skipHolidays: el.skipHol.checked, title: el.title.value,
        days: Array.prototype.map.call(el.days.querySelectorAll('input:checked'), function (i) { return Number(i.value); }),
      },
    };
  }
  function apply(d) {
    d = C.normalizeDuty(d);
    el.people.value = d.people; el.duties.value = d.duties; el.unavail.value = d.unavail;
    el.start.value = d.settings.start; el.end.value = d.settings.end; el.title.value = d.settings.title;
    setRadio('unit', d.settings.unit); setRadio('order', d.settings.order);
    el.skipHol.checked = d.settings.skipHolidays;
    el.days.querySelectorAll('input').forEach(function (i) { i.checked = d.settings.days.indexOf(Number(i.value)) >= 0; });
    el.printCredit.checked = d.credit; el.printCounts.checked = d.counts;
    state = d;
  }

  // 上端の固定バー（面が画面の外にあるときだけ、出来上がる物の 1 行と印刷ボタンを出す）
  var bar = window.YorozuScreen.fixedBar({ bar: 'fixbar', watch: 'print', jump: 'result-card', text: 'fixbar-text', onClick: function () { doPrint(); } });

  function dateLabel(ymd) {
    var d = C.parseYmd(ymd);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + WD[d.getUTCDay()] + '）';
  }
  function rowLabel(row, unit) {
    if (unit !== 'week') return dateLabel(row.from);
    return row.from === row.to ? dateLabel(row.from) : dateLabel(row.from) + '〜' + dateLabel(row.to);
  }

  var last = null;   // いま出している表（印刷・共有に使う）

  // 折りたたみの設定は、狭い幅では見本の下に在る。見本の行の数が替わっても、触っている欄が動かないようにする
  // （Safari は自分で直さず、押した丸や四角に focus も移さないので、最後に触った物で測る）
  var touched = null;
  ['input', 'change', 'click'].forEach(function (t) { document.addEventListener(t, function (e) { touched = e.target; }, true); });
  function compute() {
    var a = touched && touched.isConnected && touched.closest('.v3-make') ? touched : null, y = a && a.getBoundingClientRect().top;
    draw();
    if (a && a.getClientRects().length) window.scrollBy(0, a.getBoundingClientRect().top - y);
  }
  function draw() {
    var f = readForm();
    state = C.normalizeDuty(f);
    var s = state.settings;
    var notes = [];
    var pp = C.parsePeople(state.people);
    var names = pp.people.map(function (p) { return p.name; });
    pp.notes.forEach(function (n) { if (window.TEXT.ja[n.code]) notes.push(window.TEXT.ja[n.code](n)); });
    var dd = C.parseDuties(state.duties);
    dd.notes.forEach(function (n) { notes.push(T[n.code](n)); });
    var rr = C.dutyRows({ start: s.start, end: s.end, unit: s.unit, days: s.days, skipHolidays: s.skipHolidays, holidays: K.HOLIDAYS });
    var un = C.parseUnavail(state.unavail, names);
    if (un.unknown.length) notes.push(T.unknownNames(un.unknown));
    if (un.bad.length) notes.push(T.badTokens(un.bad));
    var endY = C.parseYmd(s.end);
    if (s.skipHolidays && endY && endY.getUTCFullYear() > K.HOLIDAY_YEARS.to) notes.push(T.stale(K.HOLIDAY_YEARS.to));

    var table, P = names.length, duties = dd.duties, empty = 0, fromShare = false;
    if (shared) {
      // 受け取った表をそのまま出す（名前が無ければ番号）
      names = shared.people || C.numberPeople(shared.count).map(function (p) { return p.name; });
      duties = shared.duties;
      P = names.length;
      table = shared.table;
      rr = C.dutyRows({ start: shared.settings.start, end: shared.settings.end, unit: shared.settings.unit, days: shared.settings.days, skipHolidays: shared.settings.skipHolidays, holidays: K.HOLIDAYS });
      fromShare = true;
    }
    var headMsg = '';
    if (!fromShare) {
      if (!P) headMsg = T.noPeople;
      else if (!duties.length) headMsg = T.noDuties;
      rr.notes.forEach(function (n) { var t = typeof T[n.code] === 'function' ? T[n.code](n) : T[n.code]; if (!headMsg && !rr.rows.length) headMsg = t; else notes.push(t); });
    }
    if (headMsg || !rr.rows.length) {
      last = null;
      showMade([headMsg || T.noRows], true);
      el.summary.textContent = '';
      renderNotes(notes);
      el.counts.innerHTML = ''; el.seedLabel.textContent = '';
      el.paper.hidden = el.countsBox.hidden = el.rerollRow.hidden = true;
      buildPrint();
      bar.set('');
      summaries();
      save();
      return;
    }
    if (!fromShare) {
      var res = C.makeRoster({ people: names, duties: duties, rows: rr.rows, order: s.order, unavail: un.map }, state.seed);
      res.notes.forEach(function (n) { notes.push(T[n.code](n)); });
      table = res.table;
      empty = res.empty.length;
    } else {
      table.forEach(function (cells) { cells.forEach(function (c, di) { if (c.length < duties[di].k) empty += duties[di].k - c.length; }); });
    }
    var rows = rr.rows.slice(0, table.length);
    var counts = C.countTable(table, P, duties.length);
    var totals = counts.map(function (c) { return c.total; });
    var lo = Math.min.apply(null, totals), hi = Math.max.apply(null, totals);
    el.summary.textContent = T.by(lo, hi, names, empty);
    if (empty) notes.push(T.empty(empty));
    if (rr.skipped.length && s.skipHolidays) notes.push(T.skipped(rr.skipped.map(function (x) { return { label: dateLabel(x.date), name: x.name }; })));
    renderNotes(notes);
    var unit = fromShare ? shared.settings.unit : s.unit;
    last = { names: names, duties: duties, rows: rows, table: table, counts: counts, unit: unit, title: fromShare ? shared.settings.title : s.title };
    el.counts.innerHTML = countsHtml(last);
    el.paper.hidden = false;
    el.countsBox.hidden = el.printCounts.checked;   // 紙に入れない時だけ、紙の外に出す
    el.seedLabel.textContent = s.order === 'lottery' && !fromShare ? window.TEXT.ja.seed(C.seedLabel(state.seed)) : '';
    el.rerollRow.hidden = fromShare || s.order !== 'lottery';
    buildPrint();
    var made = T.made(pages(), names, rows.length, unit);
    showMade(made, false);
    bar.set(made.join('') + (empty ? '　空き ' + empty : ''));
    summaries();
    save();
    window.yzUsed?.();
  }

  function showMade(parts, none) {
    var h = parts.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
    if (el.made.innerHTML !== h) el.made.innerHTML = h;
    el.made.setAttribute('data-len', none ? 't' : '');
    el.print.disabled = none;
  }
  function renderNotes(notes) {
    el.notes.innerHTML = notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
  }
  function summaries() {
    var s = state.settings;
    var n = Object.keys(C.parseUnavail(state.unavail, C.parsePeople(state.people).people.map(function (p) { return p.name; })).map).length;
    window.YorozuScreen.detailsSummary({ 'opt-end': T.endState(s.end, !!s.start && s.end === C.monthEnd(s.start)), 'opt-unit': T.unitState(s), 'opt-unavail': T.unavailState(n), 'opt-print': T.printState(s.title) });
  }
  function save() { if (!sharedMode) store.set('duty', state); }

  // 週の行の名（12/23（水）〜12/25（金））は、狭い見本では「〜」の後で折る（紙の HTML には足さない。字の間が変わるので）
  function rowHead(row, unit) { return rowLabel(row, unit).split(/(?<=〜)/).map(function (t) { return '<span class="v3-nb">' + esc(t) + '</span>'; }).join('<wbr>'); }
  function tableHtml(L, forPrint) {
    var h = '<thead><tr><th scope="col">' + (L.unit === 'week' ? T.week : T.date) + '</th>' +
      L.duties.map(function (d) { return '<th scope="col">' + esc(d.name) + '</th>'; }).join('') + '</tr></thead><tbody>';
    L.rows.forEach(function (row, ri) {
      h += '<tr><th scope="row">' + (forPrint ? esc(rowLabel(row, L.unit)) : rowHead(row, L.unit)) + '</th>' + L.table[ri].map(function (c, di) {
        var names = c.map(function (p) { return L.names[p]; });
        while (names.length < L.duties[di].k) names.push('—');
        return '<td>' + names.map(esc).join('・') + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody>';
  }
  function countsHtml(L) {
    var multi = L.duties.length > 1;
    var h = '<thead><tr><th scope="col">' + T.person + '</th>' + (multi ? L.duties.map(function (d) { return '<th scope="col">' + esc(d.name) + '</th>'; }).join('') : '') +
      '<th scope="col">' + T.total + '</th></tr></thead><tbody>';
    L.names.forEach(function (n, p) {
      var c = L.counts[p];
      h += '<tr><th scope="row">' + esc(n) + '</th>' + (multi ? c.per.map(function (x) { return '<td>' + x + '</td>'; }).join('') : '') + '<td>' + c.total + '</td></tr>';
    });
    return h + '</tbody>';
  }
  // 紙の中身。画面の見本では、題を見出しにしない（画面の h1 は 1 つ）
  function sheetInner(L, tag) {
    var period = L.rows.length ? rowLabel(L.rows[0], 'day') + '〜' + dateLabel(L.rows[L.rows.length - 1].to) : '';
    var h = '<' + tag[0] + ' class="p-title">' + esc(L.title || T.printTitle) + '</' + tag[0] + '><p class="p-sub">' + esc(period) + '</p>' +
      '<table class="p-table">' + tableHtml(L, tag[0] === 'h1') + '</table>';
    if (el.printCounts.checked) h += '<' + tag[1] + ' class="p-h2">' + T.counts + '</' + tag[1] + '><table class="p-table p-counts">' + countsHtml(L) + '</table>';
    if (el.printCredit.checked) h += '<p class="p-credit">' + esc(T.credit) + '</p>';
    return h;
  }
  function buildPrint() {
    if (!last) { el.printArea.innerHTML = ''; el.paper.innerHTML = ''; el.more.hidden = true; return; }
    // 1 枚に収まりやすいように、行が多いときは字と余白を小さく（回数の表も数える）
    var dense = last.rows.length + (el.printCounts.checked ? last.names.length + 3 : 0) > 26 ? ' dense' : '';
    el.printArea.innerHTML = '<div class="sheet duty-sheet' + dense + '">' + sheetInner(last, ['h1', 'h2']) + '</div>';
    el.paper.innerHTML = '<p class="v3-side">' + T.side + '</p>' + sheetInner(last, ['p', 'h3']);
    cutPaper();
  }
  // 見本は、狭い幅では初めの 10 行まで（下の設定まで遠くならないように）。ボタンで全部出す
  var SHOW = 10, whole = false;
  function cutPaper() {
    var rest = last.rows.length - SHOW;
    if (rest > 2) {
      var first = el.paper.querySelector('.p-table');
      Array.prototype.slice.call(first.tBodies[0].rows, SHOW).forEach(function (r) { r.classList.add('is-more'); });
      for (var x = first.nextElementSibling; x; x = x.nextElementSibling) x.classList.add('is-more');
    }
    el.paper.classList.toggle('is-cut', rest > 2 && !whole);
    markWide();
    el.more.hidden = rest <= 2;
    el.more.textContent = whole ? T.less : T.more(rest, last.unit);
    el.more.setAttribute('aria-expanded', String(whole));
  }
  function markWide() {
    el.paper.classList.remove('is-wide');
    el.paper.classList.toggle('is-wide', el.paper.scrollWidth > el.paper.clientWidth + 1);
  }
  window.addEventListener('resize', markWide);
  el.more.addEventListener('click', function () { whole = !whole; cutPaper(); });
  // 紙の枚数: 紙と同じ幅・同じ字で組んで、行の高さから数える
  function pages() {
    var a = el.printArea, sheet = a.firstElementChild;
    a.classList.add('is-measure');
    var top = sheet.getBoundingClientRect().top, units = [];
    var box = function (e, head) { var r = e.getBoundingClientRect(); return { top: r.top - top, bottom: r.bottom - top, head: head || 0 }; };
    Array.prototype.forEach.call(sheet.children, function (e) {
      if (e.tagName !== 'TABLE') { units.push(Object.assign(box(e), { join: e.className === 'p-credit' ? 'prev' : 'next' })); return; }
      units.push(Object.assign(box(e.tHead), { join: 'next' }));
      Array.prototype.forEach.call(e.tBodies[0].rows, function (r) { units.push(box(r, e.tHead.offsetHeight)); });
    });
    a.classList.remove('is-measure');
    return C.pageCount(units, C.A4_INNER);
  }
  function doPrint() { buildPrint(); window.print(); }

  var timer = 0;
  function onInput() {
    if (shared) { shared = null; }
    clearTimeout(timer);
    timer = setTimeout(compute, 250);
  }
  $('form').addEventListener('input', onInput);
  document.querySelector('.opts').addEventListener('input', onInput);
  document.querySelector('.opts').addEventListener('change', onInput);
  // 終わりの日が空か既定（前のはじめの日から 1 か月）のままなら、新しいはじめの日から 1 か月にそろえる。
  // 終わりの日は折りたたみの中なので、はじめの日だけ動かして期間が逆になるのを防ぐ（ROADMAP 7.73 判断 2）
  var prevStart = '';
  el.start.addEventListener('focus', function () { prevStart = el.start.value; });
  el.start.addEventListener('change', function () {
    if (el.start.value && (!el.end.value || el.end.value === C.monthEnd(prevStart))) { el.end.value = C.monthEnd(el.start.value); onInput(); }
    prevStart = el.start.value;
  });
  $('print').addEventListener('click', doPrint);
  el.reroll.addEventListener('click', function () { state.seed = newSeed(); compute(); });

  // 祝日の表の範囲と確認日
  (function () {
    var months = (function () { var c = C.parseYmd(K.CHECKED), n = new Date(); return (n.getFullYear() - c.getUTCFullYear()) * 12 + n.getMonth() - c.getUTCMonth(); })();
    el.holInfo.innerHTML = '祝日は内閣府の「国民の祝日」の表（' + K.HOLIDAY_YEARS.from + '〜' + K.HOLIDAY_YEARS.to + ' 年、' + K.CHECKED + ' 確認）。' +
      (months >= K.STALE_MONTHS ? '確認日から時間がたっています。<a href="' + K.SOURCE.url + '" target="_blank" rel="noopener">内閣府のページ</a>もご確認ください。' : '');
  })();

  // --- 共有リンク（# 以降。既定は名前を入れない） ---
  $('share').addEventListener('click', function () {
    var msg = $('share-msg'), box = $('share-url');
    if (!last) { msg.textContent = T.noPeople; return; }
    var withNames = $('share-names').checked;
    if (withNames && !window.confirm(window.TEXT.ja.shareConfirmNames)) return;
    var hash = C.encodeDutyShare({ people: last.names, duties: last.duties, settings: shared ? shared.settings : state.settings, seed: state.seed, table: last.table }, withNames);
    var url = location.href.split('#')[0] + '#s=' + hash;
    box.value = url; box.hidden = false;
    var done = function () { msg.textContent = window.TEXT.ja.shareDone; };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { msg.textContent = window.TEXT.ja.shareCopyFail; });
    else msg.textContent = window.TEXT.ja.shareCopyFail;
  });

  // --- ファイルへの書き出し・読み込み（README「ツールを追加するとき」20。決定 D31）。班分けのデータも一緒に ---
  var TOOL = 'toban';
  $('backup-export').addEventListener('click', function () {
    var data = { duty: state, group: C.normalizeGroup(store.get('group', {})) };
    var blob = new Blob([JSON.stringify(C.buildBackup(TOOL, data), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = C.backupFileName(TOOL);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $('backup-msg').textContent = window.TEXT.ja.exported;
  });
  $('backup-import').addEventListener('click', function () { $('backup-file').click(); });
  $('backup-file').addEventListener('change', function () {
    var file = this.files && this.files[0], msg = $('backup-msg');
    this.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { msg.textContent = window.TEXT.ja.tooBig; return; }
    file.text().then(function (text) {
      var r = C.parseBackup(text, TOOL, ['duty']);
      if (!r.ok) { msg.textContent = r.error; return; }
      if (!window.confirm('ファイルの内容で、今の当番表と班分けの入力を置き換えます。よろしいですか？')) return;
      shared = null; sharedMode = false; $('shared-banner').hidden = true;
      apply(r.data.duty);
      if (r.data.group) store.set('group', C.normalizeGroup(r.data.group));
      compute();
      msg.textContent = window.TEXT.ja.imported;
    }, function () { msg.textContent = window.TEXT.ja.readFail; });
  });

  // --- 読み込み時: 共有リンク（#s=）／グループ分けからの班（#han=N）／保存 ---
  var hash = location.hash;
  var fromShare = /^#s=/.test(hash) ? C.decodeDutyShare(hash) : null;
  apply(fromShare || /^#han=/.test(hash) ? store.get('duty', {}) : C.firstDuty(store.get('duty', null)));
  if (!state.settings.start) {
    var today = localYmd(new Date());
    el.start.value = today; el.end.value = C.monthEnd(today);
  }
  if (!state.seed) state.seed = newSeed();
  if (fromShare) {
    shared = fromShare; sharedMode = true;
    var people = fromShare.people || C.numberPeople(fromShare.count).map(function (p) { return p.name; });
    apply({ people: people.join('\n'), duties: fromShare.duties.map(function (d) { return d.k > 1 ? d.name + ' ' + d.k : d.name; }).join('\n'),
      unavail: '', settings: fromShare.settings, seed: fromShare.seed, credit: true, counts: true });
    $('shared-banner').hidden = false;
    $('shared-msg').textContent = T.shared(!!fromShare.people);
    $('shared-save').addEventListener('click', function () {
      sharedMode = false; save();
      $('shared-banner').hidden = true;
      history.replaceState(null, '', location.pathname);
    });
  } else {
    var m = /^#han=(\d{1,2})$/.exec(hash);
    if (m) {
      var n = Math.min(50, Math.max(2, Number(m[1])));
      var list = []; for (var i = 1; i <= n; i++) list.push(i + '班');
      if (!el.people.value.trim() || el.people.value.trim() === list.join('\n') || window.confirm(T.fromHanConfirm(n))) {
        el.people.value = list.join('\n');
      }
      history.replaceState(null, '', location.pathname);
    }
  }
  compute();
  document.documentElement.classList.remove('js-loading');

  // 印刷の直前に、いまの表で作り直す（ブラウザのメニューから印刷したときも）
  window.addEventListener('beforeprint', buildPrint);

  // オフライン対応（登録は './sw.js' だけ。scope: '/' を指定しない。README「ツールを追加するとき」13）
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
  }
})();
