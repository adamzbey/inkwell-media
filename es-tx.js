/* Inkwell Tools — Spanish page translator (round 21). On pages with <html lang="es"> it translates the text that the
   English tool code renders, by exact match and a few patterns, using the dictionaries loaded before it
   (window.INKWELL_ES_MEDIA, window.INKWELL_ES_DATA, …). Anything without a match stays in English. */
(function () {
  if (!/^es/i.test(document.documentElement.lang || '')) return;
  var D = {}, R = [];
  Object.keys(window).forEach(function (k) {
    if (k.indexOf('INKWELL_ES_') !== 0) return;
    var src = window[k] || {};
    var d = src.dict || {}; for (var key in d) D[key] = d[key];
    (src.rules || []).forEach(function (r) { R.push(r); });
  });
  function tx(s) {
    if (!s) return s;
    var key = String(s).replace(/\s+/g, ' ').trim();
    if (!key) return s;
    if (D[key] != null) return String(s).replace(String(s).trim(), D[key]);
    for (var i = 0; i < R.length; i++) {
      var m = key.match(R[i][0]);
      if (m) { var r = R[i][1](m); if (r) return String(s).replace(String(s).trim(), r); }
    }
    return s;
  }
  window.inkwellTx = tx;
  var ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  var SKIP = 'script,style,textarea,code,pre,.no-tx,.mono';
  function fixEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (v && /[A-Za-z]{2}/.test(v)) { var r = tx(v); if (r !== v) el.setAttribute(ATTRS[i], r); }
    }
    if ((el.tagName === 'INPUT') && (el.type === 'button' || el.type === 'submit') && el.value) { var r2 = tx(el.value); if (r2 !== el.value) el.value = r2; }
  }
  function fix(n) {
    if (n.nodeType === 3) {
      var p = n.parentElement; if (!p || p.closest(SKIP)) return;
      var v = n.nodeValue; if (!v || !/[A-Za-z]{2}/.test(v)) return;
      var r = tx(v); if (r !== v) n.nodeValue = r;
      return;
    }
    if (n.nodeType !== 1 || n.closest(SKIP)) return;
    fixEl(n);
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), c;
    while ((c = w.nextNode())) { if (c.nodeType === 1) { if (!c.closest(SKIP)) fixEl(c); } else fix(c); }
  }
  function start() {
    fix(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') fix(m.target);
        else if (m.type === 'attributes') fixEl(m.target);
        else m.addedNodes.forEach(fix);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
