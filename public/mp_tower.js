/* =====================================================================
   ASTRA LIVE · Lodowa wieża v2 (ściana lodowa, wspinaczka na kilofach)
   Ładuj PO astra-mp.js. Serwer: mp_tower.sql.
   RPC: mp_tower_state(), mp_tower_bet({p_amount}), mp_tower_pick({p_tile}), mp_tower_refund()
   Opcjonalnie: round.lives = 2 (dwie ręce: pierwsza pomyłka = tracisz rękę, druga = spadasz).
   Bez pola lives: 1 życie (pomyłka = spadasz), czyli stara logika serwera.
   ===================================================================== */
(() => {
'use strict';
const AMP = window.AstraMP;
if (!AMP || !AMP.register) { console.warn('Lodowa wieża: najpierw załaduj astra-mp.js'); return; }
const K = AMP.kit, { Table, q, fmt, clamp, reduce, burst, flash, launch, popNum, RING, ringSet, QUICK, wireQuick, avatar, now } = K;
const FL = 8, BET = 15, TAU = Math.PI * 2, R = Math.random;
const TERR = { too_late: 'Czas na wybór minął.', too_early: 'Piętro jeszcze się nie otworzyło.', not_alive: 'Odpadłeś z wieży.', no_bet: 'Nie bierzesz udziału w tej rundzie.', bad_tile: 'Nieprawidłowe pole.' };
const emT = x => { const m = (x && x.message) || ''; for (const k in TERR) if (m.includes(k)) return TERR[k]; return K.em(x); };
const esc = s => K.C.esc(s);
const set = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
const AUR = [{ c: '59,255,208', a: .24, y: .13, amp: 34, f: .006, s: .0004, p: 0 }, { c: '106,168,255', a: .22, y: .22, amp: 44, f: .0045, s: .0003, p: 2 }, { c: '180,107,255', a: .16, y: .1, amp: 30, f: .008, s: .0005, p: 4 }];
const CRK = '<svg class="crk" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M50 0L45 13 57 24 43 36 55 47 50 60M45 13L28 20M57 24L76 21M43 36L24 44M55 47L72 53"/></svg>';

{ const s = document.createElement('style'); s.textContent = `
.mp-tile.g-tower{--g:#8fe8ff44;--gb:#8fe8ffaa}
.mp-stage.tw{position:relative;height:640px;min-height:0;aspect-ratio:auto;overflow:hidden;isolation:isolate;background:radial-gradient(120% 70% at 50% 0%,#14477a,transparent 70%),linear-gradient(180deg,#040d1c,#0a2440 55%,#0f3a5e)}
@media(max-width:600px){.mp-stage.tw{height:570px}}
.mp-stage.tw>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mp-stage.tw>#cv{z-index:1}.mp-stage.tw>.tw-fg{z-index:6;pointer-events:none}
.mp-stage.tw:after{content:"";position:absolute;inset:0;z-index:6;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 55%,#bfeaff1c 85%,#e8f8ff40 100%);box-shadow:inset 0 0 60px #9fdcff2e,inset 0 0 0 1px #ffffff1a}
.mp-stage.tw:not([data-ph=betting]) .mp-ring,.mp-stage.tw:not([data-ph=betting]) .tw-note{display:none}
.mp-stage.tw .mp-ring{z-index:8}
.tw-note{position:absolute;left:50%;top:calc(50% + 78px);transform:translateX(-50%);z-index:8;padding:6px 16px;border-radius:99px;background:#04101dd9;border:1px solid #9fdcff55;color:#cfefff;font:800 12px Figtree,system-ui,sans-serif;white-space:nowrap;pointer-events:none}
.tw-hud{position:absolute;left:10px;right:10px;top:8px;z-index:7;display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;pointer-events:none}
.tw-box{min-width:68px;padding:5px 12px;border-radius:14px;background:#04101dcc;border:1px solid #9fdcff44;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.tw-box.r{text-align:right}
.tw-box small{display:block;font:800 9px Figtree,system-ui,sans-serif;letter-spacing:.18em;color:#9fdcff}
.tw-box b{font:900 18px Figtree,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.tw-mid{text-align:center;min-width:0}
.tw-mid b{display:block;font:900 clamp(11px,3vw,14px) Figtree,system-ui,sans-serif;letter-spacing:.08em;color:#e6f6ff;text-shadow:0 0 12px #8fe8ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tw-timer{height:6px;border-radius:9px;background:#ffffff1f;overflow:hidden;margin-top:6px}
.tw-timer i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5dffa0,#8fe8ff);box-shadow:0 0 10px #8fe8ffaa}
.tw-timer.low i{background:linear-gradient(90deg,#ff3b5c,#ffd76a);box-shadow:0 0 12px #ff3b5c}
/* ściana */
.tw-tower{position:absolute;left:50%;transform:translateX(-50%);top:62px;bottom:40px;width:min(400px,96%);z-index:3;display:grid;grid-template-rows:repeat(8,minmax(0,1fr)) 50px;gap:6px;padding:0 6px;border-radius:18px;background:linear-gradient(180deg,#ffffff14,#9fdcff10);box-shadow:inset 0 0 0 1px #9fdcff2a,0 0 50px #5ab4e822;transition:opacity .6s,filter .6s}
.mp-stage.tw[data-ph=betting] .tw-tower{opacity:.6;filter:saturate(.7)}
.tw-row{position:relative;display:grid;grid-template-columns:22px repeat(3,minmax(0,1fr));gap:6px;align-items:stretch;min-height:0}
.tw-row.cur:before{content:"";position:absolute;inset:-3px -4px;border-radius:14px;background:linear-gradient(90deg,transparent,#8fe8ff30,transparent);box-shadow:0 0 0 1px #8fe8ff44;animation:twPulse 1.5s ease-in-out infinite;pointer-events:none}
.tw-fl{align-self:center;justify-self:center;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#0a2440;border:2px solid #9fdcff66;color:#9fdcff;font:900 10px Figtree,system-ui,sans-serif;transition:background .3s,color .3s}
.tw-row.cur .tw-fl{background:#ffd76a;color:#2c1d00;border-color:#fff;animation:twPulse 1s infinite}
.tw-row.done .tw-fl{background:#168a47;color:#fff;border-color:#5dffa0}
.tw-ground{display:block}
.tw-shelf{height:100%;display:grid;place-items:center;border-radius:14px;background:linear-gradient(180deg,#e8fbff,#9fdcff 40%,#4a9ad6);box-shadow:inset 0 2px 0 #fff,0 5px 0 #1c5a96,0 10px 18px #0007;font:900 12px Figtree,system-ui,sans-serif;letter-spacing:.3em;color:#0b3a63}
/* chwyty */
.tw-tile{position:relative;min-width:0;padding:0;border:0;background:none;border-radius:12px;cursor:default;font:inherit;-webkit-tap-highlight-color:transparent;transition:transform .18s cubic-bezier(.3,1.6,.5,1)}
.tw-tile>*{position:absolute;inset:6px 4px;border-radius:12px;pointer-events:none}
.tw-tile .ice{z-index:1;display:grid;place-items:center;overflow:hidden;background:linear-gradient(155deg,#e9fbff 0%,#9fdcff 28%,#4fa7e6 62%,#2b72b8 100%);box-shadow:inset 0 2px 0 #fffc,inset 0 -6px 12px #0b4a8a88,0 4px 0 #1c5a96,0 8px 14px #0007;transition:filter .3s,box-shadow .3s}
.tw-tile .ice:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,#ffffff66 0 14%,transparent 14% 38%,#ffffff2a 38% 44%,transparent 44% 70%,#0b4a8a33 70% 76%,transparent 76%)}
.tw-tile .fl{position:relative;font-size:clamp(13px,3vw,18px);color:#ffffffaa;text-shadow:0 0 10px #8fe8ff}
.tw-row:not(.cur) .tw-tile:not(.safe):not(.trap) .ice{filter:brightness(.62) saturate(.75)}
.tw-row.top .tw-tile:not(.safe):not(.trap) .ice{background:linear-gradient(155deg,#fff8dc,#ffe18a 30%,#e8b02e 68%,#a8730a);box-shadow:inset 0 2px 0 #fffc,inset 0 -6px 12px #7a4d0088,0 4px 0 #8a5a08,0 8px 14px #0007}
.tw-tile.act{cursor:pointer}
.tw-tile.act .ice{animation:twGlow 1.8s ease-in-out infinite;animation-delay:var(--d,0s)}
.tw-tile.act:hover{transform:translateY(-3px) scale(1.06)}
.tw-tile.act:active{transform:translateY(1px) scale(.96)}
.tw-tile.sel .ice{box-shadow:inset 0 2px 0 #fffc,0 0 0 3px #ffd76a,0 0 26px #ffd76acc,0 4px 0 #1c5a96}
.tw-tile .mk{inset:auto;top:-6px;right:-2px;z-index:6;width:auto;height:auto;font-size:18px;opacity:0;transform:scale(.3)}
.tw-tile .mk:before{content:"⛏"}
.tw-tile.sel .mk{opacity:1;transform:none;animation:twMk .45s cubic-bezier(.3,1.8,.5,1)}
.tw-tile.safe .ice{background:linear-gradient(155deg,#eafff2,#8ff0b6 30%,#2fc26e 68%,#168a47);box-shadow:inset 0 2px 0 #fffa,inset 0 -6px 12px #0a5a2a88,0 4px 0 #0e6a34,0 8px 14px #0007}
.tw-tile.safe .fl,.tw-tile.trap .fl{font-size:0}
.tw-tile.safe .fl:before{content:"✓";font-size:clamp(15px,3.6vw,22px);font-weight:900;color:#06361a;text-shadow:0 1px 0 #fff9}
.tw-tile.trap .ice{background:linear-gradient(155deg,#fff0f3,#ffb3c0 30%,#e2344f 70%,#9a1a30)}
.tw-tile.trap .fl:before{content:"!";font-size:clamp(15px,3.6vw,22px);font-weight:900;color:#4a0a16}
.tw-tile .crk{z-index:2;opacity:0}
.tw-tile.trap .crk{opacity:1}.tw-tile.broken .crk{opacity:0}
.crk path{fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:240;stroke-dashoffset:240;filter:drop-shadow(0 0 3px #ff3b5c)}
.tw-tile.cracking .crk path{animation:twCrack .5s ease-out forwards}
.tw-tile .hole{z-index:0;opacity:0;overflow:hidden;background:radial-gradient(ellipse at 50% 55%,#020a14,#06233f 55%,#0b3a63);box-shadow:inset 0 4px 14px #000c,0 0 0 2px #0a2440,inset 0 0 0 2px #5ab4e855}
.tw-tile.broken .hole{opacity:1}
.tw-tile.fx.broken .hole{animation:twHole .5s ease-out}
.tw-tile.broken .ice{opacity:0;visibility:hidden}
.tw-tile.fx.broken .ice{visibility:visible;animation:twBreak .5s cubic-bezier(.5,0,.8,.4) forwards}
.tw-tile.cracking{animation:twRumble .5s linear}
.tw-tile.fx.safe{animation:twSafe .6s cubic-bezier(.3,1.6,.5,1)}
.tw-tile .rip{z-index:3;border:3px solid #5dffa0;opacity:0}
.tw-tile.fx.safe .rip{animation:twRip .9s ease-out}
/* wspinacze */
.tw-cl{position:absolute;inset:0;z-index:5;pointer-events:none}
.tw-cs{position:absolute;left:0;top:0;will-change:transform}
.tw-av{display:grid;place-items:center;border-radius:50%;overflow:hidden}
.tw-av>*{max-width:100%;max-height:100%}
.tw-nm{position:absolute;left:-50px;width:100px;top:27px;text-align:center}
.tw-nm b{display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:1px 7px 1px 1px;border-radius:99px;background:#04101dd9;border:1px solid #9fdcff44}
.tw-nm .tw-av{width:15px;height:15px;flex:none;background:#0a2440}
.tw-nm em{font:800 10px Figtree,system-ui,sans-serif;font-style:normal;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tw-cs.me .tw-nm b{border-color:#ffd76a}.tw-cs.me em{color:#ffd76a}
.tw-cs.win:before{content:"👑";position:absolute;left:-9px;top:-38px;font-size:16px;animation:twCrown 1.1s ease-in-out infinite}
.tw-banner{position:absolute;left:50%;top:46%;z-index:9;transform:translate(-50%,-50%);text-align:center;pointer-events:none;animation:twBanner 1.7s ease both}
.tw-banner b{display:block;font:900 clamp(30px,9vw,58px) Figtree,system-ui,sans-serif;letter-spacing:.06em;color:#fff;text-shadow:0 0 24px #8fe8ff,0 4px 0 #0a3a66}
.tw-banner small{display:block;font:800 13px Figtree,system-ui,sans-serif;color:#cfefff;text-shadow:0 2px 6px #000}
.tw-win{position:absolute;left:50%;top:46%;z-index:9;transform:translate(-50%,-50%);max-width:90%;padding:14px 26px;border-radius:20px;text-align:center;background:#04101df2;border:2px solid #ffd76a;box-shadow:0 0 40px #ffd76a88;animation:twWin .7s cubic-bezier(.2,1.5,.4,1) both}
.tw-win small{display:block;font:800 11px Figtree,system-ui,sans-serif;letter-spacing:.2em;color:#e8c97a}
.tw-win b{display:block;font:900 clamp(20px,5vw,30px) Figtree,system-ui,sans-serif;color:#fff;margin:2px 0}
.tw-win span{font:800 13px Figtree,system-ui,sans-serif;color:#cfefff}
@keyframes twGlow{50%{filter:brightness(1.18) drop-shadow(0 0 8px #8fe8ff)}}
@keyframes twPulse{50%{opacity:.55}}
@keyframes twCrack{to{stroke-dashoffset:0}}
@keyframes twBreak{30%{transform:scale(1.07) rotate(-2deg)}100%{transform:scale(.5) rotate(15deg) translateY(35%);opacity:0}}
@keyframes twHole{from{transform:scale(1.25);opacity:0}}
@keyframes twRumble{10%{transform:translate(-2px,1px)}30%{transform:translate(2px,-1px)}50%{transform:translate(-3px,0)}70%{transform:translate(2px,1px)}90%{transform:translate(-1px,-1px)}}
@keyframes twSafe{40%{transform:scale(1.08)}}
@keyframes twRip{from{opacity:.9;transform:scale(.7)}to{opacity:0;transform:scale(1.5)}}
@keyframes twCrown{50%{transform:translateY(-4px) rotate(8deg)}}
@keyframes twMk{from{transform:translateY(-14px) scale(.2)}}
@keyframes twBanner{0%{opacity:0;transform:translate(-50%,-50%) scale(.5) rotate(-4deg)}14%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}24%{transform:translate(-50%,-50%) scale(1)}78%{opacity:1}100%{opacity:0;transform:translate(-50%,-70%) scale(1.04)}}
@keyframes twWin{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
@media(prefers-reduced-motion:reduce){.tw-tile *,.tw-tile,.tw-row:before{animation-duration:.01s!important;animation-iteration-count:1!important}}
`; document.head.appendChild(s); }

class Tower extends Table {
  constructor() {
    super('tower');
    this.tms = []; this.rq = []; this.fp = []; this.rbusy = false; this.marked = this.shown = this.queued = 0; this.curF = -1; this.bf = -1;
    this.cs = {}; this.hc = null; this.hg = null; this.fc = 0; this.pick = null; this.pid = 0; this.flare = 0; this.pt = 0; this.aliveN = 0; this.fin = false; this.donePending = false; this.cdK = '';
    this.stars = Array.from({ length: 70 }, () => ({ x: R(), y: R(), s: R() * 1.6 + .4, p: R() * 6 }));
    this.flakes = Array.from({ length: 110 }, () => ({ x: R(), y: R(), z: .25 + R() * .75, p: R() * TAU, px: 0, py: 0 }));
    const mt = n => Array.from({ length: n + 1 }, (_, i) => [i / n, R()]);
    this.m1 = mt(7); this.m2 = mt(9);
    this.onRs = () => this.geo();
  }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 350 : 1500; }
  later(fn, ms) { const id = setTimeout(() => { if (!this.dead) fn(); }, ms); this.tms.push(id); return id; }
  lives() { return Math.min(2, Number(this.s && this.s.round && this.s.round.lives) || 1); }
  mount(el) {
    this.el = el; this.build();
    window.addEventListener('resize', this.onRs);
    this.ch = K.C.sb.channel('mp-tower-' + Math.random().toString(36).slice(2, 7))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mp_tw_rounds' }, () => this.kick())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mp_tw_bets' }, () => this.kick())
      .subscribe();
    this.raf = requestAnimationFrame(this.anim); this.loop();
  }
  async refresh() {
    if (this.dead) return;
    if (this.busy) { this.pend = true; return; }
    this.busy = true;
    try {
      const t0 = Date.now(), s = await K.C.rpc('mp_tower_state', {}), t1 = Date.now();
      K.setOff(s.now - (t0 + t1) / 2);
      if (!this.dead) this.onState(s);
    } catch (x) {
      if (!this.dead && !this.warned) { this.warned = true; K.C.toast('Lodowa wieża: ' + (/function|does not exist/i.test((x && x.message) || '') ? 'brak migracji mp_tower.sql w bazie.' : emT(x)), 1); }
    } finally { this.busy = false; if (this.pend && !this.dead) { this.pend = false; this.refresh(); } }
  }
  build() {
    let rows = '';
    for (let f = FL - 1; f >= 0; f--) {
      rows += '<div class="tw-row' + (f === FL - 1 ? ' top' : '') + '" data-f="' + f + '"><div class="tw-fl">' + (f === FL - 1 ? '🏆' : f + 1) + '</div>' +
        [0, 1, 2].map(i => '<button type="button" class="tw-tile" data-f="' + f + '" data-t="' + i + '" style="--d:' + (((f * 3 + i) % 7) * .5) + 's" disabled><span class="ice"><span class="fl">❄</span></span>' + CRK + '<span class="hole"></span><i class="rip"></i><span class="mk"></span></button>').join('') + '</div>';
    }
    rows += '<div class="tw-row tw-ground" data-f="-1"><div class="tw-shelf">❄ START ❄</div></div>';
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage tw" id="st" data-ph="betting"><canvas id="cv"></canvas>' +
      '<div class="tw-hud"><div class="tw-box"><small>PULA</small><b id="hp">0</b></div><div class="tw-mid"><b id="hm">LODOWA WIEŻA</b><div class="tw-timer" id="tm"><i id="tmi"></i></div></div><div class="tw-box r"><small id="hrl">GRACZE</small><b id="hr">0</b></div></div>' +
      '<div class="tw-tower" id="tw">' + rows + '</div><div class="tw-cl" id="cl"></div><div class="mp-ring" id="rg">' + RING + '</div><div class="tw-note" id="nt"></div><canvas class="tw-fg" id="cv2"></canvas></div>' +
      '<div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Twoja stawka</span><b id="my">0 PLN*</b></div><div class="mp-info"><span>Status</span><b id="stt">–</b></div>' +
      '<button class="mp-cta" id="go" type="button">Dołącz do wspinaczki</button><button class="mp-ghost" id="rf" type="button" hidden>Wycofaj zakład</button>' +
      '<small class="mp-empty" id="hint"></small><small class="mp-empty" id="rl"></small><small class="mp-empty">Wspinasz się kilofami po ścianie: na każdym piętrze 3 chwyty, jeden to pęknięty lód. Gracze, którzy weszli najwyżej, dzielą pulę (minus 5% prowizji) proporcjonalnie do stawek. Start, gdy dołączy drugi gracz. Max 10 graczy.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Wspinacze</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    const g = id => q(id, this.el);
    this.st = g('#st'); this.cv = g('#cv'); this.cv2 = g('#cv2'); this.rg = g('#rg'); this.hs = g('#hs'); this.pl = g('#pl'); this.tw = g('#tw'); this.cwl = g('#cl');
    this.am = g('#am'); this.go = g('#go'); this.rf = g('#rf'); this.hp = g('#hp'); this.hm = g('#hm'); this.tmEl = g('#tm'); this.tmi = g('#tmi'); this.hr = g('#hr'); this.hrl = g('#hrl'); this.nt = g('#nt'); this.hint = g('#hint'); this.rlEl = g('#rl');
    this.rw = []; this.tl = [];
    this.tw.querySelectorAll('.tw-row').forEach(row => { const f = +row.dataset.f; if (f >= 0) { this.rw[f] = row; this.tl[f] = [...row.querySelectorAll('.tw-tile')]; } });
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => this.act(() => K.C.rpc('mp_tower_bet', { p_amount: Math.floor(+this.am.value || 0) }), 'open');
    this.rf.onclick = () => this.act(() => K.C.rpc('mp_tower_refund', {}), 'click');
    this.tw.addEventListener('click', e => { const b = e.target.closest('.tw-tile'); if (b && !b.disabled) this.choose(+b.dataset.f, +b.dataset.t); });
  }
  geo() {
    if (!this.tl || !this.tl[0] || !this.st) return;
    this.hc = this.tl.map(a => a.map(el => this.cen(el)));
    const sh = this.tw.querySelector('.tw-shelf'), c = this.cen(sh), h = sh.getBoundingClientRect().height, top = c.y - h / 2;
    this.hg = [{ x: c.x - 22, y: top + 4 }, { x: c.x + 22, y: top + 4 }];
  }
  resetRows() {
    this.rw.forEach(row => { row.dataset.m = ''; row.classList.remove('done', 'cur'); });
    this.tl.forEach(a => a.forEach(el => { el.classList.remove('act', 'sel', 'cracking', 'broken', 'fx', 'safe', 'trap'); el.disabled = true; }));
    this.cwl.innerHTML = ''; this.cs = {};
  }
  newRound(r) {
    this.tms.forEach(clearTimeout); this.tms = []; this.rq = []; this.rbusy = false; this.rid = r.id;
    this.marked = this.shown = this.queued = Number(r.resolved) || 0;
    this.fin = false; this.donePending = false; this.pick = null; this.bf = -1; this.flare = 0; this.fp.length = 0;
    this.resetRows(); const w = this.st.querySelector('.tw-win'); if (w) w.remove();
  }
  onState(s) {
    const first = !this.s, r = s.round;
    if (first) { this.rid = r.id; this.marked = this.shown = this.queued = Number(r.resolved) || 0; this.fin = r.phase === 'done'; }
    super.onState(s);
    while (this.queued < r.resolved) this.rq.push(this.queued++);
    this.pump(); this.checkDone();
  }
  phase(from, to) {
    if (to === 'running') { K.C.sfx('roll'); launch(this.st, 'WSPINACZKA!', 'Zakłady zamknięte'); }
    if (to === 'done') { if (from === 'running') this.donePending = true; else this.fin = true; }
  }
  pump() {
    if (this.rbusy || !this.rq.length) return;
    this.rbusy = true; this.reveal(this.rq.shift());
    this.later(() => { this.rbusy = false; this.render(); this.pump(); this.checkDone(); }, 1700);
  }
  checkDone() {
    if (!this.donePending || this.rbusy || this.rq.length) return;
    this.donePending = false;
    this.later(() => {
      this.fin = true; this.render();
      const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
      if (stake > 0) this.settleFx(stake, pay); else { K.C.sfx('gem'); burst(this.st, 60); }
      for (const u in this.cs) { const p = this.cs[u]; if (p.win && !p.gone) { this.sparkles(p.x, p.y, '#ffd76a', 30); this.ring(p.x, p.y, '#ffd76a'); } }
    }, 450);
  }
  cen(el) { const a = this.st.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 }; }
  /* ---- symulacja wspinacza: ręce, życia, wysokość ---- */
  sim(b, n) {
    const tr = this.s.traps || [], LV = this.lives(); n = Math.min(n, FL);
    const H = [{ f: -1, c: 0 }, { f: -1, c: 1 }], lost = [false, false];
    let lives = LV, cl = 0, al = true, df = -1, hand = 0;
    for (let f = 0; f < n; f++) {
      const t = b.pk[f], h = lost[hand] ? 1 - hand : hand;
      if (t != null && t !== Number(tr[f])) { H[h] = { f, c: t }; cl = Math.max(cl, f + 1); hand = lost[1 - h] ? h : 1 - h; }
      else { lives--; if (lives <= 0) { al = false; df = f; break; } lost[h] = true; H[h] = null; hand = 1 - h; }
    }
    return { b, cl, al, df, H, lost, hands: lost[0] || lost[1] ? 1 : 2 };
  }
  /* ---- odsłanianie piętra ---- */
  markRow(f, fx) {
    const row = this.rw[f], key = this.rid + ':' + f; if (row.dataset.m === key) return; row.dataset.m = key;
    const trap = Number(this.s.traps[f]);
    this.tl[f].forEach((el, i) => {
      el.classList.remove('act', 'sel'); el.disabled = true; el.classList.add(i === trap ? 'trap' : 'safe');
      if (fx) el.classList.add('fx');
      if (i === trap) { if (fx) { el.classList.add('cracking'); this.later(() => el.classList.add('broken'), 520); } else el.classList.add('broken'); }
    });
    row.classList.add('done'); row.classList.remove('cur');
  }
  reveal(f) {
    const trap = Number(this.s.traps[f]), me = this.mine()[0], mp = me && me.pk ? me.pk[f] : null;
    const missed = !!me && mp != null && mp === trap, died = missed && !this.sim(me, f + 1).al, tiles = this.tl[f];
    this.marked = Math.max(this.marked, f + 1); this.markRow(f, true); K.C.sfx('tick');
    tiles.forEach((el, i) => { if (i !== trap) { const c = this.cen(el); this.sparkles(c.x, c.y, '#5dffa0', 8); this.ring(c.x, c.y, '#5dffa0'); } });
    this.later(() => {
      const c = this.cen(tiles[trap]); this.shards(c.x, c.y, 28); this.ring(c.x, c.y, '#8fe8ff'); this.flare = died ? 1 : .45;
      if (died) { K.C.sfx('boom'); flash(this.st, 'lose'); this.st.classList.add('mp-shake'); this.later(() => this.st.classList.remove('mp-shake'), 600); this.floatTxt('💀 Spadasz na piętrze ' + (f + 1)); }
      else if (missed) { K.C.sfx('boom'); this.floatTxt('🖐 Tracisz rękę! Wisisz na jednej'); }
      else { K.C.sfx(me && mp != null ? 'gem' : 'flip'); if (me && mp != null) this.floatTxt('✓ Piętro ' + (f + 1) + ' zaliczone'); }
    }, 520);
    this.later(() => { this.shown = Math.max(this.shown, f + 1); this.render(); }, 1000);
  }
  banner(f) {
    this.st.querySelectorAll('.tw-banner').forEach(b => b.remove());
    const me = this.mine()[0], d = document.createElement('div'); d.className = 'tw-banner';
    d.innerHTML = '<b>' + (f === FL - 1 ? 'SZCZYT!' : 'PIĘTRO ' + (f + 1)) + '</b><small>' + (me && me.al ? 'Wbij kilof w bezpieczny chwyt' : me ? 'Obserwujesz wspinaczkę' : 'Gracze wybierają chwyt') + '</small>';
    this.st.appendChild(d); this.later(() => d.remove(), 1750); K.C.sfx('flip');
  }
  async choose(f, t) {
    if (f !== this.curF) return;
    const prev = this.pick, id = ++this.pid; this.pick = { f, t }; this.updAct(); K.C.sfx('click');
    const c = this.cen(this.tl[f][t]); this.sparkles(c.x, c.y, '#ffd76a', 6);
    try { await K.C.rpc('mp_tower_pick', { p_tile: t }); }
    catch (x) { if (id === this.pid) { this.pick = prev && prev.f === f ? prev : null; this.updAct(); } K.C.toast(emT(x), 1); K.C.sfx('error'); this.refresh(); }
  }
  paint() {
    if (!this.s) return;
    const r = this.s.round, me = this.mine()[0], open = r.phase === 'betting' && (!r.bet_end || now() < r.bet_end), full = this.s.bets.length >= 10;
    const txt = me ? 'Jesteś w grze ✓  ' + fmt(me.m) + ' PLN*' : open ? (full ? 'Ściana pełna' : 'Dołącz za ' + fmt(Math.floor(+this.am.value || 0)) + ' PLN*') : r.phase === 'betting' ? 'Zakłady zamknięte' : r.phase === 'running' ? 'Wspinaczka trwa…' : 'Następna runda wkrótce';
    const dis = !open || !!me || full || !!this.acting, cls = 'mp-cta' + (me ? ' ok' : '');
    set(this.go, txt); if (this.go.className !== cls) this.go.className = cls; if (this.go.disabled !== dis) this.go.disabled = dis;
    this.rf.hidden = !(open && me && this.s.bets.length < 2);
    set(this.rlEl, this.lives() > 1 ? 'Masz dwie ręce: pierwsza pomyłka odbiera rękę (wisisz na jednej), druga strąca cię ze ściany.' : 'Pomyłka = spadasz ze ściany.');
  }
  updAct() {
    if (!this.s) return;
    const r = this.s.round, me = this.mine()[0], f = this.curF; let open = false;
    if (f >= 0 && me && me.al && r.phase === 'running') { const el = now() - (r.start + f * r.step_ms); open = el >= 0 && el < r.pick_ms; }
    for (let g = 0; g < FL; g++) {
      if (g < this.marked) continue;
      this.tl[g].forEach((el, i) => {
        const on = g === f, act = on && open, sel = on && (this.pick && this.pick.f === g ? this.pick.t === i : !!me && me.cur === i);
        el.classList.toggle('act', act); el.classList.toggle('sel', sel); if (el.disabled === act) el.disabled = !act;
      });
    }
  }
  syncClimbers(info, fin) {
    const seen = {}, grp = {};
    info.forEach(o => {
      const b = o.b; seen[b.u] = 1; let p = this.cs[b.u];
      if (!p) {
        const el = document.createElement('div'); el.className = 'tw-cs'; el.innerHTML = '<div class="tw-nm"><b><span class="tw-av">' + avatar(b) + '</span><em>' + esc(b.u) + '</em></b></div>';
        this.cwl.appendChild(el); p = this.cs[b.u] = { el, x: 0, y: 0, l: null, r: null, vy: 0, init: false, gone: false, ph: R() * 6, hue: Math.abs([...b.u].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % 360 };
      }
      p.st = o; p.me = !!b.me; p.win = fin && (b.p || 0) > 0;
      p.el.classList.toggle('me', p.me); p.el.classList.toggle('win', p.win);
      if (o.al) (grp[o.cl] = grp[o.cl] || []).push(b.u);
    });
    for (const u in this.cs) if (!seen[u]) { this.cs[u].el.remove(); delete this.cs[u]; }
    for (const k in grp) { const a = grp[k], step = Math.min(30, 240 / a.length); a.forEach((u, i) => { this.cs[u].off = (i - (a.length - 1) / 2) * step; }); }
  }
  render() {
    const s = this.s, r = s.round, bets = s.bets, me = this.mine()[0], run = r.phase === 'running', done = r.phase === 'done', fin = done && this.fin;
    this.st.dataset.ph = r.phase;
    this.curF = run && !this.rbusy && !this.rq.length && this.marked === r.resolved && this.marked < FL ? this.marked : -1;
    for (let f = 0; f < FL; f++) { this.rw[f].classList.toggle('cur', f === this.curF); if (f < this.marked) this.markRow(f, false); }
    const info = bets.map(b => this.sim(b, this.shown));
    this.syncClimbers(info, fin); this.geo();
    this.aliveN = info.filter(o => o.al).length;
    q('#pc', this.el).textContent = bets.length; q('#my', this.el).textContent = fmt(me ? me.m : 0) + ' PLN*';
    const mo = info.find(o => o.b.me);
    set(q('#stt', this.el), !mo ? '–' : fin ? ((mo.b.p || 0) > 0 ? '👑 Zwycięzca' : 'Odpadłeś') : mo.al ? 'W grze · piętro ' + mo.cl + (mo.hands === 1 ? ' · 1 ręka' : '') : 'Spadłeś na piętrze ' + (mo.df + 1));
    info.sort((a, b) => b.cl - a.cl || b.al - a.al);
    this.pl.innerHTML = info.length ? info.map(o => {
      const b = o.b, net = (b.p || 0) - b.m, w = fin && (b.p || 0) > 0;
      return '<div class="mp-row' + (b.me ? ' me' : '') + (fin ? (w ? ' won' : ' lost') : '') + '"><span class="av">' + avatar(b) + '</span><b>' + (w ? '👑 ' : '') + esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' +
        (fin ? (w ? (net >= 0 ? '+' : '−') + fmt(Math.abs(net)) + ' PLN*' : '−' + fmt(b.m) + ' PLN*') : run ? (o.al ? '⛏ piętro ' + o.cl + (o.hands === 1 ? ' · 1 ręka' : '') : '💀 spadł na ' + (o.df + 1)) : 'czeka na start') +
        '</em><span class="bar"><i style="width:' + (o.cl / FL * 100).toFixed(0) + '%;background:' + (o.al ? '#8fe8ff' : '#ff5a72') + '"></i></span></div>';
    }).join('') : '<p class="mp-empty">Nikt jeszcze nie dołączył.</p>';
    this.hs.innerHTML = s.history.map(h => h && h.top != null ? '<span class="' + (h.top < 3 ? 'lo' : h.top < 6 ? 'mi' : 'hi') + '">🧊 ' + h.top + '/' + FL + ' · ' + h.n + '×</span>' : '').join('');
    const old = this.st.querySelector('.tw-win');
    if (fin && r.result && !old) {
      const x = r.result, d = document.createElement('div'); d.className = 'tw-win';
      d.innerHTML = '<small>' + (x.top > 0 ? 'SZCZYT WSPINACZKI' : 'NIKT NIE WSZEDŁ WYŻEJ') + '</small><b>' + (x.top > 0 ? '🏔 Piętro ' + x.top : '❄ Pula wraca do graczy') + '</b><span>' + (x.names || []).slice(0, 3).map(esc).join(', ') + ((x.names || []).length > 3 ? ' +' + (x.names.length - 3) : '') + ' · ' + fmt(x.net) + ' PLN* do podziału</span>';
      this.st.appendChild(d);
    } else if (!fin && old) old.remove();
    this.paint(); this.updAct();
  }
  /* ---- HUD co klatkę ---- */
  hud() {
    const r = this.s.round, me = this.mine()[0], n = this.s.bets.length;
    set(this.hp, fmt(r.pot)); let mid = 'LODOWA WIEŻA', bar = 0, low = false, rl = 'GRACZE', rv = n + '/10', hint = '';
    if (r.phase === 'betting') { hint = me ? 'Jesteś w grze. Czekamy na start wspinaczki.' : 'Dołącz do wspinaczki przed startem. Potrzeba min. 2 graczy.'; mid = 'ZAPISY NA WSPINACZKĘ'; }
    else if (r.phase === 'running') {
      rl = 'W GRZE'; rv = this.aliveN + '/' + n; hint = me ? (me.al ? 'Czekaj na kolejne piętro…' : 'Spadłeś. Obserwuj resztę wspinaczki.') : 'Wspinaczka trwa. Dołączysz w następnej rundzie.'; mid = this.rbusy || this.rq.length ? 'ODSŁANIANIE PIĘTRA…' : 'WSPINACZKA';
      const f = this.curF;
      if (f >= 0) {
        const el = now() - (r.start + f * r.step_ms);
        if (el < 0) mid = 'PIĘTRO ' + (f + 1) + ' za ' + (-el / 1000).toFixed(1) + ' s';
        else if (el < r.pick_ms) {
          const left = (r.pick_ms - el) / 1000, alive = me && me.al; bar = left / (r.pick_ms / 1000); low = left <= 2;
          mid = (alive ? 'WBIJ KILOF · ' : 'PIĘTRO ' + (f + 1) + ' · ') + left.toFixed(1) + ' s'; rl = 'WYBRAŁO'; rv = r.locked + '/' + this.aliveN;
          hint = alive ? (this.pick && this.pick.f === f || me.cur != null ? 'Chwyt wybrany. Możesz zmienić wybór do końca czasu.' : 'Kliknij jeden z trzech chwytów. Brak wyboru = losowy chwyt.') : hint;
          const c = Math.ceil(left), k = f + ':' + c; if (alive && left <= 3 && this.cdK !== k) { this.cdK = k; popNum(this.st, String(c)); K.C.sfx('tick'); }
          if (this.bf !== f) { this.bf = f; this.banner(f); }
        } else mid = 'LOSOWANIE PIĘTRA ' + (f + 1) + '…';
      }
    } else { mid = 'KONIEC WSPINACZKI'; rl = 'ZWYCIĘZCY'; rv = r.result ? String(r.result.n) : '0'; hint = 'Runda zakończona. Wygrane wypłaca serwer.'; }
    set(this.hm, mid); set(this.hrl, rl); set(this.hr, rv); set(this.hint, hint);
    const w = (bar * 100).toFixed(1) + '%'; if (this.tmi.style.width !== w) this.tmi.style.width = w; this.tmEl.classList.toggle('low', low);
    if (r.phase === 'betting') {
      const cd = this.countdown(), left = cd == null ? BET : Math.max(0, cd);
      ringSet(this.rg, left / BET, String(Math.ceil(left)), 'start za'); set(this.nt, n < 2 ? 'Czekam na min. 2 graczy…' : 'Zakłady otwarte');
    }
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
  /* ---- wspinacze: ręce, kilofy, ciało (canvas) + głowa i nick (DOM) ---- */
  limbs(y, dt, T, H) {
    if (!this.hc || !this.hg) return;
    const k = 1 - Math.pow(.0008, dt), rm = reduce(), cl = clamp;
    const HP = (h, off) => { if (!h) return null; const g = h.f < 0 ? this.hg[h.c] : (this.hc[h.f] || [])[h.c]; return g ? { x: g.x + off, y: g.y } : null; };
    const ell = (cx, cy, rx, ry) => { y.beginPath(); y.ellipse(cx, cy, rx, ry, 0, 0, TAU); y.fill(); };
    y.lineCap = 'round'; y.lineJoin = 'round';
    for (const u in this.cs) {
      const p = this.cs[u], s = p.st; if (!s || p.gone) continue;
      if (s.al === false && !p.init) { p.gone = true; p.init = true; p.el.style.display = 'none'; continue; }
      const off = p.off || 0, hl = HP(s.H[0], off), hr = HP(s.H[1], off), one = !(hl && hr);
      let tx = p.x, ty = p.y, a = 0;
      if (s.al) {
        a = one && !rm ? Math.sin(T / 420 + p.ph) * .17 : 0;
        if (!one) { tx = (hl.x + hr.x) / 2; ty = Math.min(hl.y, hr.y) + 30; }
        else { const h = hl || hr; tx = h.x + Math.sin(a) * 36; ty = h.y + Math.cos(a) * 36; }
      }
      if (!p.init) { p.x = tx; p.y = ty; p.init = true; }
      let al = 1, rot = 0; const ox = p.x, oy = p.y;
      if (!s.al) {
        if (!p.fall) { p.fall = 1; p.vy = -170; p.rot = 0; this.sparkles(p.x, p.y, '#eaf8ff', 12); }
        p.vy += 1500 * dt; p.y += p.vy * dt; p.x += Math.sin(p.ph) * 50 * dt; p.rot += (p.ph > 3 ? 1 : -1) * 7 * dt; rot = p.rot;
        al = cl(1 - (p.y - H * .75) / 140, 0, 1);
        if (p.y > H + 90) { p.gone = true; p.el.style.display = 'none'; continue; }
      } else { p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; rot = cl((p.x - ox) / Math.max(dt, .001) * .0006, -.3, .3) - a; }
      const st = 1 + Math.min(.14, Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, .001) / 1400);
      const lerpH = (cur, tgt) => { if (!tgt) return null; const n = cur ? { x: cur.x + (tgt.x - cur.x) * k, y: cur.y + (tgt.y - cur.y) * k } : { x: tgt.x, y: tgt.y }; n.lf = Math.min(22, Math.hypot(tgt.x - n.x, tgt.y - n.y) * .45); return n; };
      p.l = s.al ? lerpH(p.l, hl) : null; p.r = s.al ? lerpH(p.r, hr) : null;
      const panic = !s.al || s.hands === 1, co = Math.cos(rot), si = Math.sin(rot);
      const W = (lx, ly) => ({ x: p.x + lx * co - ly * si, y: p.y + lx * si + ly * co });
      const sh = [W(-11, -4), W(11, -4)], sc1 = p.me ? '#ffd76a' : 'hsl(' + p.hue + ',85%,58%)';
      const br = rm ? 0 : Math.sin(T / 520 + p.ph) * .02, sk = rm ? 0 : Math.sin(T / 260 + p.ph) * (panic ? 4 : 1.5);
      /* ciało pingwina */
      y.save(); y.globalAlpha = al; y.translate(p.x, p.y); y.rotate(rot); y.scale((1 + br) / st, (1 + br) * st);
      y.fillStyle = '#ff9a1f'; ell(-7 + sk, 22, 6, 3); ell(7 - sk, 22, 6, 3);
      if (p.me) { y.shadowColor = '#ffd76a'; y.shadowBlur = 16; }
      const g = y.createLinearGradient(0, -20, 0, 22); g.addColorStop(0, '#2c5a8c'); g.addColorStop(1, '#0e2036'); y.fillStyle = g; ell(0, 1, 16, 21); y.shadowBlur = 0;
      y.fillStyle = '#eef8ff'; ell(0, 8, 10, 13);
      y.strokeStyle = sc1; y.lineWidth = 5; y.beginPath(); y.ellipse(0, -2, 13, 4, 0, .1, Math.PI - .1); y.stroke();
      y.beginPath(); y.moveTo(7, 1); y.lineTo(10, 12); y.stroke();
      const er = panic ? 5.6 : 4.7;
      if (!rm && (T / 1000 + p.ph) % 3.6 < .12) { y.strokeStyle = '#0a1628'; y.lineWidth = 2; y.beginPath(); y.moveTo(-8.5, -11); y.lineTo(-2, -11); y.moveTo(2, -11); y.lineTo(8.5, -11); y.stroke(); }
      else { y.fillStyle = '#fff'; ell(-5.2, -11, er, er + .6); ell(5.2, -11, er, er + .6); y.fillStyle = '#0a1628'; const j = panic && !rm ? Math.sin(T / 60 + p.ph) : 0, pr = panic ? 1.8 : 2.3; ell(-5.2 + j, -11.5, pr, pr + .3); ell(5.2 + j, -11.5, pr, pr + .3); }
      if (panic) { y.fillStyle = '#3a0d14'; ell(0, -3, 3.2, 3.8); }
      y.fillStyle = '#ffb020'; y.beginPath(); y.moveTo(-4.5, -7); y.lineTo(4.5, -7); y.lineTo(0, -1.5); y.closePath(); y.fill();
      y.restore();
      /* skrzydła, rękawice, kilofy */
      y.globalAlpha = al;
      [[p.l, 0], [p.r, 1]].forEach(([h, i]) => {
        const side = i ? 1 : -1, A = sh[i], hx = h && h.x, hy = h && h.y - h.lf;
        const ex = h ? hx : A.x + side * (s.al ? 10 : 15) + (rm ? 0 : Math.sin(T / 250 + i * 2 + p.ph) * 5);
        const ey = h ? hy : A.y + (s.al ? 24 : -13) + (rm ? 0 : Math.cos(T / 230 + i) * 4);
        const mx = (A.x + ex) / 2 + side * 8, my = (A.y + ey) / 2 + 7;
        if (h) {
          y.strokeStyle = '#06182c'; y.lineWidth = 6; y.beginPath(); y.moveTo(hx, hy + 9); y.lineTo(hx, hy - 10); y.stroke(); y.strokeStyle = '#b8c4cc'; y.lineWidth = 3; y.stroke();
          y.beginPath(); y.moveTo(hx - 9, hy - 3); y.quadraticCurveTo(hx - 1, hy - 14, hx + 6, hy - 6); y.strokeStyle = '#06182c'; y.lineWidth = 6; y.stroke(); y.strokeStyle = '#e8fbff'; y.lineWidth = 3; y.stroke();
        }
        y.strokeStyle = '#06182c'; y.lineWidth = 9; y.beginPath(); y.moveTo(A.x, A.y); y.quadraticCurveTo(mx, my, ex, ey); y.stroke();
        y.strokeStyle = '#2c5a8c'; y.lineWidth = 5.5; y.stroke();
        y.fillStyle = sc1; y.strokeStyle = '#06182c'; y.lineWidth = 2; y.beginPath(); y.arc(ex, ey, 4.6, 0, TAU); y.fill(); y.stroke();
      });
      y.globalAlpha = 1;
      p.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)'; p.el.style.opacity = al;
    }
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
    const gl = x.createRadialGradient(W / 2, H, 0, W / 2, H, H * .5); gl.addColorStop(0, '#8fe8ff2a'); gl.addColorStop(1, '#8fe8ff00'); x.fillStyle = gl; x.fillRect(0, H * .4, W, H * .6);
    for (const s of this.flakes) {
      s.y += (14 + 46 * s.z) * dt / H * (reduce() ? 0 : 1); if (s.y > 1.02) { s.y = -.02; s.x = R(); }
      s.px = (s.x + Math.sin(T / 1800 + s.p) * .02 * s.z) * W; s.py = s.y * H;
      if (s.z <= .7) { x.globalAlpha = .3 + s.z * .5; x.fillStyle = '#eaf8ff'; x.beginPath(); x.arc(s.px, s.py, .8 + s.z * 2, 0, TAU); x.fill(); }
    }
    const y = f.x; y.fillStyle = '#eaf8ff';
    for (const s of this.flakes) if (s.z > .7) { y.globalAlpha = .45 + s.z * .4; y.beginPath(); y.arc(s.px, s.py, .8 + s.z * 2.4, 0, TAU); y.fill(); }
    y.globalAlpha = 1;
    this.limbs(y, dt, T, H);
    if (this.flare > 0) { y.fillStyle = 'rgba(255,70,100,' + (this.flare * .12) + ')'; y.fillRect(0, 0, W, H); this.flare = Math.max(0, this.flare - dt * 1.6); }
    if (R() < dt * 3) this.spawn({ t: 'k', x: R() * W, y: H * (.3 + R() * .6), vx: (R() - .5) * 20, vy: -12 - R() * 18, r: 2 + R() * 3, c: '#bfeaff', dl: .5 });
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
    this.hud(); this.updAct();
  }
  destroy() { this.tms.forEach(clearTimeout); window.removeEventListener('resize', this.onRs); super.destroy(); }
}

AMP.register({
  meta: { id: 'tower', ico: '🧊', name: 'Lodowa wieża', cls: 'g-tower', tag: 'Wspinaj się kilofami po lodowej ścianie. Na każdym piętrze wybierz bezpieczny chwyt. Kto spadnie, traci stawkę. Najwyżsi dzielą pulę.' },
  K: Tower
});
})();
