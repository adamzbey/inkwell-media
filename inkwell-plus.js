/* Inkwell Plus (round 17, extended round 22): shared extras for the free tools on inkwelltools.com.
 *  - Ctrl+K / ⌘K "jump to any tool" palette (uses /tool-search-index.js)
 *  - "Pick up where you left off": recent results kept in this browser (IndexedDB) for 24 hours
 *  - "Files uploaded: none" meter: counts what the page actually sends out
 *  - round 22: help + "Report this problem" under errors, save results to a folder, folder input, engine warm-up
 * Plain script, no dependencies. Load it before the page's own scripts so the meter sees every request.
 * Options: set window.INKWELL_PLUS = { hotkey:false, indexUrl:'/tool-search-index.js' } before loading. */
(function () {
  'use strict';
  if (window.InkwellPlus) return;
  const me = document.currentScript;
  const cfg = Object.assign({ hotkey: true, indexUrl: '/tool-search-index.js?v=r18' }, window.INKWELL_PLUS || {});
  if (me && me.dataset.hotkey === 'off') cfg.hotkey = false; // pages with their own Ctrl+K (Inkwell Data) keep it
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = (b) => b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };
  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- styles ---------------- */
  const css = `
.ikp-overlay{position:fixed;inset:0;z-index:2147483000;background:rgba(8,6,12,.62);backdrop-filter:blur(3px);display:flex;align-items:flex-start;justify-content:center;padding:10vh 14px 14px}
.ikp-overlay[hidden]{display:none}
.ikp-dialog{width:min(640px,100%);background:#1A1916;color:#f3eee6;border:1px solid rgba(201,162,95,.4);border-radius:0;box-shadow:0 24px 70px rgba(0,0,0,.55);overflow:hidden;font:15px/1.45 'Archivo',system-ui,sans-serif}
.ikp-dialog:not(.ikp-still){animation:ikp-in .16s ease-out}
@keyframes ikp-in{from{transform:translateY(-8px) scale(.985);opacity:0}to{transform:none;opacity:1}}
.ikp-top{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(243,238,230,.1)}
.ikp-top svg{flex:none;color:#C9A25F}
.ikp-input{flex:1;min-width:0;background:none;border:0;color:#f3eee6;font:inherit;font-size:17px;outline:none}
.ikp-input::placeholder{color:#BDB5A4}
.ikp-esc{font-size:11px;color:#BDB5A4;border:1px solid rgba(243,238,230,.18);border-radius:0;padding:2px 6px;background:none;cursor:pointer}
.ikp-list{list-style:none;margin:0;padding:6px;max-height:min(56vh,460px);overflow:auto}
.ikp-sec{padding:10px 10px 4px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#BDB5A4}
.ikp-opt{display:flex;gap:10px;align-items:baseline;padding:9px 10px;border-radius:0;cursor:pointer;color:inherit;text-decoration:none}
.ikp-opt[aria-selected=true]{background:rgba(201,162,95,.16);outline:1px solid rgba(201,162,95,.5)}
.ikp-opt b{font-weight:600}
.ikp-opt .ikp-d{display:block;font-size:13px;color:#b5abc6;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.ikp-opt .ikp-g{margin-left:auto;flex:none;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#C9A25F}
.ikp-opt>span:first-child{min-width:0;flex:1}
.ikp-empty{padding:18px 12px;color:#b5abc6}
.ikp-foot{display:flex;gap:14px;justify-content:space-between;padding:9px 16px;border-top:1px solid rgba(243,238,230,.1);font-size:12px;color:#BDB5A4}
.ikp-foot kbd,.ikp-kbd{font:inherit;font-size:11px;border:1px solid rgba(243,238,230,.22);border-radius:0;padding:0 5px;margin:0 1px}
.ikp-skel{height:44px;margin:6px 4px;border-radius:0;background:linear-gradient(90deg,rgba(243,238,230,.05),rgba(243,238,230,.11),rgba(243,238,230,.05));background-size:200% 100%;animation:ikp-sh 1.1s linear infinite}
@keyframes ikp-sh{to{background-position:-200% 0}}
.ikp-trigger{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:14px;color:inherit;background:rgba(243,238,230,.06);border:1px solid rgba(243,238,230,.18);border-radius:0;padding:6px 12px;cursor:pointer}
.ikp-trigger:hover,.ikp-trigger:focus-visible{border-color:#C9A25F;outline:none}
.ikp-trigger .ikp-kbd{opacity:.75}
@media (max-width:560px){.ikp-trigger .ikp-kbd{display:none}}
.ikp-meter{position:relative;display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:12.5px;color:inherit;background:rgba(123,185,138,.1);border:1px solid rgba(123,185,138,.4);border-radius:0;padding:4px 11px;cursor:pointer}
.ikp-meter:focus-visible{outline:2px solid #C9A25F;outline-offset:2px}
.ikp-meter .ikp-dot{width:7px;height:7px;border-radius:50%;background:#7bb98a;box-shadow:0 0 0 3px rgba(123,185,138,.2)}
.ikp-meter.is-sent{background:rgba(201,162,95,.1);border-color:rgba(201,162,95,.45)}
.ikp-meter.is-sent .ikp-dot{background:#C9A25F;box-shadow:0 0 0 3px rgba(201,162,95,.2)}
.ikp-pop{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);width:min(340px,86vw);text-align:left;background:#1A1916;color:#f3eee6;border:1px solid rgba(201,162,95,.4);border-radius:0;padding:12px 14px;font-size:13px;line-height:1.45;box-shadow:0 14px 40px rgba(0,0,0,.45);z-index:50;cursor:default}
.ikp-pop[hidden]{display:none}
.ikp-pop ul{margin:6px 0 0;padding-left:18px}
.ikp-pop p{margin:0 0 6px}
.ikp-recent{margin:0 0 22px;border:1px solid rgba(201,162,95,.3);border-radius:0;padding:14px 16px;background:rgba(201,162,95,.05);text-align:left}
.ikp-recent[hidden]{display:none}
.ikp-recent h2,.ikp-recent h3{font-family:'Archivo',system-ui,sans-serif;font-weight:800;font-stretch:112%;font-size:18px;margin:0 0 4px}
.ikp-recent .ikp-sub{font-size:13px;opacity:.75;margin:0 0 10px}
.ikp-rows{display:grid;gap:8px}
.ikp-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:9px 12px;border-radius:0;background:rgba(127,127,127,.08)}
.ikp-row .ikp-what{flex:1 1 220px;min-width:0}
.ikp-row .ikp-what b{font-weight:600}
.ikp-app{opacity:.6}
.ikp-row .ikp-what span{display:block;font-size:12.5px;opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ikp-row button,.ikp-row a{font:inherit;font-size:13px;color:inherit;background:none;border:1px solid rgba(201,162,95,.5);border-radius:0;padding:5px 10px;cursor:pointer;text-decoration:none}
.ikp-row button:hover,.ikp-row a:hover,.ikp-row button:focus-visible,.ikp-row a:focus-visible{background:rgba(201,162,95,.14);outline:none}
.ikp-recent-foot{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;margin-top:10px;font-size:12.5px;opacity:.85}
.ikp-recent-foot button{font:inherit;color:inherit;background:none;border:0;text-decoration:underline;cursor:pointer;padding:0}
.ikp-recent-foot label{display:inline-flex;gap:6px;align-items:center;cursor:pointer}
.ikp-fb{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147482000;width:min(340px,calc(100vw - 32px));background:#1A1916;color:#f3eee6;border:1px solid rgba(201,162,95,.45);border-radius:0;box-shadow:0 18px 50px rgba(0,0,0,.45);padding:14px 16px;font:14px/1.45 'Archivo',system-ui,sans-serif;text-align:left}
.ikp-fb:not(.ikp-still){animation:ikp-in .18s ease-out}
.ikp-fb-q{margin:0 26px 10px 0;font-weight:600}
.ikp-fb-t{display:block;font-weight:400;font-size:12.5px;color:#b5abc6;margin-top:1px}
.ikp-fb-x{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:0;background:none;color:#b5abc6;font-size:20px;line-height:1;cursor:pointer}
.ikp-fb-x:hover,.ikp-fb-x:focus-visible{color:#f3eee6;background:rgba(243,238,230,.08);outline:none}
.ikp-fb-btns{display:flex;gap:8px;flex-wrap:wrap}
.ikp-fb-btns button,.ikp-fb-send{font:inherit;font-size:13.5px;color:#f3eee6;background:rgba(243,238,230,.06);border:1px solid rgba(201,162,95,.5);border-radius:0;padding:6px 14px;cursor:pointer}
.ikp-fb-btns button:hover,.ikp-fb-btns button:focus-visible,.ikp-fb-send:hover,.ikp-fb-send:focus-visible{background:rgba(201,162,95,.18);outline:none}
.ikp-fb-btns button[aria-pressed=true]{background:rgba(201,162,95,.28);border-color:#C9A25F}
.ikp-fb-more{margin-top:10px}
.ikp-fb-why{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.ikp-fb-why[hidden]{display:none}
.ikp-fb-wq{flex:1 0 100%;margin:0;font-size:13px;color:#b5abc6}
.ikp-fb-why button{font:inherit;font-size:12.5px;color:#f3eee6;background:rgba(243,238,230,.06);border:1px solid rgba(243,238,230,.22);border-radius:999px;padding:5px 11px;cursor:pointer}
.ikp-fb-why button:hover,.ikp-fb-why button:focus-visible{border-color:#C9A25F;outline:none}
.ikp-fb-why button[aria-pressed=true]{background:rgba(201,162,95,.28);border-color:#C9A25F}
.ikp-fb-why button:disabled{cursor:default}
.ikp-fb-more[hidden]{display:none}
.ikp-fb-more textarea{width:100%;box-sizing:border-box;min-height:70px;resize:vertical;background:rgba(243,238,230,.05);color:#f3eee6;border:1px solid rgba(243,238,230,.2);border-radius:0;padding:8px 10px;font:inherit;font-size:13.5px}
.ikp-fb-more textarea:focus{outline:2px solid #C9A25F;outline-offset:1px}
.ikp-fb-row{display:flex;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap}
.ikp-fb-note{font-size:11.5px;color:#b5abc6;flex:1 1 160px}
.ikp-fb-done{margin:8px 0 0;font-size:13px;color:#C9A25F}
.ikp-fb-done:empty{display:none}
@media (max-width:640px){.ikp-fb{right:12px;left:12px;width:auto;bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
.ikp-help{margin-top:10px;padding-top:10px;border-top:1px solid rgba(127,127,127,.25);font-size:13.5px;line-height:1.5;text-align:left}
.ikp-help b.ikp-help-h{display:block;font-weight:600;margin-bottom:4px}
.ikp-help ul{margin:0 0 8px;padding-left:18px}
.ikp-help li{margin:2px 0}
.ikp-help-btn{font:inherit;font-size:13px;color:inherit;background:none;border:1px solid currentColor;border-radius:0;padding:4px 12px;cursor:pointer;opacity:.9}
.ikp-help-btn:hover,.ikp-help-btn:focus-visible{opacity:1;outline:2px solid #C9A25F;outline-offset:2px}
.ikp-help-form{margin-top:8px}
.ikp-help-form[hidden]{display:none}
.ikp-help-form textarea{width:100%;box-sizing:border-box;min-height:58px;resize:vertical;background:rgba(127,127,127,.08);color:inherit;border:1px solid rgba(127,127,127,.4);border-radius:0;padding:7px 9px;font:inherit;font-size:13.5px}
.ikp-help-form textarea:focus{outline:2px solid #C9A25F;outline-offset:1px}
.ikp-help-row{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-top:6px}
.ikp-help-note{font-size:12px;opacity:.8;flex:1 1 200px}
.ikp-help-done{margin:6px 0 0;font-weight:600}
.ikp-help-done:empty{display:none}
.ikp-warm{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;opacity:.85;margin:8px 0 0}
.ikp-warm .ikp-dot{width:7px;height:7px;border-radius:50%;background:#C9A25F;box-shadow:0 0 0 3px rgba(201,162,95,.2)}
.ikp-warm.is-ready .ikp-dot{background:#7bb98a;box-shadow:0 0 0 3px rgba(123,185,138,.2)}
.ikp-warm:not(.is-ready) .ikp-dot{animation:ikp-pulse 1.2s ease-in-out infinite}
@keyframes ikp-pulse{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.ikp-warm .ikp-dot{animation:none!important}}
.ikp-folder{font:inherit;font-size:13px;color:inherit;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer}
.ikp-folder:hover,.ikp-folder:focus-visible{opacity:1;outline:none;color:#C9A25F}
.ikp-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;
  function injectCss() { if (document.getElementById('ikp-css') || document.querySelector('link[href*="inkwell-plus.css"]')) return; /* strict-CSP pages link the .css file instead */ const s = document.createElement('style'); s.id = 'ikp-css'; s.textContent = css; (document.head || document.documentElement).appendChild(s); }
  injectCss();

  /* ---------------- 1. what this page sends out ---------------- */
  const sent = { fileBytes: 0, items: [] };
  const listeners = new Set();
  const AI_HOSTS = /(^|\.)(api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com)$/;
  function describeHost(url) {
    let u; try { u = new URL(url, location.href); } catch (_) { return 'another site'; }
    if (AI_HOSTS.test(u.hostname)) return 'A question to Sherpa AI (with your own key; no files)';
    if (/cloudflareinsights\.com$/.test(u.hostname)) return 'An anonymous page-view count';
    if (u.origin === location.origin) return 'A form you sent us (like feedback or a message)';
    return 'A request to ' + u.hostname;
  }
  function bodyInfo(body) {
    try {
      if (body == null) return { bytes: 0, file: false };
      if (typeof Blob !== 'undefined' && body instanceof Blob) return { bytes: body.size, file: true };
      if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) return { bytes: body.byteLength, file: true };
      if (typeof FormData !== 'undefined' && body instanceof FormData) {
        let bytes = 0, file = false;
        for (const [k, v] of body.entries()) { if (typeof Blob !== 'undefined' && v instanceof Blob) { bytes += v.size; file = true; } else bytes += k.length + String(v).length + 2; }
        return { bytes, file };
      }
      if (body instanceof URLSearchParams) return { bytes: body.toString().length, file: false };
      if (typeof body === 'string') return { bytes: new Blob([body]).size, file: false };
      if (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) return { bytes: 0, file: true, unknown: true };
    } catch (_) {}
    return { bytes: 0, file: false };
  }
  function record(url, info) {
    if (info.file) sent.fileBytes += info.bytes;
    const label = info.file ? 'File data to ' + (function () { try { return new URL(url, location.href).hostname; } catch (_) { return 'another site'; } })() : describeHost(url);
    const prev = sent.items.find((i) => i.label === label);
    if (prev) { prev.count++; prev.bytes += info.bytes; } else sent.items.push({ label, bytes: info.bytes, count: 1 });
    listeners.forEach((fn) => { try { fn(); } catch (_) {} });
  }
  const isWrite = (m) => !/^(GET|HEAD|OPTIONS)$/i.test(m || 'GET');
  if (window.fetch) {
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || String(input);
        const method = (init && init.method) || (input && input.method) || 'GET';
        if (isWrite(method)) record(url, bodyInfo(init && init.body));
      } catch (_) {}
      return origFetch.apply(this, arguments);
    };
  }
  if (window.XMLHttpRequest) {
    const XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) { this.__ikp = { method, url }; return XO.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function (body) { try { if (this.__ikp && isWrite(this.__ikp.method)) record(this.__ikp.url, bodyInfo(body)); } catch (_) {} return XS.apply(this, arguments); };
  }
  if (navigator.sendBeacon) {
    const SB = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url, data) { try { record(url, bodyInfo(data)); } catch (_) {} return SB(url, data); };
  }

  function mountMeter(el, opts) {
    if (!el) return;
    opts = opts || {};
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ikp-meter'; btn.setAttribute('aria-expanded', 'false');
    const pop = document.createElement('div'); pop.className = 'ikp-pop'; pop.hidden = true; pop.setAttribute('role', 'status');
    const draw = () => {
      const other = sent.items.filter((i) => !i.label.startsWith('File data'));
      btn.classList.toggle('is-sent', sent.fileBytes > 0);
      btn.innerHTML = `<span class="ikp-dot" aria-hidden="true"></span><span>Files uploaded: <b>${sent.fileBytes ? fmtSize(sent.fileBytes) : 'none'}</b>${other.length ? ` · ${other.reduce((n, i) => n + i.count, 0)} other` : ''}</span>`;
      btn.setAttribute('aria-label', `Files uploaded from this page: ${sent.fileBytes ? fmtSize(sent.fileBytes) : 'none'}. Show details.`);
      pop.innerHTML = `<p><b>${sent.fileBytes ? fmtSize(sent.fileBytes) + ' of file data was sent from this page.' : 'Nothing you opened here has been uploaded.'}</b></p>
        <p>${esc(opts.what || 'Your files are processed by your own browser.')} This counter watches everything the page sends out, live.</p>
        ${sent.items.length ? `<p>Sent so far:</p><ul>${sent.items.map((i) => `<li>${esc(i.label)}${i.count > 1 ? ` (×${i.count})` : ''}${i.bytes ? `, ${fmtSize(i.bytes)}` : ''}</li>`).join('')}</ul>` : '<p>Sent so far: nothing.</p>'}`;
    };
    draw(); listeners.add(draw);
    btn.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); });
    document.addEventListener('click', (e) => { if (!pop.hidden && !btn.contains(e.target)) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
    btn.appendChild(pop);
    el.appendChild(btn);
    return btn;
  }

  /* ---------------- 2. recent results (this browser only) ---------------- */
  const KEEP_KEY = 'inkwell.recent.keep';
  const DAY = 86400000, RECORD_DAYS = 14, MAX_JOBS = 10, MAX_JOB_BYTES = 25 * 1048576, MAX_TOTAL = 80 * 1048576;
  const keepOn = () => { try { return localStorage.getItem(KEEP_KEY) !== 'off'; } catch (_) { return false; } };
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('no idb'));
      const r = indexedDB.open('inkwell-plus', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('jobs', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  async function tx(mode, fn) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('jobs', mode); const s = t.objectStore('jobs'); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); }
  async function listJobs() {
    try {
      const all = await tx('readonly', (s) => s.getAll());
      const now = Date.now();
      const stale = [];
      for (const j of all) {
        if (now - j.at > RECORD_DAYS * DAY) stale.push({ del: j.id });
        else if (j.blobs && now - j.at > DAY) { j.blobs = null; stale.push({ put: j }); }
      }
      if (stale.length) await tx('readwrite', (s) => stale.forEach((x) => x.del ? s.delete(x.del) : s.put(x.put)));
      return all.filter((j) => now - j.at <= RECORD_DAYS * DAY).sort((a, b) => b.at - a.at);
    } catch (_) { return []; }
  }

  /* ---------------- round 18: "Did this do what you needed?" after a finished job ----------------
     One tap, anonymous, sent to Netlify Forms on this site (form "feedback"). Asked at most once a page,
     and not again for the same tool for 14 days. */
  const FB_KEY = 'inkwellPlus.fb.v1';
  const fbSeen = () => { try { return JSON.parse(localStorage.getItem(FB_KEY) || '{}'); } catch (_) { return {}; } };
  let fbShown = false;
  function postFeedback(data) {
    const body = new URLSearchParams(Object.assign({ 'form-name': 'feedback', 'bot-field': '' }, data)).toString();
    try { return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body }).catch(() => {}); } catch (_) { return Promise.resolve(); }
  }
  function maybeAskFeedback(job) {
    if (fbShown || cfg.feedback === false || (me && me.dataset.feedback === 'off')) return;
    const key = (job.app || '') + '|' + (job.tool || '');
    const seen = fbSeen();
    if (seen[key] && Date.now() - seen[key] < 14 * 864e5) return;
    fbShown = true;
    setTimeout(() => showFeedback(job, key), 1400);
  }
  function showFeedback(job, key) {
    injectCss();
    const base = { app: job.app || 'Inkwell', tool: job.tool || '', page: location.pathname };
    const es = /^es/i.test(document.documentElement.lang || '');
    const L = es ? { q: '¿Esto hizo lo que necesitabas?', yes: '👍 Sí', no: '👎 No del todo', more: 'Cuéntanos más (opcional)', send: 'Enviar', note: 'Anónimo. No incluyas datos personales.', ph1: '¡Gracias! ¿Qué deberíamos agregar? (opcional)', ph2: '¿Qué salió mal o qué esperabas? (opcional)', t1: 'Gracias, nos ayuda.', t2: 'Gracias, leemos todos los mensajes.', t3: '¡Gracias!', close: 'Cerrar', aria: 'Comentarios rápidos', why: '¿Qué pasó?', r: [['slow', 'Lento o se trabó'], ['wrong', 'Resultado incorrecto'], ['open', 'No abrió mi archivo'], ['find', 'No encontré la opción'], ['other', 'Otra cosa']] }
      : { q: 'Did this do what you needed?', yes: '👍 Yes', no: '👎 Not quite', more: 'Tell us more (optional)', send: 'Send', note: 'Anonymous. Please don’t include personal details.', ph1: 'Thanks! Anything we should add? (optional)', ph2: 'What went wrong, or what did you expect? (optional)', t1: 'Thanks, that helps.', t2: 'Thanks, we read every message.', t3: 'Thanks!', close: 'Close', aria: 'Quick feedback', why: 'What happened?', r: [['slow', 'Too slow or froze'], ['wrong', 'Wrong result'], ['open', 'Wouldn’t open my file'], ['find', 'Couldn’t find the option'], ['other', 'Something else']] };
    const box = document.createElement('section');
    box.className = 'ikp-fb' + (reduceMotion() ? ' ikp-still' : '');
    box.setAttribute('aria-label', L.aria);
    box.innerHTML = `<button type="button" class="ikp-fb-x" aria-label="${L.close}">×</button>
      <p class="ikp-fb-q">${L.q}${job.tool ? `<span class="ikp-fb-t">${esc(job.tool)}</span>` : ''}</p>
      <div class="ikp-fb-btns"><button type="button" data-v="yes" aria-pressed="false">${L.yes}</button><button type="button" data-v="no" aria-pressed="false">${L.no}</button></div>
      <div class="ikp-fb-why" hidden role="group" aria-label="${L.why}"><p class="ikp-fb-wq">${L.why}</p>${L.r.map(([k, t]) => `<button type="button" data-r="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
      <div class="ikp-fb-more" hidden><label class="ikp-sr" for="ikp-fb-c">${L.more}</label><textarea id="ikp-fb-c" rows="3" maxlength="1000"></textarea>
        <div class="ikp-fb-row"><button type="button" class="ikp-fb-send">${L.send}</button><span class="ikp-fb-note">${L.note}</span></div></div>
      <p class="ikp-fb-done" role="status" aria-live="polite"></p>`;
    document.body.appendChild(box);
    const mark = () => { const s = fbSeen(); s[key] = Date.now(); try { localStorage.setItem(FB_KEY, JSON.stringify(s)); } catch (_) {} };
    const close = () => { mark(); box.remove(); };
    let vote = '', reason = '';
    box.querySelector('.ikp-fb-x').addEventListener('click', close);
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    box.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
      if (vote) return;
      vote = b.dataset.v; mark();
      box.querySelectorAll('[data-v]').forEach((x) => { x.setAttribute('aria-pressed', String(x === b)); x.disabled = true; });
      postFeedback(Object.assign({ kind: 'vote', vote }, base));
      const ta = box.querySelector('textarea');
      ta.placeholder = vote === 'yes' ? L.ph1 : L.ph2;
      box.querySelector('.ikp-fb-more').hidden = false;
      box.querySelector('.ikp-fb-done').textContent = L.t1;
      if (vote === 'no') { box.querySelector('.ikp-fb-why').hidden = false; box.querySelector('[data-r]').focus(); } else ta.focus();
    }));
    box.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => {
      if (reason) return;
      reason = b.dataset.r;
      box.querySelectorAll('[data-r]').forEach((x) => { x.setAttribute('aria-pressed', String(x === b)); x.disabled = true; });
      postFeedback(Object.assign({ kind: 'reason', vote, comment: b.textContent }, base));
      box.querySelector('textarea').focus();
    }));
    box.querySelector('.ikp-fb-send').addEventListener('click', () => {
      const comment = box.querySelector('textarea').value.trim().slice(0, 1000);
      if (comment) postFeedback(Object.assign({ kind: 'comment', vote, comment: (reason ? '[' + reason + '] ' : '') + comment }, base));
      box.querySelector('.ikp-fb-more').hidden = true; box.querySelector('.ikp-fb-why').hidden = true;
      box.querySelector('.ikp-fb-done').textContent = comment ? L.t2 : L.t3;
      setTimeout(() => box.remove(), 2200);
    });
  }
  async function recordJob(job) {
    try { maybeAskFeedback(job || {}); } catch (_) {}
    if (!keepOn()) return;
    try {
      const outputs = (job.outputs || []).filter((o) => o && o.blob);
      const total = outputs.reduce((n, o) => n + o.blob.size, 0);
      const entry = {
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), at: Date.now(),
        app: job.app || 'Inkwell', tool: job.tool || 'Tool', url: job.url || location.pathname, summary: job.summary || '',
        files: outputs.map((o) => ({ name: o.name, size: o.blob.size, type: o.blob.type || '' })),
        blobs: total && total <= MAX_JOB_BYTES ? outputs.map((o) => o.blob) : null,
        tooBig: total > MAX_JOB_BYTES,
      };
      const all = await listJobs();
      const keep = [entry, ...all].slice(0, MAX_JOBS);
      let bytes = 0;
      for (const j of keep) { const b = j.blobs ? j.files.reduce((n, f) => n + f.size, 0) : 0; if (bytes + b > MAX_TOTAL) j.blobs = null; else bytes += b; }
      const drop = all.filter((j) => !keep.includes(j));
      await tx('readwrite', (s) => { drop.forEach((j) => s.delete(j.id)); keep.forEach((j) => s.put(j)); });
      listeners.forEach((fn) => { try { fn(); } catch (_) {} });
      recentMounts.forEach((m) => m());
    } catch (_) {}
  }
  async function clearJobs() { try { await tx('readwrite', (s) => s.clear()); } catch (_) {} recentMounts.forEach((m) => m()); }
  function downloadBlob(blob, name) { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  async function makeZip(files) {
    // tiny "store" ZIP (no compression) so several results come down as one file
    const enc = new TextEncoder(); const parts = []; const central = []; let offset = 0;
    const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = crcTable[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const used = new Set();
    for (const f of files) {
      let name = f.name; let i = 2; while (used.has(name)) name = f.name.replace(/(\.[^.]+)?$/, `-${i++}$1`); used.add(name);
      const data = new Uint8Array(await f.blob.arrayBuffer()); const nm = enc.encode(name); const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nm.length, true);
      parts.push(lh.buffer, nm, data);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, nm); offset += 30 + nm.length + data.length;
    }
    const csize = central.reduce((n, p) => n + (p.byteLength || p.length), 0);
    const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }
  const recentMounts = new Set();
  function mountRecent(el, opts) {
    if (!el) return;
    opts = opts || {};
    const Tag = opts.headingLevel === 3 ? 'h3' : 'h2';
    el.classList.add('ikp-recent'); el.hidden = true;
    el.setAttribute('aria-label', 'Pick up where you left off');
    const draw = async () => {
      const jobs = (await listJobs()).filter((j) => !opts.app || j.app === opts.app).slice(0, opts.limit || 4);
      if (!jobs.length) { el.hidden = true; el.innerHTML = ''; return; }
      el.hidden = false;
      el.innerHTML = `<${Tag}>Pick up where you left off</${Tag}><p class="ikp-sub">Your recent results, kept only in this browser${keepOn() ? ' for 24 hours' : ''}. Nothing is stored online.</p>
        <div class="ikp-rows">${jobs.map((j) => {
          const names = j.files.map((f) => f.name);
          const what = names.length > 1 ? `${names.length} files: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}` : (names[0] || j.summary || '');
          return `<div class="ikp-row" data-id="${esc(j.id)}"><div class="ikp-what"><b>${esc(j.tool)}</b>${opts.app ? '' : ` <small class="ikp-app">· ${esc(j.app)}</small>`}<span>${esc(what)} · ${ago(j.at)}</span></div>${j.blobs ? `<button type="button" data-act="dl">Download${j.files.length > 1 ? ' all' : ''}</button>` : ''}<a href="${esc(j.url)}">${j.blobs ? 'Open tool' : 'Use it again'}</a></div>`;
        }).join('')}</div>
        <div class="ikp-recent-foot"><label><input type="checkbox" data-act="keep" ${keepOn() ? 'checked' : ''}/> Keep copies of my results here for 24 hours</label><button type="button" data-act="clear">Clear this list</button></div>`;
      el.querySelectorAll('[data-act=dl]').forEach((b) => b.addEventListener('click', async () => {
        const j = jobs.find((x) => x.id === b.closest('.ikp-row').dataset.id); if (!j || !j.blobs) return;
        if (j.blobs.length === 1) downloadBlob(j.blobs[0], j.files[0].name);
        else { b.disabled = true; b.textContent = 'Zipping…'; downloadBlob(await makeZip(j.blobs.map((blob, i) => ({ blob, name: j.files[i].name }))), `inkwell-results-${new Date(j.at).toISOString().slice(0, 10)}.zip`); b.disabled = false; b.textContent = 'Download all'; }
      }));
      el.querySelector('[data-act=clear]').addEventListener('click', clearJobs);
      el.querySelector('[data-act=keep]').addEventListener('change', async (e) => {
        try { localStorage.setItem(KEEP_KEY, e.target.checked ? 'on' : 'off'); } catch (_) {}
        if (!e.target.checked) { const all = await listJobs(); await tx('readwrite', (s) => all.forEach((j) => { j.blobs = null; s.put(j); })).catch(() => {}); }
        draw();
      });
    };
    recentMounts.add(draw); draw();
  }


  /* ---------------- round 22: when something goes wrong ----------------
     problemHelp(el, {app, tool, title, detail}) adds a few plain next steps and a
     "Report this problem" button under an error. The report goes to the same Netlify form as
     the feedback card (form "feedback", kind=problem) and holds the error text, the page and the
     browser name. Never the file. */
  function browserInfo() {
    const ua = navigator.userAgent || '';
    const m = (re) => { const x = re.exec(ua); return x ? x[1] : ''; };
    let b = 'Browser';
    if (/Edg\//.test(ua)) b = 'Edge ' + m(/Edg\/(\d+)/);
    else if (/OPR\//.test(ua)) b = 'Opera ' + m(/OPR\/(\d+)/);
    else if (/Firefox\//.test(ua)) b = 'Firefox ' + m(/Firefox\/(\d+)/);
    else if (/CriOS\//.test(ua)) b = 'Chrome (iOS) ' + m(/CriOS\/(\d+)/);
    else if (/Chrome\//.test(ua)) b = 'Chrome ' + m(/Chrome\/(\d+)/);
    else if (/Safari\//.test(ua)) b = 'Safari ' + m(/Version\/(\d+(?:\.\d+)?)/);
    const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'other';
    const phone = /Mobi|Android|iPhone|iPod/.test(ua) || (window.matchMedia && matchMedia('(max-width: 640px)').matches);
    return { b, os, phone, safari: /Safari\//.test(ua) && !/Chrome|CriOS|Edg|OPR|Firefox/.test(ua), mem: navigator.deviceMemory || 0, line: `${b} · ${os}${phone ? ' · phone' : ''}${navigator.deviceMemory ? ' · ' + navigator.deviceMemory + ' GB' : ''}${navigator.onLine === false ? ' · offline' : ''}` };
  }
  const reported = new Set();
  function problemHelp(el, info) {
    if (!el) return;
    info = info || {};
    injectCss();
    const old = el.querySelector('.ikp-help'); if (old) old.remove();
    const es = /^es/i.test(document.documentElement.lang || '');
    const B = browserInfo();
    const L = es ? { h: 'Para intentarlo de nuevo', reload: 'Vuelve a cargar la página e inténtalo una vez más.', off: 'No tienes conexión. La primera vez, algunas herramientas necesitan internet para descargar su motor.', phone: 'Los teléfonos dan menos memoria al navegador. Prueba con un archivo más pequeño o en una computadora.', safari: 'Si sigue fallando, Chrome o Edge suelen manejar mejor los trabajos grandes.', other: 'Prueba con otro navegador (Chrome, Edge o Firefox).', btn: 'Reportar este problema', ph: '¿Qué intentabas hacer? (opcional)', send: 'Enviar reporte', note: 'Se envía el mensaje de error, esta página y el nombre de tu navegador. Nunca tu archivo.', done: 'Gracias. Lo revisaremos.', again: 'Ya enviaste un reporte de esto.' }
      : { h: 'To try again', reload: 'Reload the page and try once more.', off: 'You’re offline. The first time, some tools need a connection to download their engine.', phone: 'Phones give a browser less memory. Try a smaller or shorter file, or use a computer.', safari: 'If it keeps failing, Chrome or Edge usually handle big jobs better.', other: 'Try another browser (Chrome, Edge or Firefox).', btn: 'Report this problem', ph: 'What were you trying to do? (optional)', send: 'Send report', note: 'Sends the error message, this page and your browser name. Never your file.', done: 'Thanks. We’ll look into it.', again: 'You already reported this one.' };
    const tips = (info.tips || []).slice();
    if (navigator.onLine === false) tips.push(L.off);
    if (B.phone && info.heavy !== false) tips.push(L.phone);
    if (B.safari && info.heavy) tips.push(L.safari);
    tips.push(L.reload);
    if (!B.safari || !info.heavy) tips.push(L.other);
    const key = (info.app || '') + '|' + (info.tool || '') + '|' + (info.title || '');
    const box = document.createElement('div');
    box.className = 'ikp-help';
    box.innerHTML = `<b class="ikp-help-h">${L.h}</b><ul>${tips.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <button type="button" class="ikp-help-btn">${L.btn}</button>
      <div class="ikp-help-form" hidden><label class="ikp-sr" for="ikp-help-c">${L.ph}</label><textarea id="ikp-help-c" maxlength="600" placeholder="${esc(L.ph)}"></textarea>
        <div class="ikp-help-row"><button type="button" class="ikp-help-btn ikp-help-send">${L.send}</button><span class="ikp-help-note">${L.note}</span></div></div>
      <p class="ikp-help-done" role="status" aria-live="polite"></p>`;
    el.appendChild(box);
    const done = box.querySelector('.ikp-help-done');
    box.querySelector('.ikp-help-btn').addEventListener('click', (e) => {
      if (reported.has(key)) { done.textContent = L.again; e.target.remove(); return; }
      e.target.remove(); box.querySelector('.ikp-help-form').hidden = false; box.querySelector('textarea').focus();
    });
    box.querySelector('.ikp-help-send').addEventListener('click', () => {
      reported.add(key);
      const note = box.querySelector('textarea').value.trim().slice(0, 600);
      const detail = String(info.detail || '').replace(/\s+/g, ' ').slice(0, 400);
      const comment = `[problem] ${info.title || 'Error'}${detail ? ' — ' + detail : ''} | ${B.line}${note ? ' | user: ' + note : ''}`;
      postFeedback({ kind: 'problem', vote: '', comment, app: info.app || 'Inkwell', tool: info.tool || '', page: location.pathname });
      box.querySelector('.ikp-help-form').hidden = true;
      done.textContent = L.done;
    });
    return box;
  }

  /* ---------------- round 22: folders in and out ----------------
     saveToFolder(files): writes each {name, blob} into a folder the visitor picks (Chrome and Edge
     on computers). Other browsers keep the ZIP. Folder input works in every current browser. */
  const canSaveToFolder = () => typeof window.showDirectoryPicker === 'function' && window.isSecureContext && window.self === window.top && !/Mobi|Android/.test(navigator.userAgent);
  async function saveToFolder(files) {
    const dir = await window.showDirectoryPicker({ id: 'inkwell-results', mode: 'readwrite', startIn: 'downloads' });
    let n = 0;
    for (const f of files) {
      const base = String(f.name || 'file').replace(/[\\/:*?"<>|]+/g, '-');
      let name = base, i = 2;
      for (;;) { try { await dir.getFileHandle(name); name = base.replace(/(\.[^.]+)?$/, `-${i++}$1`); } catch (_) { break; } }
      const h = await dir.getFileHandle(name, { create: true });
      const w = await h.createWritable(); await w.write(f.blob); await w.close(); n++;
    }
    return { count: n, folder: dir.name };
  }
  function acceptsFile(file, accept) {
    if (!accept) return true;
    const name = (file.name || '').toLowerCase(), type = (file.type || '').toLowerCase();
    if (name.startsWith('.') || name === 'thumbs.db' || name === 'desktop.ini') return false;
    return accept.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean).some((a) => a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? type.startsWith(a.slice(0, -1)) : type === a);
  }
  async function filesFromDrop(dt, accept) {
    const items = Array.from((dt && dt.items) || []);
    const entries = items.map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (!entries.some((e) => e.isDirectory)) return Array.from((dt && dt.files) || []);
    const out = [];
    const walk = async (entry, depth) => {
      if (out.length >= 500) return;
      if (entry.isFile) { const f = await new Promise((res) => entry.file(res, () => res(null))); if (f && acceptsFile(f, accept)) out.push(f); return; }
      if (!entry.isDirectory || depth > 4) return;
      const reader = entry.createReader();
      for (;;) { const batch = await new Promise((res) => reader.readEntries(res, () => res([]))); if (!batch.length) break; for (const e of batch) await walk(e, depth + 1); }
    };
    for (const e of entries) await walk(e, 0);
    return out.sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));
  }
  function pickFolder(accept) {
    return new Promise((resolve) => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.webkitdirectory = true; inp.multiple = true; inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', () => { const fs = Array.from(inp.files || []).filter((f) => acceptsFile(f, accept)).sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true })); inp.remove(); resolve(fs); });
      inp.click();
    });
  }
  const canPickFolder = () => { const i = document.createElement('input'); return 'webkitdirectory' in i && !/iPhone|iPad|iPod|Android/.test(navigator.userAgent); };

  /* ---------------- round 22: get an engine ready while the visitor sets options ----------------
     warmChip(el, loader, {label, ready}) shows a small "Getting … ready" line and calls loader().
     Skipped when the browser asks to save data. */
  function warmChip(el, loader, opts) {
    opts = opts || {};
    if (!el || (navigator.connection && navigator.connection.saveData)) return null;
    injectCss();
    let chip = el.querySelector('.ikp-warm');
    if (!chip) { chip = document.createElement('p'); chip.className = 'ikp-warm'; chip.setAttribute('role', 'status'); el.appendChild(chip); }
    const es = /^es/i.test(document.documentElement.lang || '');
    const set = (ready) => { chip.classList.toggle('is-ready', ready); chip.innerHTML = `<span class="ikp-dot" aria-hidden="true"></span>${esc(ready ? (opts.ready || (es ? 'Listo para empezar' : 'Ready to go')) : (opts.label || (es ? 'Preparando el motor…' : 'Getting the engine ready…')))}`; };
    set(!!opts.already);
    if (opts.already) return chip;
    Promise.resolve().then(loader).then(() => set(true), () => chip.remove());
    return chip;
  }

  /* ---------------- 3. the Ctrl+K palette ---------------- */
  let tools = null, loading = null;
  function loadIndex() {
    if (tools) return Promise.resolve(tools);
    if (window.INKWELL_TOOLS) { tools = window.INKWELL_TOOLS; return Promise.resolve(tools); }
    if (!loading) loading = new Promise((res) => { const sc = document.createElement('script'); sc.src = cfg.indexUrl; sc.onload = () => { tools = window.INKWELL_TOOLS || []; res(tools); }; sc.onerror = () => { loading = null; res([]); }; document.head.appendChild(sc); });
    return loading;
  }
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
  const SYN = { shrink: 'compress', smaller: 'compress', reduce: 'compress', excel: 'xlsx excel', spreadsheet: 'excel csv', photo: 'image photo', picture: 'image photo', pic: 'image photo', car: 'vin car vehicle', mp3: 'mp3 audio', sound: 'audio sound', clean: 'clean tidy', merge: 'merge combine join', join: 'join combine merge', gps: 'location gps' };
  function search(q) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    for (const t of tools || []) {
      const title = norm(t.t), hay = title + ' ' + norm(t.d) + ' ' + norm(t.u) + ' ' + norm(t.g);
      let score = 0, ok = true;
      for (const w of words) {
        const alts = (SYN[w] || w).split(' ').concat(w);
        const hitT = alts.some((a) => title.includes(a)), hitH = hitT || alts.some((a) => hay.includes(a));
        if (!hitH) { ok = false; break; }
        score += hitT ? 3 : 1;
        if (alts.some((a) => title.startsWith(a))) score += 2;
      }
      if (ok) scored.push([score - title.length / 200, t]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, 12).map((x) => x[1]);
  }
  let overlay, input, list, items = [], sel = 0, lastFocus = null;
  function buildPalette() {
    if (overlay) return;
    overlay = document.createElement('div'); overlay.className = 'ikp-overlay'; overlay.hidden = true;
    overlay.innerHTML = `<div class="ikp-dialog${reduceMotion() ? ' ikp-still' : ''}" role="dialog" aria-modal="true" aria-label="Jump to a free tool">
      <div class="ikp-top"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input class="ikp-input" type="text" role="combobox" aria-expanded="true" aria-controls="ikp-list" aria-autocomplete="list" placeholder="Jump to a tool… try “compress video” or “csv to excel”" autocomplete="off" spellcheck="false" aria-label="Search all free tools" />
      <button type="button" class="ikp-esc" aria-label="Close">Esc</button></div>
      <ul class="ikp-list" id="ikp-list" role="listbox" aria-label="Tools"></ul>
      <div class="ikp-foot"><span><kbd>↑</kbd><kbd>↓</kbd> to move · <kbd>Enter</kbd> to open</span><span>Media · Data · VIN Lookup</span></div></div>`;
    document.body.appendChild(overlay);
    input = overlay.querySelector('.ikp-input'); list = overlay.querySelector('.ikp-list');
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closePalette(); });
    overlay.querySelector('.ikp-esc').addEventListener('click', closePalette);
    input.addEventListener('input', () => { sel = 0; draw(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); paintSel(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paintSel(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(items[sel]); }
      else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
      else if (e.key === 'Tab') { e.preventDefault(); overlay.querySelector('.ikp-esc').focus(); }
    });
    overlay.querySelector('.ikp-esc').addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); input.focus(); } });
  }
  function go(it) { if (!it) return; if (it.act) { closePalette(); it.act(); return; } location.href = it.u; }
  function paintSel() {
    list.querySelectorAll('.ikp-opt').forEach((el, i) => { el.setAttribute('aria-selected', String(i === sel)); if (i === sel) { input.setAttribute('aria-activedescendant', el.id); el.scrollIntoView({ block: 'nearest' }); } });
  }
  async function draw() {
    const q = input.value.trim();
    if (!tools) { list.innerHTML = '<li class="ikp-skel" aria-hidden="true"></li><li class="ikp-skel" aria-hidden="true"></li><li class="ikp-skel" aria-hidden="true"></li>'; await loadIndex(); if (!overlay || overlay.hidden) return; }
    let html = ''; items = [];
    const add = (sec, arr) => { if (!arr.length) return; html += `<li class="ikp-sec" role="presentation">${esc(sec)}</li>`; for (const it of arr) { const i = items.length; items.push(it); html += `<li class="ikp-opt" role="option" id="ikp-o${i}" data-i="${i}" aria-selected="false"><span><b>${esc(it.t)}</b><span class="ikp-d">${esc(it.d || '')}</span></span><span class="ikp-g">${esc(it.g || '')}</span></li>`; } };
    if (!q) {
      const jobs = (await listJobs()).slice(0, 3);
      add('Recent', jobs.map((j) => ({ t: j.tool, d: (j.files[0] ? j.files[0].name + (j.files.length > 1 ? ` +${j.files.length - 1} more` : '') : '') + ' · ' + ago(j.at), g: j.app, u: j.url })));
      const pick = ['/inkwellmedia/?recipe=etsy', '/compress-image/', '/compress-video/', '/data/workbench/', '/data/csv-to-excel/', '/VINLookup/'];
      add('Popular', pick.map((u) => (tools || []).find((t) => t.u === u)).filter(Boolean));
    } else add('Tools', search(q));
    list.innerHTML = html || `<li class="ikp-empty">No tool matches “${esc(q)}”. Try fewer words, like “video” or “csv”.</li>`;
    list.querySelectorAll('.ikp-opt').forEach((el) => {
      el.addEventListener('mousemove', () => { const i = +el.dataset.i; if (i !== sel) { sel = i; paintSel(); } });
      el.addEventListener('click', () => go(items[+el.dataset.i]));
    });
    sel = Math.min(sel, Math.max(0, items.length - 1)); paintSel();
  }
  function openPalette() {
    buildPalette(); lastFocus = document.activeElement;
    overlay.hidden = false; input.value = ''; sel = 0; draw(); input.focus();
    document.documentElement.style.overflow = 'hidden';
  }
  function closePalette() { if (!overlay || overlay.hidden) return; overlay.hidden = true; document.documentElement.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  if (cfg.hotkey) document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); overlay && !overlay.hidden ? closePalette() : openPalette(); }
  });
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  function mountTrigger(el, label) {
    if (!el) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ikp-trigger';
    b.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>${esc(label || 'Find a tool')}</span>${cfg.hotkey ? `<span class="ikp-kbd" aria-hidden="true">${isMac ? '⌘' : 'Ctrl'} K</span>` : ''}`;
    b.setAttribute('aria-keyshortcuts', cfg.hotkey ? (isMac ? 'Meta+K' : 'Control+K') : '');
    b.addEventListener('click', openPalette);
    el.appendChild(b); return b;
  }
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-ik-palette]'); if (t) { e.preventDefault(); openPalette(); } });

  // Pages can ask for pieces with attributes (no page script needed): data-ikp="trigger" | "meter" | "recent"
  function autoMount() {
    document.querySelectorAll('[data-ikp]').forEach((el) => {
      if (el.dataset.ikpDone) return; el.dataset.ikpDone = '1';
      const kind = el.dataset.ikp;
      if (kind === 'trigger') mountTrigger(el, el.dataset.label);
      else if (kind === 'meter') mountMeter(el, { what: el.dataset.what });
      else if (kind === 'recent') mountRecent(el, { app: el.dataset.app || '', limit: +el.dataset.limit || 4, headingLevel: +el.dataset.level || 2 });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMount); else autoMount();

  window.InkwellPlus = { recordJob, askFeedback: (job) => showFeedback(job || {}, ((job && job.app) || '') + '|' + ((job && job.tool) || '')), listJobs, clearJobs, mountRecent, mountMeter, mountTrigger, openPalette, closePalette, sent, problemHelp, browserInfo, canSaveToFolder, saveToFolder, filesFromDrop, pickFolder, canPickFolder, acceptsFile, warmChip, _search: (q) => loadIndex().then(() => search(q)) };
})();
