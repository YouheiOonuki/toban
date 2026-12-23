// ===========================
// 出力を作る画面（skin-v3.css の main.v3-make）の部品。当番表・グループ分け・献立で共用
// 依存なし。window.Make に置く
//   Make.made(面の 1 行の要素, [字, …], 出来上がる物が無いか, 前に置く HTML)  // 字と字の間で折れる
//   var redraw = Make.hold(draw);   // draw の前後で、最後に触った欄やボタンの画面の中の位置を保つ
//   Make.wide(見本の紙)              // 表が紙に入らない時に is-wide を付ける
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

  function wide(paper) {
    paper.classList.remove('is-wide');
    paper.classList.toggle('is-wide', paper.scrollWidth > paper.clientWidth + 1);
  }

  window.Make = { made: made, hold: hold, wide: wide };
})();
