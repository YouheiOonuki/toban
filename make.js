// ===========================
// 出力を作る画面（skin-v3.css の main.v3-make）の部品。当番表・グループ分け・献立で共用
// 依存なし。window.Make に置く
//   Make.made(面の 1 行の要素, [字, …], 出来上がる物が無いか, 前に置く HTML)  // 字と字の間で折れる
//   var redraw = Make.hold(draw);   // draw の前後で、最後に触った欄やボタンの画面の中の位置を保つ
//   Make.split(.print-area)   // 縮めても紙の幅に入らない表を、列で分けて次の紙へ送る（pages の前に呼ぶ）
//   Make.pages(.print-area, 紙の余白の内の高さ)   // 紙の枚数
// ===========================
(function () {
  'use strict';
  function esc(s) { return window.Calc.esc(s); }

  function made(el, parts, none, before) {
    var h = (before || '') + parts.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
    if (el.innerHTML !== h) el.innerHTML = h;
    el.setAttribute('data-len', none ? 't' : '');
  }

  // 折りたたみの設定は、狭い幅では見本の下に在る。見本の高さが替わっても、触っている欄が動かないようにする
  // （Safari は自分で直さず、押した丸や四角に focus も移さないので、最後に触った物で測る）
  function hold(draw) {
    var touched = null;
    ['input', 'change', 'click'].forEach(function (t) { document.addEventListener(t, function (e) { touched = e.target; }, true); });
    return function () {
      var a = touched && touched.isConnected && touched.closest('.v3-make') ? touched : null, y = a && a.getBoundingClientRect().top;
      draw();
      if (a && a.getClientRects().length) window.scrollBy(0, a.getBoundingClientRect().top - y);
    };
  }

  // ブラウザは表を 1.5 分の 1 までしか縮めないので、それより広い表は右の列が紙から切れる。左端の列を付けて、列を次の紙へ分ける
  var SHRINK = 1.5;
  function split(area) {
    area.classList.add('is-measure');
    var max = area.clientWidth * SHRINK;
    Array.prototype.forEach.call(area.querySelectorAll('table'), function (t) {
      if (t.offsetWidth <= max) return;
      var w = Array.prototype.map.call(t.tHead.rows[0].cells, function (c) { return c.getBoundingClientRect().width; });
      var from = 1, at = t;
      window.Calc.splitColumns(w.slice(1), max - w[0]).forEach(function (n, i) {
        var part = t.cloneNode(true), to = from + n;
        Array.prototype.forEach.call(part.rows, function (r) {
          for (var k = r.cells.length - 1; k > 0; k--) if (k < from || k >= to) r.deleteCell(k);
        });
        if (i) part.classList.add('p-next');
        if (n === 1 && w[from] > max - w[0]) part.classList.add('p-fold');   // 1 列だけでも入らない
        at.after(part);
        at = part;
        from = to;
      });
      t.remove();
    });
    area.classList.remove('is-measure');
  }

  // 紙の枚数: 紙と同じ幅・同じ字で組んで（.print-area.is-measure）、行の高さから数える。H は紙の余白の内の高さ
  // 表が紙の幅に入らない時、ブラウザは全体を幅に合わせて縮めて刷る（1.5 分の 1 まで）。その分だけ、1 枚に入る幅と高さが広がる
  function pages(area, H) {
    var sheet = area.firstElementChild;
    area.classList.add('is-measure');
    var W = area.clientWidth, wide = Math.min(W * SHRINK, area.scrollWidth);
    if (wide > W) { area.style.width = wide - 0.5 + 'px'; H *= wide / W; }   // 縮める時、紙の内の幅は端数が切り捨てられる
    var top = sheet.getBoundingClientRect().top, units = [];
    var box = function (e, head) { var r = e.getBoundingClientRect(); return { top: r.top - top, bottom: r.bottom - top, head: head || 0 }; };
    Array.prototype.forEach.call(sheet.children, function (e) {
      if (e.tagName !== 'TABLE') { units.push(Object.assign(box(e), { join: e.className === 'p-credit' ? 'prev' : 'next' })); return; }
      units.push(Object.assign(box(e.tHead), { join: 'next', next: e.classList.contains('p-next') }));
      Array.prototype.forEach.call(e.tBodies[0].rows, function (r) { units.push(box(r, e.tHead.offsetHeight)); });
      units[units.length - 1].bottom = box(e).bottom;   // 最後の行は、表の外側の線の下まで
    });
    area.classList.remove('is-measure');
    area.style.width = '';
    return window.Calc.pageCount(units, H);
  }

  window.Make = { made: made, hold: hold, split: split, pages: pages };
})();
