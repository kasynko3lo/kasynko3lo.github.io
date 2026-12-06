/* =====================================================================
   ASTRA LIVE · BOMBA (Hot Potato). Rozszerzenie mp_live.js, ładuj PO nim.
   Serwer: mp_bomb.sql. Ten plik tylko rysuje stan i wysyła podania.
   ===================================================================== */
(() => {
'use strict';
const A = window.AstraMP;
if (!A || !A.kit || !A.register) { console.warn('mp_bomb.js: brak AstraMP.kit. Zastosuj poprawki z PATCH_mp_live.txt.'); return; }
const K = A.kit, { Table, q, fmt, clamp, reduce, now, burst, flash, launch, ringSet, RING, QUICK, wireQuick, avatar } = K;
const TAU = Math.PI * 2, MAXF = 16000, ARM = 2500;
const BERR = {
  not_holder: 'Nie masz już bomby!', too_fast: 'Łapiesz bombę… chwilę poczekaj.', too_late: 'Za późno, bomba już wybuchła.',
  bad_target: 'Nie możesz podać bomby temu graczowi.', no_back: 'Nie możesz od razu oddać bomby temu, kto ją podał.',
  bad_stake: 'Ten stół ma stałą stawkę, wpisz taką samą.', mp_full: 'Stół jest pełny (max 8 graczy).'
};
const em = x => { const m = (x && x.message) || ''; for (const k in BERR) if (m.includes(k)) return BERR[k]; return K.em(x); };
const lerp = (a, b, t) => a + (b - a) * t;
const hcol = h => Math.round(255) + ',' + Math.round(lerp(190, 40, h)) + ',' + Math.round(lerp(70, 30, h));

{ const s = document.createElement('style'); s.textContent = `
.mp-tile.g-bomb{--g:#ff6a1a44;--gb:#ff6a1aaa}
.mp-stage.bomb{position:relative;aspect-ratio:16/10;min-height:360px;overflow:hidden;background:radial-gradient(90% 70% at 50% 40%,#2a1a12,transparent 70%),radial-gradient(120% 80% at 50% 120%,#3a0f06aa,transparent 70%),linear-gradient(180deg,#120b0a,#060304)}
@media(max-width:600px){.mp-stage.bomb{aspect-ratio:1/1;min-height:360px}}
.mp-stage.bomb canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation}
.mp-stage.bomb:after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;box-shadow:inset 0 0 0 0 #ff2a1a00;transition:box-shadow .3s}
.mp-stage.bomb.hot:after{animation:bmVig .55s ease-in-out infinite alternate}
@keyframes bmVig{from{box-shadow:inset 0 0 40px 4px #ff2a1a55}to{box-shadow:inset 0 0 90px 18px #ff2a1acc}}
.bm-pot{position:absolute;left:12px;top:10px;z-index:4;padding:6px 14px;border-radius:14px;background:#000a;border:1px solid #ffb34766;text-align:center;pointer-events:none}
.bm-pot small{display:block;font:800 10px Figtree,system-ui,sans-serif;letter-spacing:.2em;color:#ffcf8a}
.bm-pot b{font:900 20px Figtree,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.bm-turn{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);z-index:5;max-width:94%;padding:8px 18px;border-radius:99px;background:#000c;border:2px solid #ffffff33;color:#e6f1ff;font:800 14px Figtree,system-ui,sans-serif;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;transition:border-color .2s,color .2s,box-shadow .2s}
.bm-turn:empty{display:none}
.bm-turn.go{border-color:#ff6a1a;color:#ffb27a;box-shadow:0 0 26px #ff6a1acc;animation:bmPulse .5s ease-in-out infinite alternate}
.bm-turn.dead{border-color:#ff3b5c;color:#ff8a9c;box-shadow:0 0 26px #ff3b5caa}
.bm-turn.win{border-color:#ffd76a;color:#ffd76a;box-shadow:0 0 30px #ffd76acc}
@keyframes bmPulse{from{transform:translateX(-50%) scale(1)}to{transform:translateX(-50%) scale(1.06)}}
.bm-heat{position:absolute;left:0;right:0;bottom:0;height:16px;z-index:4;background:#0009;border-top:1px solid #ffffff1a;pointer-events:none}
.bm-heat i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd76a,#ff6a1a 60%,#ff2a1a);box-shadow:0 0 14px #ff6a1a;transition:width .12s linear}
.bm-heat span{position:absolute;left:10px;top:0;line-height:16px;font:900 9px Figtree,system-ui,sans-serif;letter-spacing:.3em;color:#fff;text-shadow:0 1px 2px #000}
.bm-boom{position:absolute;left:50%;top:40%;z-index:9;pointer-events:none;white-space:nowrap;font:900 clamp(46px,14vw,110px) Figtree,system-ui,sans-serif;letter-spacing:.04em;color:#ff5a2a;text-shadow:0 0 30px #ff3b1a,0 0 70px #ffb347,0 5px 0 #5a0a06;animation:bmBoom 1.5s cubic-bezier(.2,.9,.3,1.1) forwards}
@keyframes bmBoom{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(-10deg)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.3) rotate(3deg)}28%{transform:translate(-50%,-50%) scale(1) rotate(0)}78%{opacity:1}100%{opacity:0;transform:translate(-50%,-62%) scale(1.08)}}
.bm-targets{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:12px 0 4px;min-height:44px}
.bm-targets button{display:flex;align-items:center;gap:7px;padding:6px 14px 6px 6px;border-radius:99px;border:2px solid #ff6a1a66;background:#1a0f0b;color:#ffd9b8;font:800 13px Figtree,system-ui,sans-serif;cursor:pointer;transition:transform .12s,box-shadow .2s,opacity .2s}
.bm-targets button .av{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;overflow:hidden;background:#ffffff14}
.bm-targets button:not(:disabled){animation:bmPulse2 .7s ease-in-out infinite alternate;box-shadow:0 0 18px #ff6a1a99}
.bm-targets button:not(:disabled):hover{transform:translateY(-3px) scale(1.05)}
.bm-targets button:not(:disabled):active{transform:scale(.94)}
.bm-targets button:disabled{opacity:.4;cursor:not-allowed;animation:none;box-shadow:none}
@keyframes bmPulse2{from{transform:translateY(0)}to{transform:translateY(-3px)}}
.bm-pass{position:relative;overflow:hidden;width:100%;margin-top:8px;padding:16px 10px;border:0;border-radius:18px;cursor:pointer;color:#2c0b00;font:900 17px Figtree,system-ui,sans-serif;letter-spacing:.05em;
  background:linear-gradient(180deg,#ffcf8a,#ff6a1a 55%,#d63a08);box-shadow:0 6px 0 #8a2300,0 14px 30px -8px #ff6a1acc,inset 0 2px 0 #ffffff88;transition:transform .1s,filter .2s,opacity .2s}
.bm-pass:before{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,#ffffff66 50%,transparent 65%);transform:translateX(-130%);animation:mpSweep 1.6s ease-in-out infinite}
.bm-pass:not(:disabled){animation:bmShake .35s ease-in-out infinite}
.bm-pass:not(:disabled):active{transform:translateY(5px);box-shadow:0 1px 0 #8a2300}
.bm-pass:disabled{opacity:.4;cursor:not-allowed;filter:grayscale(.7);box-shadow:0 4px 0 #0006;animation:none}
.bm-pass:disabled:before{display:none}
@keyframes bmShake{0%,100%{transform:rotate(-.6deg)}50%{transform:rotate(.6deg)}}
.bm-feed{display:grid;gap:5px;font-size:12px;max-height:150px;overflow:auto}
.bm-feed div{padding:5px 9px;border-radius:9px;background:#ffffff0a;color:#d6c3b3;animation:bmFeed .4s ease-out}
.bm-feed div.b{background:#ff3b1a22;color:#ffb3a3}
@keyframes bmFeed{from{opacity:0;transform:translateX(-10px)}}
@media(prefers-reduced-motion:reduce){.bm-pass,.bm-pass:before,.bm-targets button,.bm-turn.go,.mp-stage.bomb.hot:after{animation:none!important}}
`; document.head.appendChild(s); }

/* ---------- rysowanie bomby ---------- */
function drawBomb(x, px, py, R, heat, t, glowK) {
  const hc = hcol(heat), gr = R * (2.2 + heat * 1.8);
  let g = x.createRadialGradient(px, py, R * .4, px, py, gr);
  g.addColorStop(0, 'rgba(' + hc + ',' + ((.22 + heat * .5) * glowK) + ')'); g.addColorStop(1, 'rgba(' + hc + ',0)');
  x.fillStyle = g; x.beginPath(); x.arc(px, py, gr, 0, TAU); x.fill();
  g = x.createRadialGradient(px - R * .35, py - R * .4, R * .1, px, py, R);
  g.addColorStop(0, '#727a86'); g.addColorStop(.45, '#262a31'); g.addColorStop(1, '#050607');
  x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(' + hc + ',' + (.2 + heat * .75) + ')'; x.lineWidth = 2 + heat * 3; x.beginPath(); x.arc(px, py, R * .98, 0, TAU); x.stroke();
  if (heat > .35) {
    x.strokeStyle = 'rgba(255,' + Math.round(150 - heat * 100) + ',40,' + Math.min(1, (heat - .35) * 1.5) + ')'; x.lineWidth = 1.7; x.beginPath();
    x.moveTo(px - R * .55, py + R * .1); x.lineTo(px - R * .18, py - R * .06); x.lineTo(px + R * .04, py + R * .32);
    x.moveTo(px + R * .22, py - R * .6); x.lineTo(px + R * .38, py - R * .16); x.lineTo(px + R * .22, py + R * .08); x.stroke();
  }
  x.fillStyle = 'rgba(255,255,255,.24)'; x.beginPath(); x.ellipse(px - R * .35, py - R * .4, R * .22, R * .13, -.6, 0, TAU); x.fill();
  x.fillStyle = '#3b4048'; x.fillRect(px - R * .2, py - R * 1.18, R * .4, R * .3);
  x.strokeStyle = '#d2ac70'; x.lineWidth = Math.max(2, R * .09); x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py - R * 1.18); x.quadraticCurveTo(px + R * .5, py - R * 1.75, px + R * .9, py - R * 1.5); x.stroke();
  return { x: px + R * .9, y: py - R * 1.5 };
}

class Bomb extends Table {
  constructor() {
    super('bomb'); this.pp = []; this.rings = []; this.fl = null; this.seen = null; this.rid = null; this.shk = 0; this.fa = 0; this.pt = 0;
    this.nt = 0; this.opt = null; this.seatPos = []; this.tnKey = ''; this.tgKey = ''; this.cnKey = ''; this.hm = false; this.kill = {};
  }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 350 : 1500; }
  async refresh() {
    if (this.dead) return;
    if (this.busy) { this.pend = true; return; }
    this.busy = true;
    try {
      const t0 = Date.now(), s = await K.C.rpc('mp_bomb_state', {}), t1 = Date.now();
      K.setOff(s.now - (t0 + t1) / 2);
      if (!this.dead) { this.hm = !!s.hm; this.onState(s); }
    } catch (x) {
      if (!this.dead && !this.warned) { this.warned = true; K.C.toast('Bomba: ' + (/function|does not exist/i.test((x && x.message) || '') ? 'brak migracji mp_bomb.sql w bazie.' : em(x)), 1); }
    } finally { this.busy = false; if (this.pend && !this.dead) { this.pend = false; this.refresh(); } }
  }
  async act(fn, okSfx) {
    if (this.acting) return; this.acting = true; this.paint();
    try { const r = await fn(); if (okSfx) K.C.sfx(okSfx); await this.refresh(); K.C.refresh().then(K.syncBal); return r; }
    catch (x) { this.opt = null; this.fl = null; K.C.toast(em(x), 1); K.C.sfx('error'); this.refresh(); }
    finally { this.acting = false; this.paint(); }
  }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage bomb" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="mp-ring" id="rg">' + RING + '</div>' +
      '<div class="bm-pot"><small>PULA</small><b id="hp">0</b></div><div class="bm-turn" id="tn"></div><div class="bm-heat"><i id="ht"></i><span>FITIL</span></div></div>' +
      '<div class="bm-targets" id="tg"></div><div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Stawka stołu</span><b id="sk">–</b></div><div class="mp-info"><span>Graczy</span><b id="pc">0 / 8</b></div>' +
      '<button class="mp-cta" id="go" type="button">Dołącz do gry</button><button class="mp-ghost" id="rf" type="button" hidden>Wycofaj zakład</button>' +
      '<button class="bm-pass" id="ps" type="button" disabled>💣 PODAJ LOSOWO</button>' +
      '<small class="mp-empty">Bomba ma ukryty, losowy fitil (5–16 s). Podaj ją dalej, zanim wybuchnie w Twoich rękach. Kliknij gracza lub użyj przycisku. Ostatni żywy bierze pulę minus 5%.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze przy stole</span><b id="pn">0</b></div><div class="mp-list" id="pl"></div></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Przebieg gry</span></div><div class="bm-feed" id="fd"></div></div></aside></div>';
    const e = id => q(id, this.el);
    this.st = e('#st'); this.cv = e('#cv'); this.rg = e('#rg'); this.tn = e('#tn'); this.ht = e('#ht'); this.hp = e('#hp'); this.tg = e('#tg'); this.hs = e('#hs');
    this.am = e('#am'); this.go = e('#go'); this.rf = e('#rf'); this.ps = e('#ps'); this.pl = e('#pl'); this.fd = e('#fd');
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => { const res = (this.s && this.s.round.result) || {}; this.act(() => K.C.rpc('mp_bomb_bet', { p_amount: res.stake || Math.floor(+this.am.value || 0) }), 'open'); };
    this.rf.onclick = () => this.act(() => K.C.rpc('mp_bomb_refund', {}), 'click');
    this.ps.onclick = () => this.pass(null);
    this.tg.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b && !b.disabled) this.pass(b.dataset.u); });
    this.cv.addEventListener('pointerdown', ev => {
      const bx = this.cv.getBoundingClientRect(), mx = ev.clientX - bx.left, my = ev.clientY - bx.top;
      const s = this.seatPos.find(p => p.can && Math.hypot(p.x - mx, p.y - my) < p.r * 1.5); if (s) this.pass(s.u);
    });
  }
  myName() { const m = this.mine()[0]; return m ? m.u : null; }
  canNow() {
    if (!this.s || !this.hm) return false;
    const r = this.s.round, res = r.result || {};
    return r.phase === 'running' && now() >= (res.cool || 0) && !this.acting;
  }
  pass(u) {
    if (!this.canNow()) return;
    if (u) { this.opt = { to: u }; this.startFlight(this.myName(), u); }
    this.act(() => K.C.rpc('mp_bomb_pass', { p_target: u || null }), 'flip');
  }
  idx(u) { return this.s ? this.s.bets.findIndex(b => b.u === u) : -1; }
  startFlight(a, b) { const ia = this.idx(a), ib = this.idx(b); if (ia < 0 || ib < 0) return; this.fl = { ia, ib, t0: now(), dur: 520 }; }
  newRound() { this.pp.length = 0; this.rings.length = 0; this.fl = null; this.seen = null; this.opt = null; this.kill = {}; this.tgKey = ''; this.nt = 0; }
  onState(s) {
    super.onState(s);
    const r = s.round, res = r.result || {}, seq = res.seq || 0;
    if (this.rid !== r.id) { this.rid = r.id; this.seen = null; }
    if (this.seen == null) { this.seen = seq; return; }
    for (const ev of (res.ev || [])) {
      if (ev.i <= this.seen) continue;
      this.seen = ev.i;
      if (ev.k === 'pass') {
        K.C.sfx('flip');
        if (this.opt && this.opt.to === ev.b && ev.a === this.myName()) this.opt = null; else this.startFlight(ev.a, ev.b);
      } else if (ev.k === 'boom') this.explode(ev.a);
    }
    this.seen = Math.max(this.seen, seq);
  }
  explode(name) {
    const i = this.idx(name), p = this.seatPos[i] || { x: this.st.clientWidth / 2, y: this.st.clientHeight / 2 };
    K.C.sfx('boom'); this.shk = 1; this.fa = 1; this.fl = null; this.kill[name] = now();
    this.rings.push({ x: p.x, y: p.y, l: 1, w: 1 }, { x: p.x, y: p.y, l: 1.25, w: .6 });
    if (!reduce()) {
      for (let k = 0; k < 90; k++) { const a = Math.random() * TAU, sp = 2 + Math.random() * 10; this.pp.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5, l: 1, dl: .018 + Math.random() * .014, r: 2 + Math.random() * 4.5, c: ['#fff4c2', '#ffd76a', '#ff9a3a', '#ff4a1a'][k % 4], g: .22 }); }
      for (let k = 0; k < 22; k++) this.pp.push({ x: p.x + (Math.random() - .5) * 30, y: p.y, vx: (Math.random() - .5) * 2, vy: -.6 - Math.random() * 1.6, l: 1, dl: .009, r: 12 + Math.random() * 18, c: 'smoke', g: -.01 });
    }
    const d = document.createElement('div'); d.className = 'bm-boom'; d.textContent = 'BOOM!'; this.st.appendChild(d); setTimeout(() => d.remove(), 1600);
    flash(this.st, 'lose'); this.st.classList.add('mp-shake'); setTimeout(() => this.st.classList.remove('mp-shake'), 600);
  }
  phase(from, to) {
    const r = this.s.round, res = r.result || {};
    if (to === 'running') { K.C.sfx('roll'); launch(this.st, 'BOMBA UZBROJONA!', 'Podawaj dalej'); this.pp.length = 0; }
    if (to === 'done' && from === 'running') {
      if (res.winner) { K.C.sfx('success'); burst(this.st, 140); }
      const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
      if (stake > 0) setTimeout(() => { if (!this.dead) this.settleFx(stake, pay); }, 1000);
    }
  }
  paint() {
    if (!this.s || !this.go) return;
    const r = this.s.round, res = r.result || {}, me = this.mine()[0], open = r.phase === 'betting' && (!r.bet_end || now() < r.bet_end), full = this.s.bets.length >= 8;
    const st = res.stake || Math.floor(+this.am.value || 0);
    const txt = me ? 'Jesteś w grze ✓  ' + fmt(me.m) + ' PLN*' : open ? (full ? 'Stół pełny' : 'Dołącz za ' + fmt(st) + ' PLN*') : r.phase === 'betting' ? 'Zakłady zamknięte' : r.phase === 'running' ? 'Gra trwa…' : 'Następna runda wkrótce';
    const dis = !open || !!me || full || !!this.acting, cls = 'mp-cta' + (me ? ' ok' : '');
    if (this.go.textContent !== txt) this.go.textContent = txt;
    if (this.go.className !== cls) this.go.className = cls;
    if (this.go.disabled !== dis) this.go.disabled = dis;
    this.rf.hidden = !(open && me && !r.bet_end);
    const pd = !this.canNow(); if (this.ps.disabled !== pd) this.ps.disabled = pd;
    const ptxt = this.hm && r.phase === 'running' ? '💣 PODAJ LOSOWO!' : '💣 PODAJ LOSOWO'; if (this.ps.textContent !== ptxt) this.ps.textContent = ptxt;
  }
  render() {
    const s = this.s, r = s.round, res = r.result || {}, bets = s.bets, done = r.phase === 'done', run = r.phase === 'running', me = this.mine()[0];
    this.st.dataset.ph = r.phase; this.hp.textContent = fmt(r.pot);
    q('#sk', this.el).textContent = res.stake ? fmt(res.stake) + ' PLN*' : '–';
    q('#pc', this.el).textContent = bets.length + ' / 8';
    const alive = bets.filter(b => b.k === 'alive').length; q('#pn', this.el).textContent = run ? alive + ' / ' + bets.length : bets.length;
    if (res.stake && !me && document.activeElement !== this.am) this.am.value = res.stake;
    this.pl.innerHTML = bets.length ? bets.map(b => {
      const out = b.k === 'out', won = done && b.p > 0, net = (b.p || 0) - b.m;
      const em2 = won ? '👑 +' + fmt(net) + ' PLN*' : out ? '💀 odpadł (bomba #' + b.c + ')' : run && res.holder === b.u ? '💣 trzyma bombę' : run ? 'w grze' : 'gotowy';
      return '<div class="mp-row' + (b.me ? ' me' : '') + (won ? ' won' : out ? ' lost' : '') + '"><span class="av">' + avatar(b) + '</span><b>' + K.C.esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' + em2 + '</em></div>';
    }).join('') : '<p class="mp-empty">Pusty stół. Dołącz pierwszy!</p>';
    this.fd.innerHTML = (res.ev || []).slice().reverse().map(e => e.k === 'boom' ? '<div class="b">💥 ' + K.C.esc(e.a) + ' odpada!</div>' : '<div>💣 ' + K.C.esc(e.a) + ' → ' + K.C.esc(e.b) + '</div>').join('') || '<div>Czekamy na start…</div>';
    this.hs.innerHTML = s.history.map(h => h && h.winner ? '<span class="mi" title="' + K.C.esc(h.winner) + '">👑 ' + K.C.esc(String(h.winner).slice(0, 10)) + ' · ' + fmt(h.payout) + '</span>' : '').join('');
    const old = this.st.querySelector('.mp-winner');
    if (done && res.winner && !old) { const d = document.createElement('div'); d.className = 'mp-winner'; d.textContent = '👑 ' + res.winner + ' wygrywa ' + fmt(res.payout) + ' PLN*'; this.st.appendChild(d); }
    else if (!done && old) old.remove();
    this.paint();
  }
  frame(t) {
    const r = this.s.round, res = r.result || {}, { x, W, H } = this.fitCanvas(), bets = this.s.bets, n = bets.length, T = now();
    const dt = Math.min(.1, (t - (this.pt || t)) / 1000); this.pt = t;
    const run = r.phase === 'running', done = r.phase === 'done', armed = res.armed || 0, arming = run && T < armed;
    const heat = run && !arming ? clamp((T - armed) / (res.maxf || MAXF), 0, 1) : 0;
    const cx = W / 2, cy = H * .5, rx = W * .36, ry = H * .3, ar = Math.min(W, H) * .07;
    const seat = i => { const a = -Math.PI / 2 + i * TAU / Math.max(n, 1); return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }; };
    x.save(); if (this.shk > 0) { x.translate((Math.random() - .5) * this.shk * 16, (Math.random() - .5) * this.shk * 16); this.shk = Math.max(0, this.shk - dt * 1.7); }
    // podłoga
    let g = x.createRadialGradient(cx, cy, 10, cx, cy, Math.max(rx, ry) * 1.25); g.addColorStop(0, '#3a2418aa'); g.addColorStop(.7, '#1a0f0a66'); g.addColorStop(1, '#0000');
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, rx * 1.2, ry * 1.35, 0, 0, TAU); x.fill();
    x.save(); x.strokeStyle = 'rgba(255,150,70,' + (.18 + heat * .4) + ')'; x.lineWidth = 2; x.setLineDash([10, 12]); x.lineDashOffset = -t / 40;
    x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.stroke(); x.restore();
    // gracze
    this.seatPos = []; const can = this.canNow(), myName = this.myName();
    bets.forEach((b, i) => {
      const p = seat(i), alive = b.k === 'alive', isH = run && res.holder === b.u, isW = done && res.winner === b.u;
      const tgt = can && alive && b.u !== myName && !(bets.filter(z => z.k === 'alive').length >= 3 && res.prev === b.u);
      this.seatPos.push({ x: p.x, y: p.y, r: ar, u: b.u, can: tgt });
      const kt = this.kill[b.u] ? clamp((T - this.kill[b.u]) / 600, 0, 1) : 1;
      x.save(); x.globalAlpha = alive || isW ? 1 : .4; x.translate(p.x, p.y);
      const pulse = isH ? 1 + Math.sin(t / (110 - heat * 70)) * (.04 + heat * .05) : 1; x.scale(pulse, pulse);
      if (isH || isW) { const gc = isW ? '255,215,106' : hcol(heat); const gg = x.createRadialGradient(0, 0, ar * .6, 0, 0, ar * 2.3); gg.addColorStop(0, 'rgba(' + gc + ',.6)'); gg.addColorStop(1, 'rgba(' + gc + ',0)'); x.fillStyle = gg; x.beginPath(); x.arc(0, 0, ar * 2.3, 0, TAU); x.fill(); }
      if (tgt) { x.strokeStyle = 'rgba(255,170,90,' + (.5 + .4 * Math.sin(t / 150)) + ')'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, ar * 1.35, 0, TAU); x.stroke(); }
      const dg = x.createRadialGradient(-ar * .3, -ar * .3, ar * .1, 0, 0, ar); dg.addColorStop(0, '#2c3a4d'); dg.addColorStop(1, '#0d141d');
      x.fillStyle = dg; x.beginPath(); x.arc(0, 0, ar, 0, TAU); x.fill();
      x.lineWidth = 3; x.strokeStyle = isW ? '#ffd76a' : isH ? 'rgb(' + hcol(heat) + ')' : b.me ? '#8fe8ff' : '#ffffff40'; x.stroke();
      x.font = Math.round(ar * 1.15) + 'px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(b.a && b.a.length <= 4 ? b.a : '🙂', 0, 2);
      if (!alive) { x.globalAlpha = kt; x.font = Math.round(ar * 1.3 * (2 - kt)) + 'px serif'; x.fillText('💀', 0, 0); }
      if (isW) { x.globalAlpha = 1; x.font = Math.round(ar * 1.1) + 'px serif'; x.fillText('👑', 0, -ar * 1.55 + Math.sin(t / 250) * 3); }
      x.restore();
      x.globalAlpha = alive ? 1 : .5; x.fillStyle = b.me ? '#8fe8ff' : '#e9dccf'; x.font = '800 ' + Math.max(10, Math.round(ar * .5)) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillText(String(b.u).slice(0, 10) + (b.me ? ' (Ty)' : ''), p.x, p.y + ar + Math.max(14, ar * .75)); x.globalAlpha = 1;
      if (isH && !arming) { x.strokeStyle = 'rgb(' + hcol(heat) + ')'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.arc(p.x, p.y, ar * 1.2, -Math.PI / 2, -Math.PI / 2 + TAU * heat); x.stroke(); }
    });
    // bomba
    const hi = run ? bets.findIndex(b => b.u === res.holder) : -1;
    if (run && hi >= 0 && bets[hi].k === 'alive') {
      let bp, spin = 0;
      const rest = j => { const p = seat(j); return { x: lerp(p.x, cx, .38), y: lerp(p.y, cy, .38) }; };
      if (this.fl && T - this.fl.t0 < this.fl.dur) {
        const u = clamp((T - this.fl.t0) / this.fl.dur, 0, 1), e = u * u * (3 - 2 * u), A0 = rest(this.fl.ia), B0 = rest(this.fl.ib);
        bp = { x: lerp(A0.x, B0.x, e), y: lerp(A0.y, B0.y, e) - Math.sin(u * Math.PI) * H * .22 }; spin = u * TAU * 1.5;
        if (!reduce() && Math.random() < .8) this.pp.push({ x: bp.x, y: bp.y, vx: (Math.random() - .5) * 1.2, vy: (Math.random() - .5) * 1.2, l: .8, dl: .05, r: 2 + Math.random() * 3, c: '#ffb347', g: 0 });
      } else {
        this.fl = null; const b0 = rest(hi), jit = heat > .55 ? (heat - .55) * 8 : 0;
        bp = { x: b0.x + (Math.random() - .5) * jit, y: b0.y + Math.sin(t / 280) * 5 + (Math.random() - .5) * jit };
      }
      const sc = arming ? clamp(1 - (armed - T) / ARM, 0, 1) : 1, eb = arming ? 1 + 2.7 * Math.pow(sc - 1, 3) + 1.7 * Math.pow(sc - 1, 2) : 1, R = Math.min(W, H) * .075 * Math.max(.01, eb);
      x.save(); x.translate(bp.x, bp.y); x.rotate(Math.sin(spin) * .5 + Math.sin(t / 200) * heat * .08); x.translate(-bp.x, -bp.y);
      const tip = drawBomb(x, bp.x, bp.y, R, heat, t, arming ? .6 : 1); x.restore();
      if (!reduce() && !arming) for (let k = 0; k < 1 + Math.round(heat * 3); k++) this.pp.push({ x: tip.x, y: tip.y, vx: (Math.random() - .5) * 3, vy: -1 - Math.random() * 3, l: 1, dl: .05, r: 1.5 + Math.random() * 2.5, c: Math.random() < .5 ? '#ffd76a' : '#ff6a1a', g: .08 });
      if (arming) { x.fillStyle = '#ffd9b8'; x.font = '900 ' + Math.round(W * .03 + 8) + 'px system-ui'; x.textAlign = 'center'; x.fillText('UZBRAJANIE…', cx, cy + ry * .15); }
    }
    // dźwięk tykania
    if (run && !arming && alive_me(bets) && T > this.nt) { K.C.sfx('tick'); this.nt = T + lerp(720, 150, heat); }
    // cząsteczki
    this.pp = this.pp.filter(p => p.l > 0).slice(-420);
    for (const p of this.pp) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= .985; p.l -= p.dl || .02;
      if (p.c === 'smoke') { x.fillStyle = 'rgba(70,64,64,' + clamp(p.l * .35, 0, 1) + ')'; x.beginPath(); x.arc(p.x, p.y, p.r * (1 + (1 - p.l) * 1.8), 0, TAU); x.fill(); }
      else { x.globalAlpha = clamp(p.l, 0, 1); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r * clamp(p.l, .25, 1), 0, TAU); x.fill(); x.globalAlpha = 1; }
    }
    this.rings = this.rings.filter(p => p.l > 0);
    for (const p of this.rings) { p.l -= dt * 1.5; const rr = (1.3 - p.l) * Math.min(W, H) * .5 * p.w; x.strokeStyle = 'rgba(255,190,90,' + clamp(p.l, 0, 1) + ')'; x.lineWidth = 6 * clamp(p.l, 0, 1) + 1; x.beginPath(); x.arc(p.x, p.y, Math.max(1, rr), 0, TAU); x.stroke(); }
    if (this.fa > 0) { g = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .8); g.addColorStop(0, 'rgba(255,240,200,' + this.fa * .85 + ')'); g.addColorStop(.4, 'rgba(255,120,40,' + this.fa * .45 + ')'); g.addColorStop(1, 'rgba(255,60,30,0)'); x.fillStyle = g; x.fillRect(-20, -20, W + 40, H + 40); this.fa = Math.max(0, this.fa - dt * 2.4); }
    x.restore();
    // elementy DOM
    this.ht.style.width = (heat * 100).toFixed(1) + '%';
    this.st.classList.toggle('hot', run && this.hm && !arming);
    let tn = '', tc = '';
    if (r.phase === 'betting') {
      const cd = this.countdown(); this.rg.style.display = r.bet_end ? '' : 'none';
      if (r.bet_end) ringSet(this.rg, Math.max(0, cd) / 15, String(Math.ceil(Math.max(0, cd))), 'start za');
      tn = n < 2 ? 'Czekamy na drugiego gracza… (' + n + '/8)' : 'Start za ' + Math.max(0, cd).toFixed(1) + ' s · ' + n + '/8 graczy';
    } else {
      this.rg.style.display = 'none';
      if (run) tn = arming ? '💣 Uzbrajanie bomby… ' + Math.max(0, (armed - T) / 1000).toFixed(1) + ' s' : this.hm ? '💣 MASZ BOMBĘ! PODAJ JĄ DALEJ!' : '💣 Bomba u ' + (res.holder || '…');
      if (run && this.hm && !arming) tc = 'go';
      if (done) { tn = res.winner ? '👑 Wygrywa ' + res.winner : 'Koniec rundy'; tc = 'win'; }
    }
    const tk = tn + '|' + tc; if (tk !== this.tnKey) { this.tnKey = tk; this.tn.textContent = tn; this.tn.className = 'bm-turn' + (tc ? ' ' + tc : ''); }
    // przyciski wyboru celu
    const aliveB = bets.filter(b => b.k === 'alive' && !b.me), key = aliveB.map(b => b.u).join('|') + (run ? 'r' : '') + (res.prev || '');
    if (key !== this.cnKey) { this.cnKey = key; this.tg.innerHTML = run ? aliveB.map(b => '<button type="button" data-u="' + K.C.esc(b.u) + '"><span class="av">' + avatar(b) + '</span>' + K.C.esc(b.u) + '</button>').join('') : ''; this.tgKey = ''; }
    const ck = String(can) + (res.prev || '') + this.tg.children.length;
    if (ck !== this.tgKey) { this.tgKey = ck; [...this.tg.children].forEach(el => { el.disabled = !(can && !(aliveB.length >= 2 && res.prev === el.dataset.u)); }); }
    if (!this.acting) { const pd = !can; if (this.ps.disabled !== pd) this.ps.disabled = pd; }
  }
}
const alive_me = bets => bets.some(b => b.me && b.k === 'alive');

A.register({ meta: { id: 'bomb', ico: '💣', name: 'Bomba', cls: 'g-bomb', tag: 'Gorąca bomba krąży między graczami i wybucha w losowej chwili. Podaj ją dalej, ostatni żywy bierze pulę.' }, K: Bomb });
})();
