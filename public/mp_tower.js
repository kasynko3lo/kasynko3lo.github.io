/* =====================================================================
   ASTRA LIVE · Tower (solo, wersja kasynowa) + pingwin
   Ładuj PO astra-mp.js. Serwer: mp_tower_solo.sql.
   RPC: mp_tower_solo_state(), _start({p_amount}), _pick({p_tile}), _cash()
   ===================================================================== */
(() => {
'use strict';
const AMP = window.AstraMP;
if (!AMP || !AMP.register) { console.warn('Tower: najpierw załaduj astra-mp.js'); return; }
const K = AMP.kit, { Table, q, fmt, clamp, reduce, burst, flash, QUICK, wireQuick } = K;
const FL = 8, TAU = Math.PI * 2, R = Math.random;
const MULT = Array.from({ length: FL }, (_, i) => Math.floor(.95 * Math.pow(1.5, i + 1) * 100) / 100);
const set = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
const CRK = '<svg class="crk" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M50 0L45 13 57 24 43 36 55 47 50 60M45 13L28 20M57 24L76 21M43 36L24 44M55 47L72 53"/></svg>';
const AUR = [{ c: '59,255,208', a: .24, y: .13, amp: 34, f: .006, s: .0004, p: 0 }, { c: '106,168,255', a: .22, y: .22, amp: 44, f: .0045, s: .0003, p: 2 }, { c: '180,107,255', a: .16, y: .1, amp: 30, f: .008, s: .0005, p: 4 }];

{ const s = document.createElement('style'); s.textContent = `
.mp-stage.ts{position:relative;height:640px;min-height:0;aspect-ratio:auto;overflow:hidden;isolation:isolate;background:radial-gradient(120% 70% at 50% 0%,#14477a,transparent 70%),linear-gradient(180deg,#040d1c,#0a2440 55%,#0f3a5e)}
@media(max-width:600px){.mp-stage.ts{height:570px}}
.mp-stage.ts>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mp-stage.ts>#cv{z-index:1}.mp-stage.ts>.ts-fg{z-index:6;pointer-events:none}
.mp-stage.ts:after{content:"";position:absolute;inset:0;z-index:6;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 55%,#bfeaff1c 85%,#e8f8ff40 100%);box-shadow:inset 0 0 60px #9fdcff2e,inset 0 0 0 1px #ffffff1a}
.ts-hud{position:absolute;left:10px;right:10px;top:8px;z-index:7;display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;pointer-events:none}
.ts-box{min-width:78px;padding:5px 12px;border-radius:14px;background:#04101dcc;border:1px solid #9fdcff44;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.ts-box.r{text-align:right}
.ts-box small{display:block;font:800 9px Figtree,system-ui,sans-serif;letter-spacing:.18em;color:#9fdcff}
.ts-box b{font:900 18px Figtree,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.ts-box.r b{color:#ffd76a}
.ts-mid{text-align:center;min-width:0}
.ts-mid b{display:block;font:900 clamp(11px,3vw,14px) Figtree,system-ui,sans-serif;letter-spacing:.08em;color:#e6f6ff;text-shadow:0 0 12px #8fe8ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ts-tower{position:absolute;left:50%;transform:translateX(-50%);top:62px;bottom:40px;width:min(420px,96%);z-index:3;display:grid;grid-template-rows:repeat(8,minmax(0,1fr)) 50px;gap:6px;padding:0 6px;border-radius:18px;background:linear-gradient(180deg,#ffffff14,#9fdcff10);box-shadow:inset 0 0 0 1px #9fdcff2a,0 0 50px #5ab4e822}
.ts-row{position:relative;display:grid;grid-template-columns:50px repeat(3,minmax(0,1fr));gap:6px;align-items:stretch;min-height:0}
.ts-row.cur:before{content:"";position:absolute;inset:-3px -4px;border-radius:14px;background:linear-gradient(90deg,transparent,#8fe8ff30,transparent);box-shadow:0 0 0 1px #8fe8ff44;animation:tsPulse 1.5s ease-in-out infinite;pointer-events:none}
.ts-lb{align-self:center;justify-self:center;padding:3px 7px;border-radius:99px;background:#0a2440;border:2px solid #9fdcff55;color:#9fdcff;font:900 10px Figtree,system-ui,sans-serif;font-variant-numeric:tabular-nums;transition:background .3s,color .3s}
.ts-row.cur .ts-lb{background:#ffd76a;color:#2c1d00;border-color:#fff}
.ts-row.done .ts-lb{background:#168a47;color:#fff;border-color:#5dffa0}
.ts-ground{display:block}
.ts-shelf{height:100%;display:grid;place-items:center;border-radius:14px;background:linear-gradient(180deg,#e8fbff,#9fdcff 40%,#4a9ad6);box-shadow:inset 0 2px 0 #fff,0 5px 0 #1c5a96,0 10px 18px #0007;font:900 12px Figtree,system-ui,sans-serif;letter-spacing:.3em;color:#0b3a63}
.ts-tile{position:relative;min-width:0;padding:0;border:0;background:none;border-radius:12px;cursor:default;font:inherit;-webkit-tap-highlight-color:transparent;transition:transform .18s cubic-bezier(.3,1.6,.5,1)}
.ts-tile>*{position:absolute;inset:6px 4px;border-radius:12px;pointer-events:none}
.ts-tile .ice{z-index:1;display:grid;place-items:center;overflow:hidden;background:linear-gradient(155deg,#e9fbff 0%,#9fdcff 28%,#4fa7e6 62%,#2b72b8 100%);box-shadow:inset 0 2px 0 #fffc,inset 0 -6px 12px #0b4a8a88,0 4px 0 #1c5a96,0 8px 14px #0007;transition:filter .3s,box-shadow .3s}
.ts-tile .ice:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,#ffffff66 0 14%,transparent 14% 38%,#ffffff2a 38% 44%,transparent 44% 70%,#0b4a8a33 70% 76%,transparent 76%)}
.ts-tile .fl{position:relative;font-size:clamp(13px,3vw,18px);color:#ffffffaa;text-shadow:0 0 10px #8fe8ff}
.ts-row:not(.cur):not(.done) .ts-tile:not(.ghost) .ice{filter:brightness(.62) saturate(.75)}
.ts-row.top:not(.done) .ts-tile:not(.safe):not(.trap):not(.ghost) .ice{background:linear-gradient(155deg,#fff8dc,#ffe18a 30%,#e8b02e 68%,#a8730a);box-shadow:inset 0 2px 0 #fffc,inset 0 -6px 12px #7a4d0088,0 4px 0 #8a5a08,0 8px 14px #0007}
.ts-tile.act{cursor:pointer}
.ts-tile.act .ice{animation:tsGlow 1.8s ease-in-out infinite}
.ts-tile.act:hover{transform:translateY(-3px) scale(1.06)}
.ts-tile.act:active{transform:translateY(1px) scale(.96)}
.ts-tile.sel .ice{box-shadow:inset 0 2px 0 #fffc,0 0 0 3px #ffd76a,0 0 26px #ffd76acc,0 4px 0 #1c5a96}
.ts-tile.safe .ice{background:linear-gradient(155deg,#eafff2,#8ff0b6 30%,#2fc26e 68%,#168a47);box-shadow:inset 0 2px 0 #fffa,inset 0 -6px 12px #0a5a2a88,0 4px 0 #0e6a34,0 8px 14px #0007}
.ts-tile.safe .fl,.ts-tile.trap .fl,.ts-tile.ghost .fl{font-size:0}
.ts-tile.safe .fl:before{content:"✓";font-size:clamp(15px,3.6vw,22px);font-weight:900;color:#06361a;text-shadow:0 1px 0 #fff9}
.ts-tile.trap .ice{background:linear-gradient(155deg,#fff0f3,#ffb3c0 30%,#e2344f 70%,#9a1a30)}
.ts-tile.trap .fl:before{content:"!";font-size:clamp(15px,3.6vw,22px);font-weight:900;color:#4a0a16}
.ts-tile.ghost .ice{filter:brightness(.5) saturate(.4)}
.ts-tile.ghost .fl:before{content:"✕";font-size:16px;color:#ff8a9c}
.ts-tile .crk{z-index:2;opacity:0}
.ts-tile.trap .crk,.ts-tile.ghost .crk{opacity:1}.ts-tile.broken .crk{opacity:0}
.crk path{fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:240;stroke-dashoffset:240;filter:drop-shadow(0 0 3px #ff3b5c)}
.ts-tile.trap .crk path,.ts-tile.ghost .crk path{stroke-dashoffset:0}
.ts-tile.cracking .crk path{animation:tsCrack .5s ease-out forwards}
.ts-tile .hole{z-index:0;opacity:0;background:radial-gradient(ellipse at 50% 55%,#020a14,#06233f 55%,#0b3a63);box-shadow:inset 0 4px 14px #000c,0 0 0 2px #0a2440,inset 0 0 0 2px #5ab4e855}
.ts-tile.broken .hole{opacity:1}
.ts-tile.fx.broken .hole{animation:tsHole .5s ease-out}
.ts-tile.broken .ice{opacity:0;visibility:hidden}
.ts-tile.fx.broken .ice{visibility:visible;animation:tsBreak .5s cubic-bezier(.5,0,.8,.4) forwards}
.ts-tile.cracking{animation:tsRumble .5s linear}
.ts-tile.fx.safe{animation:tsSafe .6s cubic-bezier(.3,1.6,.5,1)}
.ts-end{position:absolute;left:50%;top:44%;z-index:9;transform:translate(-50%,-50%);max-width:90%;padding:14px 26px;border-radius:20px;text-align:center;background:#04101df2;border:2px solid #ffd76a;box-shadow:0 0 40px #ffd76a88;animation:tsWin .7s cubic-bezier(.2,1.5,.4,1) both;pointer-events:none}
.ts-end.bad{border-color:#ff5a72;box-shadow:0 0 40px #ff5a7266}
.ts-end small{display:block;font:800 11px Figtree,system-ui,sans-serif;letter-spacing:.2em;color:#e8c97a}
.ts-end.bad small{color:#ff9aa9}
.ts-end b{display:block;font:900 clamp(22px,6vw,34px) Figtree,system-ui,sans-serif;color:#fff;margin-top:2px}
@keyframes tsGlow{50%{filter:brightness(1.18) drop-shadow(0 0 8px #8fe8ff)}}
@keyframes tsPulse{50%{opacity:.55}}
@keyframes tsCrack{to{stroke-dashoffset:0}}
@keyframes tsBreak{30%{transform:scale(1.07) rotate(-2deg)}100%{transform:scale(.5) rotate(15deg) translateY(35%);opacity:0}}
@keyframes tsHole{from{transform:scale(1.25);opacity:0}}
@keyframes tsRumble{10%{transform:translate(-2px,1px)}30%{transform:translate(2px,-1px)}50%{transform:translate(-3px,0)}70%{transform:translate(2px,1px)}90%{transform:translate(-1px,-1px)}}
@keyframes tsSafe{40%{transform:scale(1.08)}}
@keyframes tsWin{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
@media(prefers-reduced-motion:reduce){.ts-tile *,.ts-tile,.ts-row:before{animation-duration:.01s!important;animation-iteration-count:1!important}}
`; document.head.appendChild(s); }

class SoloTower extends Table {
  constructor() {
    super('towersolo');
    this.g = null; this.mults = MULT; this.wait = false; this.lockA = false; this.reach = null; this.fallNow = false; this.tms = [];
    this.fp = []; this.hc = null; this.hg = null; this.fc = 0; this.pt = 0; this.flare = 0; this.P = this.newP();
    this.stars = Array.from({ length: 70 }, () => ({ x: R(), y: R(), s: R() * 1.6 + .4, p: R() * 6 }));
    this.flakes = Array.from({ length: 110 }, () => ({ x: R(), y: R(), z: .25 + R() * .75, p: R() * TAU, px: 0, py: 0 }));
    const mt = n => Array.from({ length: n + 1 }, (_, i) => [i / n, R()]);
    this.m1 = mt(7); this.m2 = mt(9); this.onRs = () => this.geo();
  }
  newP() { return { x: 0, y: 0, l: null, r: null, init: false, fall: false, gone: false, vy: 0, rot: 0, ph: R() * 6 }; }
  later(fn, ms) { const id = setTimeout(() => { if (!this.dead) fn(); }, ms); this.tms.push(id); return id; }
  cl() { const g = this.g; return !g ? 0 : g.status === 'lost' ? g.picks.length - 1 : g.picks.length; }
  cen(el) { const a = this.st.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 }; }
  mount(el) {
    this.el = el; this.build(); window.addEventListener('resize', this.onRs);
    this.ch = K.C.sb.channel('mp-ts-' + Math.random().toString(36).slice(2, 7)).subscribe();
    this.raf = requestAnimationFrame(this.anim); this.refresh();
  }
  async refresh() {
    if (this.dead) return;
    try {
      const s = await K.C.rpc('mp_tower_solo_state', {});
      if (this.dead) return;
      if (s.mults) this.mults = s.mults.map(Number);
      if (!this.lockA && !this.wait) {
        if (s.game) { if (!this.g || this.g.status === 'active' || this.g.picks.length !== s.game.picks.length) this.newGame(s.game); }
        else if (this.g && this.g.status === 'active') this.g = null;
      }
    } catch (x) { if (!this.warned) { this.warned = true; K.C.toast('Tower: ' + (/function|does not exist/i.test((x && x.message) || '') ? 'brak migracji mp_tower_solo.sql w bazie.' : K.em(x)), 1); } }
    this.render();
  }
  build() {
    let rows = '';
    for (let f = FL - 1; f >= 0; f--) {
      rows += '<div class="ts-row' + (f === FL - 1 ? ' top' : '') + '" data-f="' + f + '"><div class="ts-lb"></div>' +
        [0, 1, 2].map(i => '<button type="button" class="ts-tile" data-f="' + f + '" data-t="' + i + '" disabled><span class="ice"><span class="fl">❄</span></span>' + CRK + '<span class="hole"></span></button>').join('') + '</div>';
    }
    rows += '<div class="ts-row ts-ground"><div class="ts-shelf">❄ START ❄</div></div>';
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main"><div class="mp-stage ts" id="st"><canvas id="cv"></canvas>' +
      '<div class="ts-hud"><div class="ts-box"><small>STAWKA</small><b id="hp">0</b></div><div class="ts-mid"><b id="hm">TOWER</b></div><div class="ts-box r"><small>WYGRANA</small><b id="hw">0</b></div></div>' +
      '<div class="ts-tower" id="tw">' + rows + '</div><canvas class="ts-fg" id="cv2"></canvas></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Mnożnik</span><b id="mu">–</b></div><div class="mp-info"><span>Wypłata teraz</span><b id="nw">–</b></div><div class="mp-info"><span>Następne piętro</span><b id="nx">–</b></div>' +
      '<button class="mp-cta" id="go" type="button">Start</button>' +
      '<small class="mp-empty">8 pięter, 3 pola na każdym, jedno to pęknięty lód. Trafisz bezpieczne pole, wchodzisz piętro wyżej, a mnożnik rośnie. Wypłacić możesz po każdym zaliczonym piętrze. Pułapka = tracisz stawkę. RTP 95%.</small></div></aside></div>';
    const g = id => q(id, this.el);
    this.st = g('#st'); this.cv = g('#cv'); this.cv2 = g('#cv2'); this.tw = g('#tw'); this.am = g('#am'); this.go = g('#go');
    this.hp = g('#hp'); this.hm = g('#hm'); this.hw = g('#hw'); this.mu = g('#mu'); this.nw = g('#nw'); this.nx = g('#nx');
    this.rw = []; this.tl = []; this.lb = [];
    this.tw.querySelectorAll('.ts-row').forEach(row => { if (row.dataset.f != null) { const f = +row.dataset.f; this.rw[f] = row; this.lb[f] = row.querySelector('.ts-lb'); this.tl[f] = [...row.querySelectorAll('.ts-tile')]; } });
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.render());
    this.go.onclick = () => (this.g && this.g.status === 'active') ? this.cash() : this.start();
    this.tw.addEventListener('click', e => { const b = e.target.closest('.ts-tile'); if (b && !b.disabled) this.choose(+b.dataset.f, +b.dataset.t); });
  }
  geo() {
    if (!this.tl || !this.tl[0] || !this.st) return;
    this.hc = this.tl.map(a => a.map(el => this.cen(el)));
    const sh = this.tw.querySelector('.ts-shelf'), c = this.cen(sh), h = sh.getBoundingClientRect().height, top = c.y - h / 2;
    this.hg = [{ x: c.x - 22, y: top + 4 }, { x: c.x + 22, y: top + 4 }];
  }
  /* ---- akcje ---- */
  start() {
    this.act(async () => {
      const r = await K.C.rpc('mp_tower_solo_start', { p_amount: Math.floor(+this.am.value || 0) });
      if (r.mults) this.mults = r.mults.map(Number); this.newGame(r.game);
    }, 'open');
  }
  cash() {
    const g = this.g; if (!g || g.status !== 'active' || this.wait || this.lockA) return;
    this.wait = true; this.render();
    this.act(async () => {
      try { const r = await K.C.rpc('mp_tower_solo_cash', {}); g.status = 'cashed'; g.traps = r.traps; g.win = r.win; this.lockA = true; this.finish(); }
      finally { this.wait = false; this.render(); }
    }, 'click');
  }
  choose(f, t) {
    const g = this.g; if (!g || g.status !== 'active' || this.wait || this.lockA || f !== this.cl()) return;
    this.wait = true; this.tl[f][t].classList.add('sel'); K.C.sfx('click'); this.render();
    this.act(async () => {
      try { const r = await K.C.rpc('mp_tower_solo_pick', { p_tile: t }); this.onPick(f, t, r); }
      catch (x) { this.tl[f][t].classList.remove('sel'); this.wait = false; this.render(); throw x; }
    }, 'click');
  }
  newGame(g) {
    this.tms.forEach(clearTimeout); this.tms = []; this.g = g; this.reach = null; this.fallNow = false; this.lockA = false; this.wait = false;
    this.P = this.newP(); this.fp.length = 0; const e = this.st.querySelector('.ts-end'); if (e) e.remove();
    this.tl.forEach(a => a.forEach(el => el.classList.remove('sel', 'fx', 'cracking', 'broken', 'safe', 'trap', 'ghost')));
    this.render();
  }
  onPick(f, t, r) {
    const g = this.g, el = this.tl[f][t]; this.lockA = true; g.picks = g.picks.concat(t); el.classList.remove('sel'); el.classList.add('fx');
    const c = this.cen(el);
    if (r.safe) {
      g.win = r.win; g.next = r.next; el.classList.add('safe'); K.C.sfx('gem'); this.sparkles(c.x, c.y, '#5dffa0', 10); this.ring(c.x, c.y, '#5dffa0'); this.floatTxt('✓ ×' + this.mults[f].toFixed(2));
      if (r.status === 'cashed') { g.status = 'cashed'; g.traps = r.traps; this.later(() => this.finish(), 800); }
      else this.later(() => { this.lockA = false; this.wait = false; this.render(); }, 650);
    } else {
      g.status = 'lost'; g.traps = r.traps; this.reach = { h: f % 2, f, c: t }; el.classList.add('trap', 'cracking'); K.C.sfx('tick');
      this.later(() => { el.classList.add('broken'); const c2 = this.cen(el); this.shards(c2.x, c2.y, 30); this.ring(c2.x, c2.y, '#8fe8ff'); this.flare = 1; this.fallNow = true; K.C.sfx('boom'); flash(this.st, 'lose'); this.st.classList.add('mp-shake'); this.later(() => this.st.classList.remove('mp-shake'), 600); }, 520);
      this.later(() => this.finish(), 1700);
    }
  }
  finish() {
    const g = this.g, lost = g.status === 'lost', d = document.createElement('div'); d.className = 'ts-end' + (lost ? ' bad' : '');
    const m = lost ? 0 : this.mults[g.picks.length - 1];
    d.innerHTML = lost ? '<small>PĘKŁ LÓD</small><b>−' + fmt(g.bet) + ' PLN*</b>' : '<small>WYPŁACONO ×' + m.toFixed(2) + '</small><b>+' + fmt(g.win) + ' PLN*</b>';
    this.st.appendChild(d);
    if (!lost) { K.C.sfx('gem'); burst(this.st, 60); flash(this.st, 'win'); }
    this.lockA = false; this.wait = false; this.render();
  }
  /* ---- stan → UI ---- */
  render() {
    const g = this.g, cl = this.cl(), act = !!g && g.status === 'active', over = !!g && !act, free = act && !this.wait && !this.lockA;
    if (!this.lockA) {
      for (let f = 0; f < FL; f++) {
        this.rw[f].classList.toggle('done', f < cl); this.rw[f].classList.toggle('cur', act && f === cl);
        this.tl[f].forEach((el, i) => {
          const picked = !!g && g.picks[f] === i, failed = picked && g.status === 'lost' && f === cl, trapAt = over && g.traps && Number(g.traps[f]) === i;
          el.classList.toggle('safe', picked && f < cl); el.classList.toggle('trap', failed); el.classList.toggle('broken', failed);
          el.classList.toggle('ghost', !!trapAt && !failed);
          const on = free && f === cl; el.classList.toggle('act', on); if (el.disabled === on) el.disabled = !on;
        });
      }
    }
    this.lb.forEach((el, f) => set(el, (f === FL - 1 ? '🏆 ' : '') + '×' + this.mults[f].toFixed(2)));
    const bet = g ? g.bet : Math.floor(+this.am.value || 0); set(this.hp, fmt(bet));
    set(this.hw, fmt(g && g.status !== 'lost' && g.win ? g.win : 0));
    set(this.hm, act ? (cl ? 'PIĘTRO ' + (cl + 1) + ' · ×' + this.mults[cl].toFixed(2) : 'WYBIERZ POLE NA 1. PIĘTRZE') : over ? (g.status === 'lost' ? 'LÓD PĘKŁ' : 'WYPŁACONO') : 'TOWER · LODOWA WIEŻA');
    set(this.mu, g && cl && g.status !== 'lost' ? '×' + this.mults[cl - 1].toFixed(2) : '–');
    set(this.nw, g && act && cl ? fmt(g.win) + ' PLN*' : '–'); set(this.nx, act && g.next != null ? fmt(g.next) + ' PLN*' : '–');
    const busy = this.wait || this.lockA || !!this.acting; let txt, cls = 'mp-cta', dis = busy;
    if (act && cl > 0) { txt = 'Wypłać ' + fmt(g.win) + ' PLN*'; cls += ' ok'; } else if (act) { txt = 'Wybierz pole…'; dis = true; }
    else txt = (over ? 'Zagraj ponownie za ' : 'Start za ') + fmt(Math.floor(+this.am.value || 0)) + ' PLN*';
    set(this.go, txt); if (this.go.className !== cls) this.go.className = cls; if (this.go.disabled !== dis) this.go.disabled = dis;
    this.am.disabled = act;
  }
  hands() {
    const hd = [{ f: -1, c: 0 }, { f: -1, c: 1 }], g = this.g, n = this.cl();
    if (g) for (let i = 0; i < n; i++) hd[i % 2] = { f: i, c: g.picks[i] };
    if (this.reach) hd[this.reach.h] = { f: this.reach.f, c: this.reach.c };
    return hd;
  }
  /* ---- cząsteczki ---- */
  spawn(o) { if (!reduce() && this.fp.length < 400) this.fp.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, l: 1, dl: 1, r: 3, rot: 0, vr: 0, c: '#fff' }, o)); }
  shards(x, y, n) { const C4 = ['#e9fbff', '#9fdcff', '#5ab4e8', '#cfefff']; for (let i = 0; i < n; i++) { const a = R() * TAU, sp = 90 + R() * 280; this.spawn({ t: 's', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140, g: 950, r: 4 + R() * 9, rot: R() * 6, vr: (R() - .5) * 16, c: C4[i % 4], dl: .8 + R() * .6 }); } }
  sparkles(x, y, c, n) { for (let i = 0; i < n; i++) this.spawn({ t: 'k', x: x + (R() - .5) * 50, y: y + (R() - .5) * 24, vx: (R() - .5) * 70, vy: -30 - R() * 90, g: 30, r: 3 + R() * 5, c, dl: .8 + R() * .8 }); }
  ring(x, y, c) { this.spawn({ t: 'o', x, y, r: 6, c, dl: 1.6 }); }
  fit(cv) {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = this.st.clientWidth, H = this.st.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; return { x, W, H };
  }
  peaks(x, W, H, base, col, pts) {
    x.beginPath(); x.moveTo(0, H); pts.forEach(p => x.lineTo(p[0] * W, H * base - p[1] * H * .16)); x.lineTo(W, H); x.closePath(); x.fillStyle = col; x.fill();
    x.strokeStyle = '#cfefff22'; x.lineWidth = 1.5; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0] * W, H * base - p[1] * H * .16) : x.moveTo(p[0] * W, H * base - p[1] * H * .16)); x.stroke();
  }
  /* ---- pingwin ---- */
  peng(y, dt, T, H) {
    const p = this.P; if (!this.hc || !this.hg || p.gone) return;
    const k = 1 - Math.pow(.0008, dt), rm = reduce(), cl = clamp, hd = this.hands();
    const HP = h => { const g = h.f < 0 ? this.hg[h.c] : (this.hc[h.f] || [])[h.c]; return g ? { x: g.x, y: g.y } : null; };
    const hl = HP(hd[0]), hr = HP(hd[1]); if (!hl || !hr) return;
    const ell = (cx, cy, rx, ry) => { y.beginPath(); y.ellipse(cx, cy, rx, ry, 0, 0, TAU); y.fill(); };
    const tx = (hl.x + hr.x) / 2, ty = Math.min(hl.y, hr.y) + 30;
    if (!p.init) { p.x = tx; p.y = ty; p.init = true; }
    const ox = p.x, oy = p.y; let al = 1, rot = 0;
    if (this.fallNow && !p.fall) { p.fall = true; p.vy = -170; p.rot = 0; this.sparkles(p.x, p.y, '#eaf8ff', 12); }
    if (p.fall) {
      p.vy += 1500 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 50 * dt; p.rot += (p.ph > 3 ? 1 : -1) * 7 * dt; rot = p.rot;
      al = cl(1 - (p.y - H * .75) / 140, 0, 1); if (p.y > H + 90) { p.gone = true; return; }
    } else { p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; rot = cl((p.x - ox) / Math.max(dt, .001) * .0006, -.3, .3); }
    const st = 1 + Math.min(.14, Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, .001) / 1400);
    const lerpH = (cur, tgt) => { const n = cur ? { x: cur.x + (tgt.x - cur.x) * k, y: cur.y + (tgt.y - cur.y) * k } : { x: tgt.x, y: tgt.y }; n.lf = Math.min(22, Math.hypot(tgt.x - n.x, tgt.y - n.y) * .45); return n; };
    p.l = p.fall ? null : lerpH(p.l, hl); p.r = p.fall ? null : lerpH(p.r, hr);
    const panic = p.fall || !!this.reach, co = Math.cos(rot), si = Math.sin(rot);
    const W = (lx, ly) => ({ x: p.x + lx * co - ly * si, y: p.y + lx * si + ly * co }), sh = [W(-11, -4), W(11, -4)], sc1 = '#ffd76a';
    const br = rm ? 0 : Math.sin(T / 520 + p.ph) * .02, sk = rm ? 0 : Math.sin(T / 260 + p.ph) * (panic ? 4 : 1.5);
    y.save(); y.globalAlpha = al; y.translate(p.x, p.y); y.rotate(rot); y.scale((1 + br) / st, (1 + br) * st);
    y.fillStyle = '#ff9a1f'; ell(-7 + sk, 22, 6, 3); ell(7 - sk, 22, 6, 3);
    y.shadowColor = '#ffd76a'; y.shadowBlur = 14;
    const g = y.createLinearGradient(0, -20, 0, 22); g.addColorStop(0, '#2c5a8c'); g.addColorStop(1, '#0e2036'); y.fillStyle = g; ell(0, 1, 16, 21); y.shadowBlur = 0;
    y.fillStyle = '#eef8ff'; ell(0, 8, 10, 13);
    y.strokeStyle = sc1; y.lineWidth = 5; y.lineCap = 'round'; y.beginPath(); y.ellipse(0, -2, 13, 4, 0, .1, Math.PI - .1); y.stroke(); y.beginPath(); y.moveTo(7, 1); y.lineTo(10, 12); y.stroke();
    const er = panic ? 5.6 : 4.7;
    if (!rm && (T / 1000 + p.ph) % 3.6 < .12) { y.strokeStyle = '#0a1628'; y.lineWidth = 2; y.beginPath(); y.moveTo(-8.5, -11); y.lineTo(-2, -11); y.moveTo(2, -11); y.lineTo(8.5, -11); y.stroke(); }
    else { y.fillStyle = '#fff'; ell(-5.2, -11, er, er + .6); ell(5.2, -11, er, er + .6); y.fillStyle = '#0a1628'; const j = panic && !rm ? Math.sin(T / 60 + p.ph) : 0, pr = panic ? 1.8 : 2.3; ell(-5.2 + j, -11.5, pr, pr + .3); ell(5.2 + j, -11.5, pr, pr + .3); }
    if (panic) { y.fillStyle = '#3a0d14'; ell(0, -3, 3.2, 3.8); }
    y.fillStyle = '#ffb020'; y.beginPath(); y.moveTo(-4.5, -7); y.lineTo(4.5, -7); y.lineTo(0, -1.5); y.closePath(); y.fill();
    y.restore(); y.globalAlpha = al; y.lineCap = 'round'; y.lineJoin = 'round';
    [[p.l, 0], [p.r, 1]].forEach(([h, i]) => {
      const side = i ? 1 : -1, A = sh[i], hx = h && h.x, hy = h && h.y - h.lf;
      const ex = h ? hx : A.x + side * 15 + (rm ? 0 : Math.sin(T / 250 + i * 2 + p.ph) * 5), ey = h ? hy : A.y - 13 + (rm ? 0 : Math.cos(T / 230 + i) * 4);
      const mx = (A.x + ex) / 2 + side * 8, my = (A.y + ey) / 2 + 7;
      if (h) {
        y.strokeStyle = '#06182c'; y.lineWidth = 6; y.beginPath(); y.moveTo(hx, hy + 9); y.lineTo(hx, hy - 10); y.stroke(); y.strokeStyle = '#b8c4cc'; y.lineWidth = 3; y.stroke();
        y.beginPath(); y.moveTo(hx - 9, hy - 3); y.quadraticCurveTo(hx - 1, hy - 14, hx + 6, hy - 6); y.strokeStyle = '#06182c'; y.lineWidth = 6; y.stroke(); y.strokeStyle = '#e8fbff'; y.lineWidth = 3; y.stroke();
      }
      y.strokeStyle = '#06182c'; y.lineWidth = 9; y.beginPath(); y.moveTo(A.x, A.y); y.quadraticCurveTo(mx, my, ex, ey); y.stroke(); y.strokeStyle = '#2c5a8c'; y.lineWidth = 5.5; y.stroke();
      y.fillStyle = sc1; y.strokeStyle = '#06182c'; y.lineWidth = 2; y.beginPath(); y.arc(ex, ey, 4.6, 0, TAU); y.fill(); y.stroke();
    });
    y.globalAlpha = 1;
  }
  frame(t) {
    const dt = Math.min(.05, (t - (this.pt || t)) / 1000); this.pt = t; const T = reduce() ? 0 : t;
    if (!(this.fc = (this.fc + 1) % 30)) this.geo();
    const b = this.fit(this.cv), f = this.fit(this.cv2), x = b.x, W = b.W, H = b.H;
    for (const s of this.stars) { x.globalAlpha = .2 + .6 * Math.abs(Math.sin(T / 900 + s.p)); x.fillStyle = '#e6f6ff'; x.fillRect(s.x * W, s.y * H * .5, s.s, s.s); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'lighter';
    for (const a of AUR) {
      const y0 = H * a.y; x.beginPath();
      for (let X = 0; X <= W + 14; X += 14) { const Y = y0 + Math.sin(X * a.f + T * a.s + a.p) * a.amp; X ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      for (let X = W + 14; X >= 0; X -= 14) x.lineTo(X, y0 + 70 + Math.sin(X * a.f * 1.7 + T * a.s * 1.3 + a.p) * a.amp * .6);
      x.closePath(); const g = x.createLinearGradient(0, y0 - a.amp, 0, y0 + 70 + a.amp);
      g.addColorStop(0, 'rgba(' + a.c + ',0)'); g.addColorStop(.35, 'rgba(' + a.c + ',.85)'); g.addColorStop(1, 'rgba(' + a.c + ',0)');
      x.fillStyle = g; x.globalAlpha = a.a * (1 + this.flare * .8); x.fill();
    }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    this.peaks(x, W, H, .66, '#0a2a4a', this.m1); this.peaks(x, W, H, .78, '#0c3a62', this.m2);
    for (const s of this.flakes) {
      s.y += (14 + 46 * s.z) * dt / H * (reduce() ? 0 : 1); if (s.y > 1.02) { s.y = -.02; s.x = R(); }
      s.px = (s.x + Math.sin(T / 1800 + s.p) * .02 * s.z) * W; s.py = s.y * H;
      if (s.z <= .7) { x.globalAlpha = .3 + s.z * .5; x.fillStyle = '#eaf8ff'; x.beginPath(); x.arc(s.px, s.py, .8 + s.z * 2, 0, TAU); x.fill(); }
    }
    const y = f.x; y.fillStyle = '#eaf8ff';
    for (const s of this.flakes) if (s.z > .7) { y.globalAlpha = .45 + s.z * .4; y.beginPath(); y.arc(s.px, s.py, .8 + s.z * 2.4, 0, TAU); y.fill(); }
    y.globalAlpha = 1; this.peng(y, dt, T, H);
    if (this.flare > 0) { y.fillStyle = 'rgba(255,70,100,' + (this.flare * .12) + ')'; y.fillRect(0, 0, W, H); this.flare = Math.max(0, this.flare - dt * 1.6); }
    this.fp = this.fp.filter(p => p.l > 0);
    for (const p of this.fp) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.l -= p.dl * dt; const a = clamp(p.l, 0, 1);
      if (p.t === 'o') { p.r += 150 * dt; y.globalAlpha = a * .8; y.strokeStyle = p.c; y.lineWidth = 3; y.beginPath(); y.arc(p.x, p.y, p.r, 0, TAU); y.stroke(); continue; }
      y.save(); y.translate(p.x, p.y); y.rotate(p.rot); y.globalAlpha = a; y.fillStyle = p.c;
      if (p.t === 's') { y.beginPath(); y.moveTo(-p.r, p.r * .6); y.lineTo(p.r, 0); y.lineTo(-p.r * .3, -p.r); y.closePath(); y.fill(); y.strokeStyle = '#ffffffaa'; y.lineWidth = 1; y.stroke(); }
      else { y.globalCompositeOperation = 'lighter'; y.shadowColor = p.c; y.shadowBlur = 10; y.beginPath(); y.moveTo(0, -p.r * 1.6); y.lineTo(p.r * .35, -p.r * .35); y.lineTo(p.r * 1.6, 0); y.lineTo(p.r * .35, p.r * .35); y.lineTo(0, p.r * 1.6); y.lineTo(-p.r * .35, p.r * .35); y.lineTo(-p.r * 1.6, 0); y.lineTo(-p.r * .35, -p.r * .35); y.closePath(); y.fill(); }
      y.restore();
    }
    y.globalAlpha = 1;
  }
  destroy() { this.tms.forEach(clearTimeout); window.removeEventListener('resize', this.onRs); super.destroy(); }
}

AMP.register({
  meta: { id: 'towersolo', ico: '🧊', name: 'Tower', cls: 'g-tower', tag: 'Wspinaj się po piętrach i omijaj pęknięty lód. Każde piętro podnosi mnożnik, wypłać, kiedy chcesz.' },
  K: SoloTower
});
})();
