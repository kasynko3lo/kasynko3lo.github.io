// ASTRA ADMIN PRO — warstwa graficzna i dodatkowe funkcje panelu.
// Ładuj w admin.html PRZED admin.js:  <script src="admin-pro.js"></script>
// Nadpisuje zakładki: Centrum, Pokoje, Ekonomia, Podejrzane, Ogłoszenie i dodaje: Narzędzia.
// Korzysta z globalnych helperów strony: $, sb, rpc, esc, toast, fdate, errMsg.
(() => {
'use strict';
const fmt = n => Number(n || 0).toLocaleString('pl-PL');
const sgn = n => (Number(n) > 0 ? '+' : '') + fmt(n);
const timers = {};
let ctx = { go: () => {}, tab: () => '', me: null };
let centerAuto = false;
const stop = () => Object.values(timers).forEach(clearInterval);
const alive = id => !!document.getElementById(id);
const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const ago = d => {
  const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'przed chwilą';
  if (s < 3600) return Math.floor(s / 60) + ' min temu';
  if (s < 86400) return Math.floor(s / 3600) + ' godz. temu';
  return Math.floor(s / 86400) + ' dn. temu';
};
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const av = n => '<span class="pa-av" style="background:hsl(' + hue(n) + ' 45% 28%);border-color:hsl(' + hue(n) + ' 55% 45%)">' + esc(String(n || '?').slice(0, 2).toUpperCase()) + '</span>';
const COL = ['rgb(var(--pa-rgb))', '#4cc9f0', '#f6c453', '#ff5d73', '#b388ff'];

// ---------- motyw: kolor akcentu z istniejących styli strony ----------
function theme() {
  let rgb = [31, 230, 90];
  try {
    const k = document.createElement('span'); k.className = 'admin-kicker';
    k.style.cssText = 'position:absolute;visibility:hidden'; document.body.appendChild(k);
    const m = getComputedStyle(k).color.match(/\d+(\.\d+)?/g); k.remove();
    if (m && m.length >= 3) rgb = m.slice(0, 3).map(x => Math.round(Number(x)));
  } catch (_) {}
  document.documentElement.style.setProperty('--pa-rgb', rgb.join(','));
}

const CSS = `
:root{--pa-rgb:31,230,90}
#view{--pa:rgb(var(--pa-rgb))}
/* poprawka: strona rozciąga każdy input — przywracamy normalne checkboxy */
#view input[type=checkbox]{width:18px!important;height:18px!important;min-height:0!important;padding:0!important;margin:0!important;flex:none;accent-color:rgb(var(--pa-rgb));cursor:pointer}
#view .ap-check,#view label.ap-check{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:8px!important;justify-content:flex-start!important;width:auto!important}
.pa-card{position:relative;padding:20px;border-radius:18px;background:linear-gradient(155deg,rgba(var(--pa-rgb),.09),rgba(255,255,255,.02) 55%);border:1px solid rgba(var(--pa-rgb),.17);box-shadow:0 12px 34px rgba(0,0,0,.28);min-width:0}
.pa-card-h{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
.pa-k{font-size:.66rem;letter-spacing:.16em;text-transform:uppercase;color:var(--pa);font-weight:800}
.pa-card h3{margin:2px 0 0;font-size:1.08rem}
.pa-sub{margin:4px 0 0;opacity:.6;font-size:.82rem}
.pa-ic{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:rgba(var(--pa-rgb),.12);border:1px solid rgba(var(--pa-rgb),.28);flex:none;font-size:1.05rem}
.pa-grid{display:grid;gap:16px;margin-bottom:16px}
.pa-g6{grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}
.pa-g2{grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))}
.pa-g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.pa-main{grid-template-columns:minmax(0,2fr) minmax(280px,1fr)}
@media(max-width:980px){.pa-main{grid-template-columns:1fr}}
/* hero */
.pa-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;padding:18px 22px;margin-bottom:16px;border-radius:18px;background:linear-gradient(120deg,rgba(var(--pa-rgb),.16),rgba(var(--pa-rgb),.03));border:1px solid rgba(var(--pa-rgb),.25)}
.pa-hero h2{margin:0;font-size:1.35rem}.pa-hero p{margin:3px 0 0;opacity:.65;font-size:.88rem}
.pa-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pa-pill{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:.76rem;font-weight:700;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
.pa-pill i{width:8px;height:8px;border-radius:50%;background:#888}
.pa-pill.ok{border-color:rgba(var(--pa-rgb),.4)}.pa-pill.ok i{background:var(--pa);box-shadow:0 0 8px var(--pa)}
.pa-pill.warn{border-color:rgba(246,196,83,.5)}.pa-pill.warn i{background:#f6c453}
.pa-pill.bad{border-color:rgba(255,93,115,.55)}.pa-pill.bad i{background:#ff5d73;box-shadow:0 0 8px #ff5d73}
.pa-live i{animation:paPulse 1.6s infinite}@keyframes paPulse{50%{opacity:.25}}
/* kpi */
.pa-kpi{display:flex;flex-direction:column;gap:3px;padding:16px;text-align:left;font:inherit;color:inherit;cursor:default;transition:transform .18s,border-color .18s,box-shadow .18s}
.pa-kpi[data-jump]{cursor:pointer}
.pa-kpi[data-jump]:hover{transform:translateY(-3px);border-color:rgba(var(--pa-rgb),.55);box-shadow:0 16px 36px rgba(0,0,0,.35),0 0 0 1px rgba(var(--pa-rgb),.2)}
.pa-kpi-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px}
.pa-kpi span.l{font-size:.72rem;letter-spacing:.07em;text-transform:uppercase;opacity:.65}
.pa-kpi strong{font-size:1.85rem;line-height:1.1;font-variant-numeric:tabular-nums}
.pa-kpi small{opacity:.6;font-size:.78rem}
.pa-kpi.bad{border-color:rgba(255,93,115,.5)}.pa-kpi.warn{border-color:rgba(246,196,83,.5)}
.pa-spark{width:84px;height:30px}
.up{color:var(--pa)}.down{color:#ff5d73}
/* wykresy */
.pa-chart{position:relative}
.pa-svg{width:100%;height:auto;display:block;overflow:visible}
.pa-svg text{fill:rgba(255,255,255,.5);font-size:10px}
.pa-gl{stroke:rgba(255,255,255,.07);stroke-width:1}
.pa-cur{stroke:rgba(255,255,255,.3);stroke-width:1;stroke-dasharray:3 3}
.pa-tip{position:absolute;top:6px;pointer-events:none;opacity:0;transition:opacity .12s;padding:9px 12px;border-radius:11px;background:rgba(8,14,10,.94);border:1px solid rgba(var(--pa-rgb),.4);font-size:.78rem;white-space:nowrap;z-index:5;box-shadow:0 8px 24px rgba(0,0,0,.5)}
.pa-tip b{display:block;margin-bottom:4px}.pa-tip div{display:flex;align-items:center;gap:7px}
.pa-tip i,.pa-lg i{width:9px;height:9px;border-radius:3px;display:inline-block}
.pa-lgs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.pa-lg{display:inline-flex;align-items:center;gap:7px;padding:5px 11px;border-radius:99px;border:1px solid rgba(255,255,255,.12);background:transparent;color:inherit;font:inherit;font-size:.76rem;cursor:pointer}
.pa-lg.off{opacity:.38;text-decoration:line-through}
.pa-donut{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.pa-donut svg{width:150px;height:150px;flex:none}
.pa-dn{font-size:20px;font-weight:800;fill:#fff!important;font-size:19px}.pa-ds{font-size:7.5px}
.pa-legend{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;font-size:.84rem;flex:1;min-width:140px}
.pa-legend li{display:flex;align-items:center;gap:8px}.pa-legend i{width:10px;height:10px;border-radius:3px}.pa-legend b{margin-left:auto}
/* seg / przełączniki */
#view .pa-seg{display:inline-flex;flex-wrap:wrap;gap:3px;padding:4px;border-radius:13px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.08)}
#view .pa-seg button{padding:7px 13px;border-radius:9px;border:0;background:transparent;color:inherit;cursor:pointer;font:inherit;font-size:.8rem;opacity:.75}
#view .pa-seg button.on{background:rgba(var(--pa-rgb),.22);opacity:1;box-shadow:inset 0 0 0 1px rgba(var(--pa-rgb),.55)}
#view .pa-seg button:hover{opacity:1}
#view .pa-switch{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:11px!important;cursor:pointer;position:relative;width:auto!important}
#view .pa-switch input{position:absolute!important;opacity:0!important;width:0!important;height:0!important;margin:0!important}
.pa-track{width:44px;height:25px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;transition:.2s;flex:none;border:1px solid rgba(255,255,255,.12)}
.pa-track i{position:absolute;top:2px;left:2px;width:19px;height:19px;border-radius:50%;background:#fff;transition:.2s;box-shadow:0 2px 6px rgba(0,0,0,.4)}
#view .pa-switch input:checked+.pa-track{background:rgba(var(--pa-rgb),.85);border-color:var(--pa)}
#view .pa-switch input:checked+.pa-track i{left:21px}
#view .pa-switch input:focus-visible+.pa-track{outline:2px solid var(--pa);outline-offset:2px}
.pa-sw-t{font-size:.88rem;font-weight:600}
/* listy */
.pa-list{display:flex;flex-direction:column}
.pa-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid rgba(255,255,255,.06)}
.pa-row:first-child{border-top:0}
.pa-row .g{flex:1;min-width:0}.pa-row .g b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pa-row small{opacity:.6;font-size:.76rem}
.pa-av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:.72rem;font-weight:800;border:1px solid;flex:none}
.pa-medal{width:26px;text-align:center;font-size:1.05rem;flex:none;opacity:.8}
.pa-feed-i{display:flex;gap:12px;padding:9px 0;position:relative}
.pa-feed-i:not(:last-child)::before{content:"";position:absolute;left:14px;top:34px;bottom:-6px;width:1px;background:rgba(255,255,255,.1)}
.pa-feed-i .d{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--pa-rgb),.14);border:1px solid rgba(var(--pa-rgb),.35);font-size:.8rem;flex:none}
.pa-qa{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#view .pa-qa button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:13px;border-radius:13px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);color:inherit;font:inherit;cursor:pointer;text-align:left;transition:.15s}
#view .pa-qa button:hover{border-color:rgba(var(--pa-rgb),.55);background:rgba(var(--pa-rgb),.1);transform:translateY(-2px)}
.pa-qa b{font-size:.88rem}.pa-qa small{opacity:.6;font-size:.72rem}
.pa-alert{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border-radius:13px;margin-bottom:10px;background:rgba(246,196,83,.1);border:1px solid rgba(246,196,83,.45)}
.pa-alert.bad{background:rgba(255,93,115,.1);border-color:rgba(255,93,115,.5)}
.pa-alert.ok{background:rgba(var(--pa-rgb),.08);border-color:rgba(var(--pa-rgb),.35)}
/* pasek diverging */
.pa-div{display:grid;grid-template-columns:110px 1fr 90px;gap:10px;align-items:center;margin:9px 0;font-size:.86rem}
.pa-div .t{height:12px;border-radius:7px;background:rgba(255,255,255,.07);position:relative;overflow:hidden}
.pa-div .t::after{content:"";position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(255,255,255,.25)}
.pa-div .t i{position:absolute;top:0;bottom:0;border-radius:7px}
.pa-div b{text-align:right;font-variant-numeric:tabular-nums}
.pa-prog{height:7px;border-radius:5px;background:rgba(255,255,255,.08);overflow:hidden;min-width:70px}
.pa-prog i{display:block;height:100%;border-radius:5px;background:var(--pa)}
.pa-prog.bad i{background:#ff5d73}.pa-prog.warn i{background:#f6c453}
/* tabele */
.pa-tw{overflow-x:auto;border-radius:12px}
.pa-t{width:100%;border-collapse:collapse;font-size:.86rem}
.pa-t th{text-align:left;font-size:.68rem;letter-spacing:.09em;text-transform:uppercase;opacity:.55;padding:9px 10px;font-weight:700;white-space:nowrap}
.pa-t td{padding:11px 10px;border-top:1px solid rgba(255,255,255,.06);vertical-align:middle}
.pa-t tbody tr:hover{background:rgba(var(--pa-rgb),.05)}
.pa-t tr.stuck{background:rgba(255,93,115,.07)}
.pa-code{font-family:ui-monospace,Consolas,monospace;padding:3px 8px;border-radius:7px;background:rgba(255,255,255,.08);font-size:.8rem;font-weight:700}
.pa-st{display:inline-block;padding:3px 10px;border-radius:99px;font-size:.68rem;font-weight:800;letter-spacing:.05em;background:rgba(255,255,255,.1)}
.pa-st.waiting{background:rgba(246,196,83,.2);color:#f6c453}.pa-st.active{background:rgba(var(--pa-rgb),.2);color:var(--pa)}
.pa-st.cancelled{background:rgba(255,93,115,.18);color:#ff5d73}.pa-st.stuck{background:#ff5d73;color:#fff}
.pa-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;background:rgba(255,255,255,.07);font-size:.76rem;margin:2px 3px 2px 0}
.pa-chip.left{opacity:.45;text-decoration:line-through}
.pa-bar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:14px}
.pa-empty{text-align:center;padding:30px 10px;opacity:.75}.pa-empty .e{font-size:2rem;display:block;margin-bottom:6px}
#view .pa-in{width:100%;padding:11px 13px;border-radius:11px}
#view .pa-in-s{padding:8px 12px;border-radius:10px;min-width:170px}
/* ogłoszenie */
.pa-ann-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}
@media(max-width:900px){.pa-ann-layout{grid-template-columns:1fr}}
.pa-field{display:flex;flex-direction:column;gap:7px;margin-bottom:16px}
.pa-field>label,.pa-field>span.lb{font-size:.74rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.7}
.pa-ring{width:30px;height:30px}.pa-ring circle{fill:none;stroke-width:3}
.pa-tpls{display:flex;flex-wrap:wrap;gap:7px}
#view .pa-tpls button{padding:6px 11px;border-radius:99px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;font:inherit;font-size:.76rem;cursor:pointer}
#view .pa-tpls button:hover{border-color:var(--pa);background:rgba(var(--pa-rgb),.12)}
.pa-mock{border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.12);background:#070d09}
.pa-mock-bar{display:flex;align-items:center;gap:6px;padding:9px 12px;background:rgba(255,255,255,.05);font-size:.7rem;opacity:.8}
.pa-mock-bar i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.25)}
.pa-ann{display:flex;gap:10px;align-items:center;padding:11px 16px;font-size:.88rem;border-bottom:1px solid}
.pa-ann.info{background:rgba(76,201,240,.14);border-color:rgba(76,201,240,.5)}
.pa-ann.warn{background:rgba(246,196,83,.14);border-color:rgba(246,196,83,.55)}
.pa-ann.danger{background:rgba(255,93,115,.16);border-color:rgba(255,93,115,.6)}
.pa-ann.off{opacity:.35;filter:grayscale(1)}
.pa-sk{padding:16px;display:grid;gap:10px}.pa-sk div{height:12px;border-radius:6px;background:rgba(255,255,255,.07)}
.pa-sk div:nth-child(2){width:70%}.pa-sk div:nth-child(3){width:45%}
.pa-note{font-size:.76rem;opacity:.55;margin-top:10px}
.pa-tool{display:flex;flex-direction:column;gap:12px}
.pa-kbd{display:inline-block;padding:2px 8px;border-radius:7px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);font-family:ui-monospace,Consolas,monospace;font-size:.76rem}
body.pa-compact .pa-card{padding:13px}body.pa-compact .pa-grid{gap:10px}body.pa-compact .pa-t td{padding:6px 10px}
@media(prefers-reduced-motion:reduce){.pa-live i{animation:none}}
`;
function injectCss() {
  theme();
  if (document.getElementById('paCss')) return;
  const s = document.createElement('style'); s.id = 'paCss'; s.textContent = CSS; document.head.appendChild(s);
  try { if (localStorage.getItem('pa-compact') === '1') document.body.classList.add('pa-compact'); } catch (_) {}
}

// ---------- wykresy SVG ----------
let seq = 0;
const smooth = (pts, lo, hi) => {
  const c = v => Math.min(hi, Math.max(lo, v));
  let d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ',' + c(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' +
      (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ',' + c(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
  }
  return d;
};
function lineChart(host, labels, series, o = {}) {
  if (!host) return;
  const id = 'pc' + (++seq), hidden = new Set();
  const W = 640, H = o.h || 240, L = 38, R = 14, T = 14, B = 26, iw = W - L - R, ih = H - T - B, base = T + ih;
  const draw = () => {
    const vis = series.filter((_, i) => !hidden.has(i));
    const max = Math.max(1, ...vis.flatMap(s => s.values.map(Number)));
    let nice = Math.pow(10, Math.floor(Math.log10(max))); const f = max / nice;
    nice *= f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10; if (nice < 4) nice = 4;
    const n = labels.length, x = i => L + (n < 2 ? iw / 2 : i * iw / (n - 1)), y = v => T + ih - Math.min(1, v / nice) * ih;
    let g = '', defs = '', body = '';
    for (let k = 0; k <= 4; k++) { const yy = T + ih - k * ih / 4; g += '<line class="pa-gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (L - 7) + '" y="' + (yy + 3) + '" text-anchor="end">' + fmt(Math.round(nice * k / 4)) + '</text>'; }
    const step = Math.ceil(n / 8);
    labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += '<text x="' + x(i) + '" y="' + (H - 7) + '" text-anchor="middle">' + esc(l) + '</text>'; });
    series.forEach((s, i) => {
      if (hidden.has(i) || !n) return;
      const pts = s.values.map((v, j) => [x(j), y(Number(v))]);
      const d = n < 2 ? 'M' + pts[0][0] + ',' + pts[0][1] : smooth(pts, T, base);
      defs += '<linearGradient id="g' + id + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:' + s.color + ';stop-opacity:.34"/><stop offset="1" style="stop-color:' + s.color + ';stop-opacity:0"/></linearGradient>';
      body += '<path d="' + d + ' L' + x(n - 1) + ',' + base + ' L' + x(0) + ',' + base + ' Z" fill="url(#g' + id + i + ')"/><path d="' + d + '" fill="none" stroke-width="2.2" stroke-linecap="round" style="stroke:' + s.color + '"/>';
      if (n <= 16) pts.forEach(p => body += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.6" style="fill:' + s.color + '"/>');
    });
    const cds = series.map((s, i) => hidden.has(i) ? '' : '<circle class="pa-cd" data-i="' + i + '" r="5" style="fill:' + s.color + ';stroke:#000;stroke-width:1.5;opacity:0"/>').join('');
    host.innerHTML = '<div class="pa-lgs">' + series.map((s, i) => '<button type="button" class="pa-lg ' + (hidden.has(i) ? 'off' : '') + '" data-lg="' + i + '"><i style="background:' + s.color + '"></i>' + esc(s.name) + '</button>').join('') + '</div>' +
      '<div class="pa-chart"><svg class="pa-svg" viewBox="0 0 ' + W + ' ' + H + '"><defs>' + defs + '</defs>' + g + body + '<line class="pa-cur" y1="' + T + '" y2="' + base + '" style="opacity:0"/>' + cds + '</svg><div class="pa-tip"></div></div>';
    host.querySelectorAll('[data-lg]').forEach(b => b.onclick = () => { const i = +b.dataset.lg; hidden.has(i) ? hidden.delete(i) : hidden.add(i); draw(); });
    const svg = host.querySelector('svg'), tip = host.querySelector('.pa-tip'), cur = host.querySelector('.pa-cur');
    svg.onmousemove = e => {
      const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
      const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / iw * (n - 1))));
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.style.opacity = 1;
      svg.querySelectorAll('.pa-cd').forEach(c => { const s = series[+c.dataset.i]; c.setAttribute('cx', x(i)); c.setAttribute('cy', y(Number(s.values[i]))); c.style.opacity = 1; });
      tip.innerHTML = '<b>' + esc(labels[i]) + '</b>' + series.map((s, k) => hidden.has(k) ? '' : '<div><i style="background:' + s.color + '"></i>' + esc(s.name) + ': <b style="display:inline">' + fmt(s.values[i]) + '</b></div>').join('');
      const left = x(i) / W * r.width; tip.style.opacity = 1;
      tip.style.left = (left > r.width * .65 ? left - tip.offsetWidth - 14 : left + 14) + 'px';
    };
    svg.onmouseleave = () => { tip.style.opacity = 0; cur.style.opacity = 0; svg.querySelectorAll('.pa-cd').forEach(c => c.style.opacity = 0); };
  };
  draw();
}
function donut(segs, top, sub) {
  const total = segs.reduce((s, x) => s + x.v, 0) || 1, r = 42, C = 2 * Math.PI * r; let off = 0;
  const arcs = segs.filter(s => s.v > 0).map(s => {
    const len = s.v / total * C, vis = Math.max(0, len - 2);
    const a = '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke-width="14" style="stroke:' + s.c + '" stroke-dasharray="' + vis + ' ' + (C - vis) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 60 60)"><title>' + esc(s.l) + ': ' + fmt(s.v) + '</title></circle>';
    off += len; return a;
  }).join('');
  return '<div class="pa-donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="42" fill="none" stroke-width="14" style="stroke:rgba(255,255,255,.07)"/>' + arcs +
    '<text x="60" y="61" text-anchor="middle" class="pa-dn">' + esc(top) + '</text><text x="60" y="73" text-anchor="middle" class="pa-ds">' + esc(sub) + '</text></svg>' +
    '<ul class="pa-legend">' + segs.map(s => '<li><i style="background:' + s.c + '"></i>' + esc(s.l) + '<b>' + fmt(s.v) + '</b></li>').join('') + '</ul></div>';
}
function spark(vals, color) {
  vals = vals.map(Number); if (vals.length < 2) return '';
  const W = 84, H = 30, max = Math.max(1, ...vals);
  const pts = vals.map((v, i) => [i * W / (vals.length - 1), H - 3 - v / max * (H - 8)]);
  const d = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L');
  return '<svg class="pa-spark" viewBox="0 0 ' + W + ' ' + H + '"><path d="' + d + ' L' + W + ',' + H + ' L0,' + H + ' Z" style="fill:' + color + ';opacity:.15"/><path d="' + d + '" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="stroke:' + color + '"/></svg>';
}
function kpi(o) {
  const t = o.jump ? 'button' : 'div';
  return '<' + t + ' class="pa-card pa-kpi ' + (o.tone || '') + '"' + (o.jump ? ' data-jump="' + o.jump + '"' : '') + '><div class="pa-kpi-top"><span class="pa-ic">' + o.icon + '</span>' + (o.spark ? spark(o.spark, COL[0]) : '') + '</div>' +
    '<span class="l">' + esc(o.label) + '</span><strong' + (o.count != null ? ' data-count="' + o.count + '"' : '') + '>' + (o.html != null ? o.html : fmt(o.count)) + '</strong><small>' + (o.sub || '') + '</small></' + t + '>';
}
function countUp(root) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = Number(el.dataset.count); if (!isFinite(to) || reduced() || to === 0) return;
    const t0 = performance.now(), dur = 700;
    const tick = t => { const p = Math.min(1, (t - t0) / dur); el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
}
function wire(root) {
  root.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => ctx.go(b.dataset.jump));
  root.querySelectorAll('[data-find]').forEach(b => b.onclick = () => {
    ctx.go('users'); const q = $('#q'); if (q) { q.value = b.dataset.find; q.dispatchEvent(new Event('input')); }
  });
  root.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => { const m = document.querySelector('#tb [data-ac]'); m ? m.click() : toast('Moduł Misji nie jest załadowany.', 1); });
  root.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true })));
}
const head = (k, title, sub, icon, right) => '<div class="pa-card-h"><div><span class="pa-k">' + k + '</span><h3>' + title + '</h3>' + (sub ? '<p class="pa-sub">' + sub + '</p>' : '') + '</div>' + (right || '<span class="pa-ic">' + icon + '</span>') + '</div>';
const ACT = { close_room: ['🚪', 'Zamknięto pokój'], announcement: ['📣', 'Zmieniono ogłoszenie'], note_add: ['📝', 'Dodano notatkę'], note_delete: ['🗑', 'Usunięto notatkę'] };

// ---------- CENTRUM ----------
async function center() {
  const [ov, an, mt, lg, nu] = await Promise.allSettled([
    rpc('admin_plus_overview'), rpc('get_announcement'),
    sb.from('app_settings').select('value').eq('key', 'maintenance').single(),
    sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(8),
    sb.from('profiles').select('id,username,balance,created_at').order('created_at', { ascending: false }).limit(6)
  ]);
  if (ov.status === 'rejected') throw ov.reason;
  const o = ov.value, c = o.casino_24h || {}, ann = an.status === 'fulfilled' ? an.value : null;
  const maint = mt.status === 'fulfilled' && mt.value.data && !!mt.value.data.value;
  const logs = lg.status === 'fulfilled' ? (lg.value.data || []) : [];
  const fresh = nu.status === 'fulfilled' ? (nu.value.data || []) : [];
  const sig = o.signups || [], dly = o.daily || [];
  const hr = new Date().getHours(), greet = hr < 5 ? 'Dobranoc' : hr < 12 ? 'Dzień dobry' : hr < 18 ? 'Miłego popołudnia' : 'Dobry wieczór';
  const normal = Math.max(0, o.users - o.banned - o.admins - o.vip);

  $('#view').innerHTML =
    '<section class="pa-hero"><div><h2>' + greet + ' 👋</h2><p>' + new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · dane z bazy na żywo</p></div>' +
    '<div class="pa-pills"><span class="pa-pill ' + (maint ? 'bad' : 'ok') + '"><i></i>' + (maint ? 'Przerwa techniczna WŁĄCZONA' : 'Gra dostępna') + '</span>' +
    '<span class="pa-pill ' + (ann && ann.active ? 'warn' : '') + '"><i></i>' + (ann && ann.active ? 'Ogłoszenie aktywne' : 'Brak ogłoszenia') + '</span>' +
    '<label class="pa-switch"><input type="checkbox" id="cAuto"' + (centerAuto ? ' checked' : '') + '><span class="pa-track"><i></i></span><span class="pa-sw-t">Auto 30 s</span></label></div></section>' +
    (o.rooms_stuck > 0 ? '<div class="pa-alert bad"><span>⚠ Zawieszone pokoje: <b>' + o.rooms_stuck + '</b> — gracze mogą mieć zablokowane stawki.</span><button class="btn sm" data-jump="rooms">Napraw</button></div>' : '') +
    (o.reports_new > 0 ? '<div class="pa-alert"><span>✉ Nowe zgłoszenia bez odpowiedzi: <b>' + o.reports_new + '</b></span><button class="btn sm" data-jump="reports">Obsłuż</button></div>' : '') +
    (!o.rooms_stuck && !o.reports_new ? '<div class="pa-alert ok"><span>✔ Wszystko w porządku — brak zawieszonych pokoi i nowych zgłoszeń.</span></div>' : '') +
    '<div class="pa-grid pa-g6">' +
      kpi({ icon: '♙', label: 'Użytkownicy', count: o.users, sub: '<span class="up">+' + fmt(o.new_24h) + '</span> dziś · +' + fmt(o.new_7d) + ' / 7 dni', jump: 'users', spark: sig.map(r => r.n) }) +
      kpi({ icon: '⚔', label: 'Gry (24 h)', count: o.games_24h, sub: fmt(o.games_total) + ' zakończonych łącznie', jump: 'games', spark: dly.map(r => r.games) }) +
      kpi({ icon: '▣', label: 'Pokoje', html: fmt(o.rooms_active) + ' <span style="opacity:.5;font-size:1rem">/ ' + fmt(o.rooms_waiting) + '</span>', sub: 'W grze / oczekujące', jump: 'rooms', tone: o.rooms_stuck ? 'bad' : '' }) +
      kpi({ icon: '💰', label: 'Suma sald', count: o.balance_sum, sub: 'Średnio ' + fmt(o.balance_avg) + ' / konto', jump: 'economy' }) +
      kpi({ icon: '🎰', label: 'Kasyno 24 h', count: c.rounds, sub: 'Wynik graczy: <b class="' + (Number(c.profit) > 0 ? 'down' : 'up') + '">' + sgn(c.profit) + '</b>', jump: 'economy' }) +
      kpi({ icon: '✉', label: 'Otwarte zgłoszenia', count: o.reports_open, sub: fmt(o.reports_new) + ' nowych', jump: 'reports', tone: o.reports_new ? 'warn' : '' }) +
    '</div>' +
    '<div class="pa-grid pa-main"><section class="pa-card">' + head('TREND', 'Aktywność społeczności', 'Najedź na wykres, aby zobaczyć szczegóły', '', '<div class="pa-seg" id="cRange"><button data-r="7">7 dni</button><button data-r="14" class="on">14 dni</button></div>') + '<div id="cChart"></div></section>' +
      '<section class="pa-card">' + head('STRUKTURA', 'Konta', 'Podział użytkowników', '👥') + donut([
        { l: 'Zwykłe', v: normal, c: COL[0] }, { l: 'VIP', v: o.vip, c: COL[2] }, { l: 'Administratorzy', v: o.admins, c: COL[1] }, { l: 'Zablokowane', v: o.banned, c: COL[3] }], fmt(o.users), 'kont') + '</section></div>' +
    '<div class="pa-grid pa-g3">' +
      '<section class="pa-card">' + head('DZIENNIK', 'Ostatnie działania', '', '📜') + (logs.length ? '<div>' + logs.map(l => { const a = ACT[l.action] || ['•', l.action]; return '<div class="pa-feed-i"><span class="d">' + a[0] + '</span><div><b style="font-size:.86rem">' + esc(a[1]) + '</b><br><small class="mut">' + esc(l.target_type || '') + ' · ' + ago(l.created_at) + '</small></div></div>'; }).join('') + '</div>' : '<p class="mut">Brak wpisów.</p>') + '<button class="btn sm ghost" data-jump="logs" style="margin-top:8px">Cały dziennik →</button></section>' +
      '<section class="pa-card">' + head('NOWI', 'Najnowsi gracze', '', '✨') + (fresh.length ? '<div class="pa-list">' + fresh.map(u => '<div class="pa-row">' + av(u.username) + '<div class="g"><b>' + esc(u.username) + '</b><small>dołączył ' + ago(u.created_at) + ' · ' + fmt(u.balance) + ' PLN</small></div><button class="btn sm ghost" data-find="' + esc(u.username) + '">Profil</button></div>').join('') + '</div>' : '<p class="mut">Brak danych.</p>') + '</section>' +
      '<section class="pa-card">' + head('SKRÓTY', 'Szybkie akcje', '', '⚡') + '<div class="pa-qa">' +
        '<button data-jump="announcement">📣<b>Ogłoszenie</b><small>Pasek dla graczy</small></button><button data-jump="tools">🧰<b>Narzędzia</b><small>Bonus, przerwa, raport</small></button>' +
        '<button data-ac="1">🎯<b>Misje</b><small>Edycja i podgląd</small></button><button data-cmd="1">⌘<b>Szukaj</b><small>Ctrl + K</small></button></div></section></div>';

  const host = $('#cChart'); let range = 14;
  const labels = r => sig.slice(-r).map(x => x.d.slice(8) + '.' + x.d.slice(5, 7));
  const paint = () => lineChart(host, labels(range), [
    { name: 'Rejestracje', color: COL[0], values: sig.slice(-range).map(r => r.n) },
    { name: 'Gry', color: COL[1], values: dly.slice(-range).map(r => r.games) },
    { name: 'Aktywni gracze', color: COL[2], values: dly.slice(-range).map(r => r.players) }]);
  paint();
  $('#cRange').querySelectorAll('button').forEach(b => b.onclick = () => { range = +b.dataset.r; $('#cRange').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); paint(); });
  wire($('#view')); countUp($('#view'));
  clearInterval(timers.center);
  const start = () => { clearInterval(timers.center); if (centerAuto) timers.center = setInterval(() => { if (ctx.tab() !== 'center' || !alive('cAuto')) return clearInterval(timers.center); center().catch(() => {}); }, 30000); };
  $('#cAuto').onchange = e => { centerAuto = e.target.checked; start(); };
  start();
}

// ---------- EKONOMIA ----------
async function economy() {
  const e = await rpc('admin_plus_economy');
  const per = (e.per_game || []).slice(), fl = e.floe || {};
  const totProfit = per.reduce((s, r) => s + Number(r.profit), 0), totRounds = per.reduce((s, r) => s + Number(r.rounds), 0);
  const casino = -totProfit, rtp = Number(fl.wagered) ? Number(fl.paid) / Number(fl.wagered) * 100 : 0;
  const maxAbs = Math.max(1, ...per.map(r => Math.abs(Number(r.profit))));
  const bk = e.buckets || [];
  const medal = i => ['🥇', '🥈', '🥉'][i] || (i + 1) + '.';
  const board = (title, k, icon, rows, cls) => '<section class="pa-card">' + head(k, title, '', icon) + (rows.length ? '<div class="pa-list">' + rows.map((r, i) =>
    '<div class="pa-row"><span class="pa-medal">' + medal(i) + '</span>' + av(r.u) + '<div class="g"><b>' + esc(r.u) + '</b></div><b class="' + cls(r.v) + '">' + (cls(r.v) ? sgn(r.v) : fmt(r.v) + ' PLN') + '</b><button class="btn sm ghost" data-find="' + esc(r.u) + '">Profil</button></div>').join('') + '</div>' : '<p class="mut">Brak danych.</p>') + '</section>';

  $('#view').innerHTML =
    '<div class="pa-grid pa-g6">' +
      kpi({ icon: '🎰', label: 'Rundy w kasynie', count: totRounds, sub: 'Wszystkie gry łącznie' }) +
      kpi({ icon: casino >= 0 ? '📈' : '📉', label: 'Wynik kasyna', html: '<span class="' + (casino >= 0 ? 'up' : 'down') + '">' + sgn(casino) + '</span>', sub: casino >= 0 ? 'Kasyno jest do przodu' : 'Gracze są do przodu', tone: casino < 0 ? 'warn' : '' }) +
      kpi({ icon: '✈', label: 'Floe — obrót', count: Number(fl.wagered), sub: 'Rund: ' + fmt(fl.rounds) }) +
      kpi({ icon: '%', label: 'Floe — zwrot (RTP)', html: rtp ? rtp.toFixed(1) + '%' : '—', sub: 'Wypłacono ' + fmt(fl.paid), tone: rtp > 100 ? 'warn' : '' }) +
    '</div>' +
    '<div class="pa-grid pa-g2"><section class="pa-card">' + head('KASYNO', 'Wynik kasyna według gry', 'Zielony = kasyno zarabia, czerwony = gracze wygrywają', '📊') +
      (per.length ? [...per].sort((a, b) => Math.abs(b.profit) - Math.abs(a.profit)).map(r => {
        const v = -Number(r.profit), w = Math.abs(v) / maxAbs * 50;
        return '<div class="pa-div"><span>' + esc(r.game_type) + '</span><div class="t"><i style="' + (v >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w + '%;background:' + (v >= 0 ? 'var(--pa)' : '#ff5d73') + '"></i></div><b class="' + (v >= 0 ? 'up' : 'down') + '">' + sgn(v) + '</b></div>';
      }).join('') : '<p class="mut">Brak rund.</p>') + '</section>' +
    '<section class="pa-card">' + head('SALDA', 'Rozkład sald graczy', 'Ile kont mieści się w przedziałach', '👛') + donut(bk.map((b, i) => ({ l: b.l, v: Number(b.n), c: COL[i % COL.length] })), fmt(bk.reduce((s, b) => s + Number(b.n), 0)), 'kont') + '</section></div>' +
    '<section class="pa-card">' + head('SZCZEGÓŁY', 'Statystyki gier', '', '🧮') + '<div class="pa-tw"><table class="pa-t"><thead><tr><th>Gra</th><th>Rundy</th><th>Wygrane graczy</th><th style="min-width:130px">Win-rate</th><th>Wynik graczy</th><th>Na rundę</th></tr></thead><tbody>' +
      per.map(r => { const wr = r.rounds ? r.wins / r.rounds * 100 : 0; return '<tr><td><b>' + esc(r.game_type) + '</b></td><td>' + fmt(r.rounds) + '</td><td>' + fmt(r.wins) + '</td><td><div style="display:flex;align-items:center;gap:8px"><div class="pa-prog ' + (wr > 60 ? 'bad' : '') + '" style="flex:1"><i style="width:' + wr + '%"></i></div><small>' + wr.toFixed(1) + '%</small></div></td><td class="' + (r.profit >= 0 ? 'up' : 'down') + '"><b>' + sgn(r.profit) + '</b></td><td>' + (r.rounds ? (r.profit / r.rounds).toFixed(2) : '0') + '</td></tr>'; }).join('') +
    '</tbody></table></div></section>' +
    '<div class="pa-grid pa-g3">' + board('Najbogatsi', 'RANKING', '👑', e.top_balance || [], () => '') + board('Najwięksi wygrani', 'KASYNO', '🔥', e.top_profit || [], () => 'up') + board('Najwięksi przegrani', 'KASYNO', '💸', e.top_loss || [], () => 'down') + '</div>';
  wire($('#view')); countUp($('#view'));
}

// ---------- PODEJRZANE ----------
async function suspects() {
  const s = await rpc('admin_plus_suspects');
  const wr = s.winrate || [], pf = s.perfect || [], bw = s.bigwins || [];
  const total = wr.length + pf.length;
  $('#view').innerHTML =
    '<div class="pa-grid pa-g6">' + kpi({ icon: '🎯', label: 'Podejrzany win-rate', count: wr.length, sub: '≥ 80% przy min. 15 grach', tone: wr.length ? 'warn' : '' }) +
      kpi({ icon: '🤖', label: 'Perfekcyjne wyniki', count: pf.length, sub: 'Max punktów min. 3 razy', tone: pf.length ? 'warn' : '' }) +
      kpi({ icon: '💎', label: 'Duże wygrane (7 dni)', count: bw.length, sub: 'Top 15 rund' }) + '</div>' +
    '<p class="pa-note" style="margin:-4px 0 14px">To tylko sygnały do ręcznej weryfikacji — wysoki wynik nie oznacza oszustwa.</p>' +
    (!total ? '<div class="pa-card pa-empty"><span class="e">🛡️</span><b>Wszystko czysto</b><p class="mut">Brak graczy spełniających kryteria podejrzanej aktywności.</p></div>' : '') +
    '<div class="pa-grid pa-g2">' +
      '<section class="pa-card">' + head('WIN-RATE', 'Podejrzanie wysoka skuteczność', 'Min. 15 gier i ≥ 80% wygranych', '🎯') + (wr.length ? '<div class="pa-list">' + wr.map(r => { const p = r.w / r.g * 100, sev = p >= 90 ? 'bad' : 'warn';
        return '<div class="pa-row">' + av(r.u) + '<div class="g"><b>' + esc(r.u) + '</b><div class="pa-prog ' + sev + '" style="margin-top:6px"><i style="width:' + p + '%"></i></div></div><div style="text-align:right"><b>' + p.toFixed(0) + '%</b><br><small>' + fmt(r.w) + '/' + fmt(r.g) + '</small></div><span class="pa-st ' + (sev === 'bad' ? 'cancelled' : 'waiting') + '">' + (sev === 'bad' ? 'WYSOKIE' : 'ŚREDNIE') + '</span><button class="btn sm ghost" data-find="' + esc(r.u) + '">Sprawdź</button></div>'; }).join('') + '</div>' : '<p class="mut">Brak.</p>') + '</section>' +
      '<section class="pa-card">' + head('UMIEJĘTNOŚĆ', 'Perfekcyjne wyniki', 'Max punktów w grach umiejętnościowych', '🤖') + (pf.length ? '<div class="pa-list">' + pf.map(r => '<div class="pa-row">' + av(r.u) + '<div class="g"><b>' + esc(r.u) + '</b><small>' + fmt(r.n) + '× maksymalny wynik</small></div><span class="pa-st ' + (r.n >= 6 ? 'cancelled' : 'waiting') + '">' + (r.n >= 6 ? 'WYSOKIE' : 'ŚREDNIE') + '</span><button class="btn sm ghost" data-find="' + esc(r.u) + '">Sprawdź</button></div>').join('') + '</div>' : '<p class="mut">Brak.</p>') + '</section></div>' +
    '<section class="pa-card">' + head('KASYNO', 'Największe wygrane (7 dni)', '', '💎') + (bw.length ? '<div class="pa-tw"><table class="pa-t"><thead><tr><th>Gracz</th><th>Gra</th><th>Zysk</th><th>Kiedy</th><th></th></tr></thead><tbody>' + bw.map(r => '<tr><td><div style="display:flex;align-items:center;gap:9px">' + av(r.u) + '<b>' + esc(r.u) + '</b></div></td><td>' + esc(r.game_type) + '</td><td class="up"><b>' + sgn(r.profit) + '</b></td><td>' + ago(r.created_at) + '</td><td><button class="btn sm ghost" data-find="' + esc(r.u) + '">Profil</button></td></tr>').join('') + '</tbody></table></div>' : '<p class="mut">Brak danych.</p>') + '</section>';
  wire($('#view')); countUp($('#view'));
}

// ---------- POKOJE ----------
async function rooms() {
  clearInterval(timers.rooms);
  const st = { status: 'all', type: 'all', q: '' }, types = new Set();
  const PILLS = [['all', 'Wszystkie'], ['stuck', '⚠ Zawieszone'], ['waiting', 'Oczekujące'], ['active', 'W grze'], ['finished', 'Zakończone'], ['cancelled', 'Anulowane']];
  $('#view').innerHTML =
    '<div id="rmKpi" class="pa-grid pa-g6"></div>' +
    '<section class="pa-card"><div class="pa-bar"><div class="pa-seg" id="rmPills">' + PILLS.map(p => '<button data-s="' + p[0] + '"' + (p[0] === 'all' ? ' class="on"' : '') + '>' + p[1] + '</button>').join('') + '</div>' +
      '<div class="pa-pills"><select id="rmType" class="pa-in-s"><option value="all">Wszystkie gry</option></select><input id="rmQ" class="pa-in-s" placeholder="Kod lub nick…" autocomplete="off">' +
      '<label class="pa-switch"><input type="checkbox" id="rmAuto" checked><span class="pa-track"><i></i></span><span class="pa-sw-t">Auto 15 s</span></label>' +
      '<button class="btn sm ghost" id="rmRefresh">↻</button><button class="btn sm danger" id="rmStuck">Zamknij zawieszone</button></div></div>' +
      '<div class="pa-pills" style="margin-bottom:10px"><span class="pa-pill pa-live ok"><i></i>LIVE</span><small class="mut" id="rmStamp"></small></div><div id="apRooms" class="pa-tw"><p class="mut">Ładowanie…</p></div></section>';

  const load = async quiet => {
    if (!alive('apRooms')) return;
    try {
      const q = $('#rmQ').value.trim();
      const all = await rpc('admin_plus_rooms', { p_status: 'all', p_type: 'all', p_q: q }) || [];
      const list = st.status === 'all' ? all : (st.status === 'stuck' || st.status === 'finished' || st.status === 'cancelled' || all.length >= 150)
        ? (await rpc('admin_plus_rooms', { p_status: st.status, p_type: 'all', p_q: q }) || []) : all.filter(r => r.status === st.status);
      all.forEach(r => types.add(r.type));
      const ts = $('#rmType'), cur = st.type;
      ts.innerHTML = '<option value="all">Wszystkie gry</option>' + [...types].sort().map(t => '<option value="' + esc(t) + '"' + (t === cur ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
      const rows = st.type === 'all' ? list : list.filter(r => r.type === st.type);
      const n = k => all.filter(r => r.status === k).length, stuck = all.filter(r => r.stuck).length;
      $('#rmKpi').innerHTML = kpi({ icon: '🟢', label: 'W grze', count: n('active'), sub: 'Aktywne pojedynki' }) + kpi({ icon: '⏳', label: 'Oczekujące', count: n('waiting'), sub: 'Czekają na gracza' }) +
        kpi({ icon: '⚠', label: 'Zawieszone', count: stuck, sub: stuck ? 'Wymagają interwencji' : 'Brak problemów', tone: stuck ? 'bad' : '' }) + kpi({ icon: '🏁', label: 'Zakończone', count: n('finished'), sub: 'W ostatnich 150 pokojach' });
      countUp($('#rmKpi'));
      $('#rmStamp').textContent = 'Odświeżono ' + new Date().toLocaleTimeString('pl-PL') + ' · ' + rows.length + ' pokoi';
      $('#apRooms').innerHTML = rows.length ? '<table class="pa-t"><thead><tr><th>Kod</th><th>Gra</th><th>Status</th><th>Gracze</th><th>Stawka</th><th>Utworzono</th><th>Aktywność</th><th></th></tr></thead><tbody>' + rows.map(r => {
        const ps = r.players || [];
        return '<tr class="' + (r.stuck ? 'stuck' : '') + '"><td><span class="pa-code">' + esc(r.code) + '</span></td><td>' + esc(r.type) + (r.series > 1 ? ' <small class="mut">' + r.game_no + '/' + r.series + '</small>' : '') + '</td>' +
          '<td><span class="pa-st ' + esc(r.status) + '">' + ({ waiting: 'OCZEKUJE', active: 'W GRZE', finished: 'ZAKOŃCZONY', cancelled: 'ANULOWANY' }[r.status] || esc(r.status)) + '</span>' + (r.stuck ? ' <span class="pa-st stuck">ZAWIESZONY</span>' : '') + '</td>' +
          '<td>' + (ps.map(p => '<span class="pa-chip ' + (p.left ? 'left' : '') + '">' + esc(p.u) + '</span>').join('') || '<span class="mut">—</span>') + ' <small class="mut">' + ps.length + '/' + r.max + '</small></td>' +
          '<td><b>' + fmt(r.stake) + '</b></td><td><small>' + ago(r.created_at) + '</small></td><td><small>' + (r.touched_at ? ago(r.touched_at) : '—') + '</small></td>' +
          '<td>' + (r.status === 'waiting' || r.status === 'active' ? '<button class="btn sm danger" data-close="' + esc(r.id) + '" data-code="' + esc(r.code) + '" data-stake="' + Number(r.stake) + '">Zamknij</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="pa-empty"><span class="e">🕊️</span>Brak pokoi spełniających kryteria.</div>';
      $('#apRooms').querySelectorAll('[data-close]').forEach(b => b.onclick = async () => {
        if (!confirm('Zamknąć pokój ' + b.dataset.code + '?' + (Number(b.dataset.stake) > 0 ? ' Stawki zostaną zwrócone graczom.' : ''))) return;
        b.disabled = true;
        try { await rpc('admin_plus_close_game', { p_game: b.dataset.close, p_reason: 'Zamknięte przez admina' }); toast('Pokój zamknięty.'); load(); }
        catch (x) { b.disabled = false; toast(errMsg(x), 1); }
      });
    } catch (x) { if (!quiet) toast(errMsg(x), 1); }
  };
  $('#rmPills').querySelectorAll('button').forEach(b => b.onclick = () => { st.status = b.dataset.s; $('#rmPills').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); load(); });
  $('#rmType').onchange = e => { st.type = e.target.value; load(); };
  let t; $('#rmQ').oninput = () => { clearTimeout(t); t = setTimeout(load, 300); };
  $('#rmRefresh').onclick = () => load();
  $('#rmStuck').onclick = async e => {
    if (!confirm('Zamknąć WSZYSTKIE zawieszone pokoje i zwrócić stawki?')) return;
    const b = e.currentTarget; b.disabled = true;
    try { const n = await rpc('admin_plus_close_stuck'); toast('Zamknięto pokoi: ' + fmt(n) + '.'); await load(); } catch (x) { toast(errMsg(x), 1); }
    b.disabled = false;
  };
  timers.rooms = setInterval(() => { if (!alive('apRooms')) return clearInterval(timers.rooms); if ($('#rmAuto') && $('#rmAuto').checked) load(true); }, 15000);
  await load();
}

// ---------- OGŁOSZENIE ----------
const LV = { info: ['ℹ️', 'Informacja'], warn: ['⚠️', 'Ostrzeżenie'], danger: ['🚨', 'Pilne'] };
const TPLS = ['Przerwa techniczna dziś o 22:00 — gra będzie niedostępna ok. 15 minut.', 'Nowa gra już dostępna! Sprawdź ją w lobby.', 'Weekendowy turniej — zapisy trwają do niedzieli.', 'Podwójne bonusy do końca tygodnia 🎁'];
async function announcement() {
  const a = (await rpc('get_announcement')) || { text: '', level: 'info', active: false };
  let level = LV[a.level] ? a.level : 'info';
  $('#view').innerHTML =
    '<div class="pa-ann-layout"><section class="pa-card">' + head('KOMUNIKAT', 'Ogłoszenie na stronie', 'Pasek widoczny dla wszystkich graczy', '📣') +
      '<div class="pa-field"><label for="anText">Treść komunikatu</label><textarea id="anText" class="pa-in" rows="4" maxlength="300" placeholder="Napisz, co chcesz przekazać graczom…"></textarea>' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><small class="mut" id="anHint"></small><svg class="pa-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" style="stroke:rgba(255,255,255,.1)"/><circle id="anRing" cx="18" cy="18" r="15" stroke-linecap="round" transform="rotate(-90 18 18)" style="stroke:var(--pa)" stroke-dasharray="94.2" stroke-dashoffset="94.2"/></svg></div></div>' +
      '<div class="pa-field"><span class="lb">Gotowe szablony</span><div class="pa-tpls">' + TPLS.map((t, i) => '<button type="button" data-tpl="' + i + '">' + esc(t.length > 38 ? t.slice(0, 36) + '…' : t) + '</button>').join('') + '</div></div>' +
      '<div class="pa-field"><span class="lb">Poziom ważności</span><div class="pa-seg" id="anLv">' + Object.entries(LV).map(([k, v]) => '<button type="button" data-l="' + k + '"' + (k === level ? ' class="on"' : '') + '>' + v[0] + ' ' + v[1] + '</button>').join('') + '</div></div>' +
      '<div class="pa-field"><label class="pa-switch"><input type="checkbox" id="anActive"><span class="pa-track"><i></i></span><span class="pa-sw-t">Ogłoszenie aktywne (widoczne dla graczy)</span></label></div>' +
      '<div class="pa-pills"><button class="btn" id="anSave">💾 Zapisz i opublikuj</button><button class="btn ghost" id="anOff">Wyłącz</button><button class="btn ghost" id="anClear">Wyczyść</button></div>' +
      (a.v ? '<p class="pa-note">Ostatnia zmiana: ' + new Date(a.v * 1000).toLocaleString('pl-PL') + '</p>' : '') + '</section>' +
    '<section class="pa-card">' + head('PODGLĄD', 'Tak zobaczą to gracze', 'Aktualizuje się na żywo', '👁') +
      '<div class="pa-mock"><div class="pa-mock-bar"><i></i><i></i><i></i><span>&nbsp;astra · duel</span></div><div id="anPrev"></div><div class="pa-sk"><div></div><div></div><div></div></div></div>' +
      '<p class="pa-note">Pasek pojawi się w głównej aplikacji po podłączeniu <b>get_announcement</b> (kod w instrukcji).</p></section></div>';
  $('#anText').value = a.text || ''; $('#anActive').checked = !!a.active;
  const prev = () => {
    const t = $('#anText').value, tt = t.trim(), on = $('#anActive').checked, len = t.length;
    $('#anHint').textContent = len + ' / 300 znaków';
    $('#anRing').style.strokeDashoffset = 94.2 * (1 - len / 300);
    $('#anRing').style.stroke = len > 270 ? '#ff5d73' : 'var(--pa)';
    $('#anPrev').innerHTML = tt ? '<div class="pa-ann ' + level + (on ? '' : ' off') + '"><span>' + LV[level][0] + '</span><span>' + esc(tt) + '</span></div>' : '<div class="pa-ann info off"><span>ℹ️</span><span>Tutaj pojawi się treść ogłoszenia…</span></div>';
  };
  $('#anText').oninput = $('#anActive').onchange = prev;
  $('#anLv').querySelectorAll('button').forEach(b => b.onclick = () => { level = b.dataset.l; $('#anLv').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); prev(); });
  $('#view').querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => { $('#anText').value = TPLS[+b.dataset.tpl]; prev(); });
  $('#anClear').onclick = () => { $('#anText').value = ''; prev(); };
  const save = async (btn, active) => {
    if (active && !$('#anText').value.trim()) return toast('Wpisz treść ogłoszenia.', 1);
    btn.disabled = true;
    try { await rpc('admin_plus_set_announcement', { p_text: $('#anText').value, p_level: level, p_active: active }); $('#anActive').checked = active; prev(); toast(active ? 'Ogłoszenie opublikowane.' : 'Ogłoszenie wyłączone.'); }
    catch (x) { toast(errMsg(x), 1); }
    btn.disabled = false;
  };
  $('#anSave').onclick = e => { $('#anActive').checked = true; save(e.currentTarget, true); };
  $('#anOff').onclick = e => save(e.currentTarget, false);
  prev();
}

// ---------- NARZĘDZIA ----------
async function tools() {
  const mt = await sb.from('app_settings').select('value').eq('key', 'maintenance').single();
  let on = !!(mt.data && mt.data.value);
  const kb = [['Ctrl + K', 'Szukaj zakładki lub gracza'], ['Alt + 1…9', 'Przełącz zakładkę'], ['Esc', 'Zamknij okno']];
  let compact = false; try { compact = localStorage.getItem('pa-compact') === '1'; } catch (_) {}
  $('#view').innerHTML =
    '<div class="pa-grid pa-g2">' +
    '<section class="pa-card pa-tool">' + head('SYSTEM', 'Przerwa techniczna', 'Blokuje wejście graczom (admini wchodzą)', '⚙') +
      '<div class="pa-pills"><span class="pa-pill ' + (on ? 'bad' : 'ok') + '" id="tmPill"><i></i>' + (on ? 'WŁĄCZONA' : 'Wyłączona') + '</span></div>' +
      '<label class="pa-switch"><input type="checkbox" id="tmSw"' + (on ? ' checked' : '') + '><span class="pa-track"><i></i></span><span class="pa-sw-t">Przerwa techniczna</span></label></section>' +
    '<section class="pa-card pa-tool">' + head('EKONOMIA', 'Bonus dla wszystkich', 'Dodaje kwotę każdemu niezablokowanemu graczowi (max 100 000)', '🎁') +
      '<div class="pa-field" style="margin:0"><label for="tbAmt">Kwota na gracza</label><input id="tbAmt" class="pa-in" inputmode="numeric" placeholder="np. 500"></div>' +
      '<div class="pa-field" style="margin:0"><label for="tbWhy">Powód (do dziennika)</label><input id="tbWhy" class="pa-in" value="Bonus dla wszystkich" maxlength="200"></div>' +
      '<div><button class="btn" id="tbGo">🎁 Wyślij bonus</button></div></section>' +
    '<section class="pa-card pa-tool">' + head('RAPORT', 'Eksport danych', 'Zrzut statystyk do pliku', '📦') +
      '<div class="pa-pills"><button class="btn" id="exJson">⬇ Raport JSON</button><button class="btn ghost" id="exCsv">⬇ Gry (CSV)</button></div><p class="pa-note" style="margin:0">Raport zawiera podsumowanie, ekonomię i podejrzane aktywności z chwili pobrania.</p></section>' +
    '<section class="pa-card pa-tool">' + head('POKOJE', 'Konserwacja', 'Szybkie sprzątanie', '🧹') +
      '<div><button class="btn danger" id="tcStuck">Zamknij zawieszone pokoje</button></div><p class="pa-note" style="margin:0">Zwraca stawki graczom i anuluje pokoje oczekujące &gt; 2 h lub bez ruchu.</p></section>' +
    '<section class="pa-card pa-tool">' + head('WYGLĄD', 'Interfejs', '', '🎨') +
      '<label class="pa-switch"><input type="checkbox" id="tuCompact"' + (compact ? ' checked' : '') + '><span class="pa-track"><i></i></span><span class="pa-sw-t">Tryb kompaktowy (mniejsze odstępy)</span></label>' +
      '<div class="pa-pills"><button class="btn ghost" data-cmd="1">⌘ Otwórz wyszukiwarkę</button></div></section>' +
    '<section class="pa-card pa-tool">' + head('POMOC', 'Skróty klawiszowe', '', '⌨') + '<div class="pa-list">' + kb.map(k => '<div class="pa-row"><span class="pa-kbd">' + k[0] + '</span><div class="g">' + k[1] + '</div></div>').join('') + '</div></section></div>';

  $('#tmSw').onchange = async e => {
    const next = e.target.checked;
    if (next && !confirm('Włączyć przerwę techniczną? Wszyscy gracze zostaną wyrzuceni na ekran ładowania.')) { e.target.checked = false; return; }
    e.target.disabled = true;
    try { await rpc('admin_set_maintenance', { p_on: next }); on = next; toast(on ? 'Przerwa techniczna WŁĄCZONA.' : 'Przerwa techniczna wyłączona.'); }
    catch (x) { e.target.checked = on; toast(errMsg(x), 1); }
    e.target.disabled = false;
    const p = $('#tmPill'); p.className = 'pa-pill ' + (on ? 'bad' : 'ok'); p.innerHTML = '<i></i>' + (on ? 'WŁĄCZONA' : 'Wyłączona');
  };
  $('#tbGo').onclick = async e => {
    const n = parseInt(String($('#tbAmt').value).replace(/\s/g, ''), 10), why = $('#tbWhy').value.trim();
    if (!Number.isFinite(n) || n < 1 || n > 100000) return toast('Kwota musi być liczbą od 1 do 100 000.', 1);
    if (why.length < 3) return toast('Podaj powód (min. 3 znaki).', 1);
    if (!confirm('Dodać ' + fmt(n) + ' PLN każdemu niezablokowanemu graczowi?')) return;
    const b = e.currentTarget; b.disabled = true;
    try { const c = await rpc('admin_bonus_all', { p_amount: n, p_reason: why }); toast('Bonus ' + fmt(n) + ' PLN dodany ' + fmt(c) + ' graczom.'); $('#tbAmt').value = ''; }
    catch (x) { toast(errMsg(x), 1); }
    b.disabled = false;
  };
  const dl = (name, mime, content) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  $('#exJson').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const [overview, economy, suspects] = await Promise.all([rpc('admin_plus_overview'), rpc('admin_plus_economy'), rpc('admin_plus_suspects')]);
      dl('astra-raport-' + new Date().toISOString().slice(0, 10) + '.json', 'application/json', JSON.stringify({ generated_at: new Date().toISOString(), overview, economy, suspects }, null, 2));
      toast('Raport pobrany.');
    } catch (x) { toast(errMsg(x), 1); }
    b.disabled = false;
  };
  $('#exCsv').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const rows = await rpc('admin_plus_rooms', { p_status: 'all', p_type: 'all', p_q: '' }) || [];
      const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = ['kod,gra,status,stawka,tworca,gracze,utworzono'].concat(rows.map(r => [r.code, r.type, r.status, r.stake, r.creator || '', (r.players || []).map(p => p.u).join(' | '), r.created_at].map(cell).join(','))).join('\n');
      dl('astra-pokoje.csv', 'text/csv;charset=utf-8', '\ufeff' + csv); toast('Plik pobrany.');
    } catch (x) { toast(errMsg(x), 1); }
    b.disabled = false;
  };
  $('#tcStuck').onclick = async e => {
    if (!confirm('Zamknąć WSZYSTKIE zawieszone pokoje i zwrócić stawki?')) return;
    const b = e.currentTarget; b.disabled = true;
    try { const n = await rpc('admin_plus_close_stuck'); toast('Zamknięto pokoi: ' + fmt(n) + '.'); } catch (x) { toast(errMsg(x), 1); }
    b.disabled = false;
  };
  $('#tuCompact').onchange = e => { document.body.classList.toggle('pa-compact', e.target.checked); try { localStorage.setItem('pa-compact', e.target.checked ? '1' : '0'); } catch (_) {} };
  wire($('#view'));
}

window.AstraPro = {
  init(c) { ctx = Object.assign(ctx, c); injectCss(); },
  stop,
  nav: [['tools', '🧰', 'Narzędzia']],
  tabs: { center, economy, suspects, rooms, announcement, tools }
};
})();
