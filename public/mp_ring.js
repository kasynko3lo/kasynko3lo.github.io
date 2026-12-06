/* =====================================================================
   ASTRA LIVE · RING (pojedynek z zakładami). Rozszerzenie mp.js, ładuj PO nim (defer).
   Dwóch graczy walczy w ringu, reszta obstawia zwycięzcę (pula wspólna, kurs z puli).
   Serwer: mp_ring.sql (do napisania pod Twój schemat, wzór: mp_bomb.sql).

   KONTRAKT SERWERA
   RPC mp_ring_state({}) ->
     { now, fm: 'a'|'b'|null,            // czy TY jesteś zawodnikiem
       round: { id, phase:'betting'|'running'|'done', bet_end, start, pot,
                result: { stake, hp0:100,
                          a:{u,a}, b:{u,a},            // zawodnicy (null, dopóki nie dołączą)
                          ev:[{t,f:'a'|'b',d,c,hp:[ha,hb]}],   // t = ms od końca intra
                          winner, payout } },
       bets: [{u,a,k:'a'|'b',m,p,me}],   // zakłady widzów
       history: [{winner, a, b}] }
   RPC mp_ring_join({p_amount}), mp_ring_bet({p_side,p_amount}), mp_ring_refund({})
   ===================================================================== */
(() => {
'use strict';
const A = window.AstraMP;
if (!A || !A.kit || !A.register) { console.warn('mp_ring.js: brak AstraMP.kit. Załaduj go po mp.js.'); return; }
const K = A.kit, { Table, q, fmt, clamp, reduce, now, burst, flash, launch, QUICK, wireQuick, avatar } = K;
const TAU = Math.PI * 2, INTRO = 2800, TAIL = 2400;
const lerp = (a, b, t) => a + (b - a) * t;
const DERR = {
  not_fighter: 'Nie jesteś zawodnikiem tej walki.', ring_full: 'Obaj zawodnicy są już w ringu.', fighter_bet: 'Zawodnik nie może obstawiać własnej walki.',
  bad_stake: 'Zawodnicy wchodzą za stałą stawkę, wpisz taką samą.', bad_side: 'Wybierz zawodnika.', no_fighters: 'Poczekaj, aż obaj zawodnicy będą w ringu.'
};
const em = x => { const m = (x && x.message) || ''; for (const k in DERR) if (m.includes(k)) return DERR[k]; return K.em(x); };
const COL = { a: ['#ff5a6e', '#a1142a', '255,90,110'], b: ['#58a8ff', '#124a9c', '88,168,255'] };

{ const s = document.createElement('style'); s.textContent = `
.mp-tile.g-ring{--g:#ff5a6e44;--gb:#58a8ffaa}
.mp-stage.ring{position:relative;width:100%;min-width:0;aspect-ratio:16/10;min-height:340px;overflow:hidden;background:#05070d}
@media(max-width:600px){.mp-stage.ring{aspect-ratio:auto;height:min(54vh,360px);min-height:290px}}
.mp-stage.ring canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rg-pot{position:absolute;left:50%;top:62px;transform:translateX(-50%);z-index:4;padding:4px 16px;border-radius:99px;background:#000b;border:1px solid #ffd76a66;text-align:center;pointer-events:none;white-space:nowrap}
.rg-pot small{font:800 9px Figtree,system-ui,sans-serif;letter-spacing:.2em;color:#e8c97a;margin-right:8px}
.rg-pot b{font:900 16px Figtree,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.rg-banner{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:5;max-width:94%;padding:8px 20px;border-radius:99px;background:#000c;border:2px solid #ffffff33;color:#e6f1ff;font:800 14px Figtree,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;transition:border-color .2s,color .2s,box-shadow .2s}
.rg-banner:empty{display:none}
.rg-banner.go{border-color:#ffd76a;color:#ffd76a;box-shadow:0 0 24px #ffd76a88}
.rg-banner.a{border-color:#ff5a6e;color:#ffb3bd;box-shadow:0 0 24px #ff5a6eaa}
.rg-banner.b{border-color:#58a8ff;color:#b9dbff;box-shadow:0 0 24px #58a8ffaa}
.rg-banner.win{border-color:#ffd76a;color:#ffd76a;box-shadow:0 0 34px #ffd76add}
.rg-pop{position:absolute;left:50%;top:40%;z-index:9;pointer-events:none;white-space:nowrap;font:900 clamp(40px,12vw,96px) Figtree,system-ui,sans-serif;letter-spacing:.03em;color:#fff;text-shadow:0 0 30px var(--c,#ffd76a),0 0 70px var(--c,#ffd76a),0 4px 0 #0008;animation:rgPop 1.5s cubic-bezier(.2,.9,.3,1.1) forwards}
@keyframes rgPop{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(-8deg)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.3) rotate(2deg)}26%{transform:translate(-50%,-50%) scale(1) rotate(0)}78%{opacity:1}100%{opacity:0;transform:translate(-50%,-62%) scale(1.06)}}
.rg-odds{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 4px}
.rg-card{--c:#fff;position:relative;overflow:hidden;display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto auto;column-gap:10px;align-items:center;padding:10px 12px 14px;border-radius:16px;background:#0c1520;border:2px solid color-mix(in srgb,var(--c) 45%,transparent);transition:box-shadow .25s,transform .25s,opacity .25s,border-color .25s}
.rg-card.a{--c:#ff5a6e}.rg-card.b{--c:#58a8ff}
.rg-card .av{grid-row:1/span 2;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;overflow:hidden;background:#ffffff12}
.rg-card b{font:800 13px Figtree,system-ui,sans-serif;color:#e6f1ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rg-card em{font:900 20px Figtree,system-ui,sans-serif;font-style:normal;color:var(--c);font-variant-numeric:tabular-nums}
.rg-card small{grid-column:1/-1;margin-top:6px;font:700 11px Figtree,system-ui,sans-serif;color:#8aa0b6}
.rg-card i{position:absolute;left:0;bottom:0;height:4px;background:var(--c);box-shadow:0 0 10px var(--c);transition:width .5s}
.rg-card.mine{box-shadow:0 0 0 2px var(--c),0 0 26px color-mix(in srgb,var(--c) 55%,transparent)}
.rg-card.win{box-shadow:0 0 0 2px #ffd76a,0 0 34px #ffd76acc;border-color:#ffd76a;transform:translateY(-3px)}
.rg-card.lose{opacity:.45}
.rg-bet{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:2px 0 8px}
.rg-b{--c:#fff;position:relative;overflow:hidden;display:grid;justify-items:center;gap:2px;padding:12px 8px 10px;border:0;border-radius:16px;cursor:pointer;font-family:inherit;color:#fff;transition:transform .12s,filter .2s,opacity .2s}
.rg-b.a{--c:#ff5a6e;background:linear-gradient(180deg,#ff9fae,#e2344f 55%,#b81f3a);box-shadow:0 6px 0 #7a0f22,0 14px 28px -8px #ed416399,inset 0 2px 0 #ffffff66}
.rg-b.b{--c:#58a8ff;background:linear-gradient(180deg,#9fd0ff,#2f7be0 55%,#1b57b5);box-shadow:0 6px 0 #0d3470,0 14px 28px -8px #2f7be099,inset 0 2px 0 #ffffff66}
.rg-b b{font-size:14px;font-weight:900;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rg-b small{font-size:11px;font-weight:800;opacity:.9}
.rg-b:not(:disabled):hover{filter:brightness(1.08);transform:translateY(-2px)}
.rg-b:not(:disabled):active{transform:translateY(5px);box-shadow:0 1px 0 #0008}
.rg-b:disabled{opacity:.38;cursor:not-allowed;filter:grayscale(.7)}
.rg-b.picked{opacity:1;filter:none;outline:3px solid #ffd76a}
.rg-feed{display:grid;gap:5px;font-size:12px;max-height:150px;overflow:auto}
.rg-feed div{padding:5px 9px;border-radius:9px;background:#ffffff0a;color:#cfd9e4;animation:rgFeed .35s ease-out}
.rg-feed div.crit{background:#ffd76a22;color:#ffe9a8}
.rg-feed div.a{border-left:3px solid #ff5a6e}.rg-feed div.b{border-left:3px solid #58a8ff}
@keyframes rgFeed{from{opacity:0;transform:translateX(-10px)}}
@media(prefers-reduced-motion:reduce){.rg-pop,.rg-feed div{animation-duration:.01s}}
`; document.head.appendChild(s); }

const rrect = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); };

class Ring extends Table {
  constructor() {
    super('ring'); this.fm = null; this.rid = null; this.fx = null; this.shk = 0; this.fa = 0; this.pt = 0; this.od = { a: 0, b: 0 };
    this.hp = { a: 1, b: 1 }; this.hpT = { a: 1, b: 1 }; this.lg = { a: 0, b: 0 }; this.rc = { a: 0, b: 0 };
    this.nums = []; this.sp = []; this.bnKey = ''; this.fdKey = ''; this.btKey = ''; this.ft = false; this.koT = 0; this.vs = 0;
    this.crowd = []; for (let i = 0; i < 110; i++) this.crowd.push({ x: Math.random(), y: Math.random(), p: 700 + Math.random() * 2600, c: i % 3 });
  }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 350 : 1500; }
  async refresh() {
    if (this.dead) return;
    if (this.busy) { this.pend = true; return; }
    this.busy = true;
    try {
      const t0 = Date.now(), s = await K.C.rpc('mp_ring_state', {}), t1 = Date.now();
      K.setOff(s.now - (t0 + t1) / 2);
      if (!this.dead) { this.fm = s.fm || null; this.onState(s); }
    } catch (x) {
      if (!this.dead && !this.warned) { this.warned = true; K.C.toast('Ring: ' + (/function|does not exist/i.test((x && x.message) || '') ? 'brak migracji mp_ring.sql w bazie.' : em(x)), 1); }
    } finally { this.busy = false; if (this.pend && !this.dead) { this.pend = false; this.refresh(); } }
  }
  async act(fn, okSfx) {
    if (this.acting) return; this.acting = true; this.paint();
    try { const r = await fn(); if (okSfx) K.C.sfx(okSfx); await this.refresh(); K.C.refresh().then(K.syncBal); return r; }
    catch (x) { K.C.toast(em(x), 1); K.C.sfx('error'); this.refresh(); }
    finally { this.acting = false; this.paint(); }
  }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage ring" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="rg-pot"><small>PULA WIDZÓW</small><b id="hp">0</b></div><div class="rg-banner" id="bn"></div></div>' +
      '<div class="rg-odds" id="od"></div><div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="rg-bet" id="bt"><button type="button" class="rg-b a" id="ba" disabled></button><button type="button" class="rg-b b" id="bb" disabled></button></div>' +
      '<div class="mp-info"><span>Twój zakład</span><b id="my">0 PLN*</b></div><div class="mp-info"><span>Możliwa wygrana</span><b id="pw">–</b></div>' +
      '<button class="mp-cta" id="jn" type="button">Walcz w ringu</button><button class="mp-ghost" id="rf" type="button" hidden>Wycofaj zgłoszenie</button>' +
      '<small class="mp-empty">Dwóch pierwszych graczy wchodzi do ringu za stałą stawkę. Wszyscy inni obstawiają, kto wygra. Pula widzów jest dzielona między trafiających (minus 5% prowizji), a kurs zależy od tego, na kogo stawia reszta.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Widzowie</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Przebieg walki</span></div><div class="rg-feed" id="fd"></div></div></aside></div>';
    const e = id => q(id, this.el);
    this.st = e('#st'); this.cv = e('#cv'); this.hs = e('#hs'); this.pl = e('#pl'); this.fd = e('#fd'); this.bn = e('#bn'); this.hpEl = e('#hp'); this.od_ = e('#od');
    this.am = e('#am'); this.ba = e('#ba'); this.bb = e('#bb'); this.jn = e('#jn'); this.rf = e('#rf');
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => { this.btKey = ''; this.paint(); });
    const amt = () => Math.floor(+this.am.value || 0);
    this.ba.onclick = () => this.act(() => K.C.rpc('mp_ring_bet', { p_side: 'a', p_amount: amt() }), 'open');
    this.bb.onclick = () => this.act(() => K.C.rpc('mp_ring_bet', { p_side: 'b', p_amount: amt() }), 'open');
    this.jn.onclick = () => { const res = (this.s && this.s.round.result) || {}; this.act(() => K.C.rpc('mp_ring_join', { p_amount: res.stake || amt() }), 'open'); };
    this.rf.onclick = () => this.act(() => K.C.rpc('mp_ring_refund', {}), 'click');
  }
  newRound() { this.fx = null; this.nums.length = 0; this.sp.length = 0; this.fdKey = ''; this.btKey = ''; this.ft = false; this.koT = 0; this.vs = 0; this.hp = { a: 1, b: 1 }; this.hpT = { a: 1, b: 1 }; }
  launchTxt() { launch(this.st, 'DO RINGU!', 'Zakłady zamknięte'); }
  phase(from, to) {
    const res = this.s.round.result || {};
    if (to === 'running') { K.C.sfx('roll'); this.launchTxt(); }
    if (to === 'done' && from === 'running') {
      const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
      if (stake > 0) setTimeout(() => { if (!this.dead) this.settleFx(stake, pay); }, 600);
      if (this.fm) { const won = res[this.fm] && res[this.fm].u === res.winner; setTimeout(() => { if (this.dead) return; if (won) { K.C.sfx('success'); burst(this.st, 140); } else { K.C.sfx('error'); flash(this.st, 'lose'); } K.C.refresh().then(K.syncBal); }, 800); }
    }
  }
  sides() { const r = this.s.round, res = r.result || {}; const bets = this.s.bets; const pool = { a: 0, b: 0 }; bets.forEach(b => { if (pool[b.k] != null) pool[b.k] += b.m; }); const pot = pool.a + pool.b; const od = {}; ['a', 'b'].forEach(s => od[s] = pool[s] > 0 ? pot * 0.95 / pool[s] : 0); return { res, pool, pot, od }; }
  paint() {
    if (!this.s || !this.jn) return;
    const r = this.s.round, { res, od } = this.sides(), mine = this.mine()[0], both = !!(res.a && res.b), fm = this.fm;
    const open = r.phase === 'betting' && both && (!r.bet_end || now() < r.bet_end), canBet = open && !fm && !mine && !this.acting;
    const amt = Math.floor(+this.am.value || 0), key = [canBet, mine && mine.k, mine && mine.m, res.a && res.a.u, res.b && res.b.u, od.a.toFixed(2), od.b.toFixed(2), amt, r.phase].join('|');
    if (key !== this.btKey) {
      this.btKey = key;
      ['a', 'b'].forEach(s => {
        const el = s === 'a' ? this.ba : this.bb, f = res[s], o = od[s];
        const html = !f ? '<b>Zawodnik ' + s.toUpperCase() + '</b><small>czeka na rywala</small>' :
          '<b>' + K.C.esc(f.u) + '</b><small>' + (mine ? (mine.k === s ? 'Postawiono ✓ ' + fmt(mine.m) + ' PLN*' : 'inny wybór') : (o ? '×' + o.toFixed(2) + ' · wygrana ~' + fmt(Math.floor(amt * o)) : 'kurs pojawi się po pierwszym zakładzie')) + '</small>';
        if (el.innerHTML !== html) el.innerHTML = html;
        el.disabled = !canBet; el.classList.toggle('picked', !!mine && mine.k === s);
      });
    }
    const joinOpen = r.phase === 'betting' && !both && !fm && !mine && !this.acting;
    const txt = fm ? 'Jesteś w ringu ✓  ' + fmt(res.stake || 0) + ' PLN*' : mine ? 'Zakład przyjęty ✓' : r.phase !== 'betting' ? (r.phase === 'running' ? 'Walka trwa…' : 'Następna walka wkrótce') : both ? 'Ring pełny, obstawiaj!' : 'Walcz w ringu za ' + fmt(res.stake || amt) + ' PLN*';
    if (this.jn.textContent !== txt) this.jn.textContent = txt;
    const cls = 'mp-cta' + (fm || mine ? ' ok' : ''); if (this.jn.className !== cls) this.jn.className = cls;
    if (this.jn.disabled !== !joinOpen) this.jn.disabled = !joinOpen;
    this.rf.hidden = !(r.phase === 'betting' && !r.bet_end && (fm || mine));
    const my = mine ? mine.m : 0, pw = mine && od[mine.k] ? Math.floor(mine.m * od[mine.k]) : 0;
    const set = (id, t) => { const e = q(id, this.el); if (e && e.textContent !== t) e.textContent = t; };
    set('#my', fmt(my) + ' PLN*'); set('#pw', pw ? '~' + fmt(pw) + ' PLN*' : '–');
  }
  render() {
    const s = this.s, r = s.round, { res, pool, pot, od } = this.sides(), done = r.phase === 'done', mine = this.mine()[0];
    this.st.dataset.ph = r.phase; this.hpEl.textContent = fmt(pot);
    this.od = od;
    this.od_.innerHTML = ['a', 'b'].map(k => {
      const f = res[k], win = done && f && res.winner === f.u, lose = done && f && res.winner && res.winner !== f.u, share = pot ? pool[k] / pot * 100 : 50;
      return '<div class="rg-card ' + k + (win ? ' win' : '') + (lose ? ' lose' : '') + (mine && mine.k === k ? ' mine' : '') + '"><span class="av">' + (f ? avatar(f) : '⌛') + '</span><b>' + (f ? K.C.esc(f.u) + (f.u === (this.s.bets.find(b => b.me) || {}).u ? '' : '') : 'Wolne miejsce') + '</b><em>' + (od[k] ? '×' + od[k].toFixed(2) : '–') + '</em><small>' + fmt(pool[k]) + ' PLN* na tego zawodnika</small><i style="width:' + share.toFixed(1) + '%"></i></div>';
    }).join('');
    q('#pc', this.el).textContent = s.bets.length;
    this.pl.innerHTML = s.bets.length ? s.bets.map(b => {
      const won = done && b.p > 0, net = (b.p || 0) - b.m, f = res[b.k];
      return '<div class="mp-row' + (b.me ? ' me' : '') + (done ? (won ? ' won' : ' lost') : '') + '"><span class="av">' + avatar(b) + '</span><b>' + K.C.esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' +
        (done ? (won ? '+' + fmt(net) + ' PLN*' : '−' + fmt(b.m) + ' PLN*') : 'na ' + K.C.esc(f ? String(f.u).slice(0, 10) : b.k.toUpperCase())) + '</em></div>';
    }).join('') : '<p class="mp-empty">Nikt jeszcze nie obstawił.</p>';
    this.hs.innerHTML = s.history.map(h => h && h.winner ? '<span class="mi" title="' + K.C.esc(h.winner) + '">🏆 ' + K.C.esc(String(h.winner).slice(0, 10)) + '</span>' : '').join('');
    this.btKey = ''; this.paint();
  }
  pop(txt, c) { const d = document.createElement('div'); d.className = 'rg-pop'; d.style.setProperty('--c', c || '#ffd76a'); d.textContent = txt; this.st.appendChild(d); setTimeout(() => d.remove(), 1600); }
  pos(s, W, H) { return { x: W / 2 + (s === 'a' ? -1 : 1) * W * .25, y: H * .64 }; }
  trigger(ev, W, H, R) {
    const at = ev.f, df = at === 'a' ? 'b' : 'a', p = this.pos(df, W, H), crit = !!ev.c, col = COL[df][2];
    this.lg[at] = 1; this.rc[df] = 1;
    this.nums.push({ x: p.x + (Math.random() - .5) * R * .6, y: p.y - R * 1.3, t: 0, txt: '−' + ev.d, crit });
    K.C.sfx(crit ? 'boom' : 'flip');
    if (crit) { this.shk = 1; this.fa = .55; this.pop('CRIT!', '#ffd76a'); flash(this.st, 'lose'); }
    else this.shk = Math.max(this.shk, .35);
    if (!reduce()) for (let i = 0; i < (crit ? 36 : 16); i++) { const a = Math.random() * TAU, sp = 2 + Math.random() * (crit ? 9 : 5); this.sp.push({ x: p.x - (df === 'a' ? -1 : 1) * R * .5, y: p.y - R * .2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5, l: 1, dl: .025 + Math.random() * .02, r: 1.5 + Math.random() * 3, c: i % 3 ? '#fff4c2' : 'rgb(' + col + ')' }); }
  }
  frame(t) {
    const r = this.s.round, res = r.result || {}, { x, W, H } = this.fitCanvas(), T = now();
    const dt = Math.min(.1, (t - (this.pt || t)) / 1000); this.pt = t;
    if (this.rid !== r.id) { this.rid = r.id; this.fx = null; }
    const run = r.phase === 'running', done = r.phase === 'done', evs = res.ev || [], fa = res.a, fb = res.b, both = !!(fa && fb);
    const el = run ? T - r.start : done ? 1e9 : 0, R = Math.min(W * .13, H * .19), hp0 = res.hp0 || 100;
    let fired = 0; evs.forEach((e, i) => { if (el >= INTRO + e.t) fired = i + 1; });
    const first = this.fx == null; if (first) this.fx = fired;
    while (this.fx < fired) this.trigger(evs[this.fx++], W, H, R);
    const last = fired ? evs[fired - 1] : null;
    this.hpT = last && last.hp ? { a: clamp(last.hp[0] / hp0, 0, 1), b: clamp(last.hp[1] / hp0, 0, 1) } : { a: 1, b: 1 };
    if (first) this.hp = { a: this.hpT.a, b: this.hpT.b };
    const ek = 1 - Math.exp(-dt * 7); this.hp.a += (this.hpT.a - this.hp.a) * ek; this.hp.b += (this.hpT.b - this.hp.b) * ek;
    const ended = fired > 0 && fired >= evs.length, dead = { a: ended && this.hpT.a <= .001, b: ended && this.hpT.b <= .001 };
    if (ended && !this.koT) { this.koT = T; if (!first) { this.pop('K.O.!', '#ff5a6e'); K.C.sfx('boom'); this.shk = 1; this.fa = .8; } }
    if (run && !this.ft && el >= INTRO) { this.ft = true; if (!first || el < INTRO + 800) this.pop('FIGHT!', '#ffd76a'); }
    const tw = this.lg; tw.a = Math.max(0, tw.a - dt * 3.2); tw.b = Math.max(0, tw.b - dt * 3.2); this.rc.a = Math.max(0, this.rc.a - dt * 2.6); this.rc.b = Math.max(0, this.rc.b - dt * 2.6);
    x.save(); if (this.shk > 0) { x.translate((Math.random() - .5) * this.shk * 14, (Math.random() - .5) * this.shk * 14); this.shk = Math.max(0, this.shk - dt * 2); }
    // sala
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05070d'); g.addColorStop(.55, '#0c1424'); g.addColorStop(1, '#070a12'); x.fillStyle = g; x.fillRect(-20, -20, W + 40, H + 40);
    for (const c of this.crowd) { const fl = Math.sin(t / c.p + c.x * 40) > .985; x.globalAlpha = fl ? .95 : .22 + c.c * .05; x.fillStyle = fl ? '#fff' : c.c === 0 ? '#3b4a66' : c.c === 1 ? '#5a3b4a' : '#2f4a5e'; x.beginPath(); x.arc(c.x * W, H * .1 + c.y * H * .26, fl ? 2.6 : 1.7 + c.c * .35, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
    // reflektory
    [[.28, COL.a[2]], [.72, COL.b[2]]].forEach(([fx, c]) => { const gg = x.createLinearGradient(0, 0, 0, H * .8); gg.addColorStop(0, 'rgba(' + c + ',.34)'); gg.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = gg; x.beginPath(); x.moveTo(W * fx - W * .03, 0); x.lineTo(W * fx + W * .03, 0); x.lineTo(W * fx + W * .22, H * .86); x.lineTo(W * fx - W * .22, H * .86); x.closePath(); x.fill(); });
    // mata
    const fy = H * .64; g = x.createRadialGradient(W / 2, fy, 10, W / 2, fy, W * .55); g.addColorStop(0, '#2a3347'); g.addColorStop(1, '#0e1422'); x.fillStyle = g; x.beginPath(); x.ellipse(W / 2, fy + R * .9, W * .47, H * .19, 0, 0, TAU); x.fill();
    x.strokeStyle = '#ffffff22'; x.lineWidth = 2; x.beginPath(); x.ellipse(W / 2, fy + R * .9, W * .47, H * .19, 0, 0, TAU); x.stroke();
    // liny
    const ropeY = [.42, .54, .66]; const rc = ['#ff5a6e', '#f2f5fa', '#58a8ff'];
    ropeY.forEach((ry, i) => { x.strokeStyle = rc[i]; x.lineWidth = 3; x.shadowColor = rc[i]; x.shadowBlur = 6; x.beginPath(); x.moveTo(W * .05, H * ry); x.quadraticCurveTo(W / 2, H * (ry + .045), W * .95, H * ry); x.stroke(); }); x.shadowBlur = 0;
    [.05, .95].forEach(px => { x.fillStyle = '#1b2436'; x.fillRect(W * px - 5, H * .36, 10, H * .34); x.fillStyle = '#ffd76a'; x.fillRect(W * px - 6, H * .36, 12, 5); });
    // pasek zawodników (HP)
    const bw = W / 2 - 22, bh = 16;
    [['a', 12, 1], ['b', W - 12 - bw, -1]].forEach(([s, bx, dir]) => {
      const f = res[s]; const c = COL[s], v = this.hp[s];
      x.fillStyle = '#000b'; rrect(x, bx, 12, bw, 40, 10); x.fill();
      x.font = '800 12px system-ui'; x.fillStyle = '#e6f1ff'; x.textAlign = dir > 0 ? 'left' : 'right'; x.textBaseline = 'alphabetic';
      x.fillText(f ? String(f.u).slice(0, 14) : (s === 'a' ? 'Zawodnik A' : 'Zawodnik B'), dir > 0 ? bx + 10 : bx + bw - 10, 28);
      x.fillStyle = '#ffffff14'; rrect(x, bx + 8, 33, bw - 16, bh - 4, 6); x.fill();
      const w = (bw - 16) * v; if (w > 1) { const hg = x.createLinearGradient(0, 0, bw, 0); hg.addColorStop(0, c[0]); hg.addColorStop(1, v < .3 ? '#ffd76a' : c[0]); x.fillStyle = v < .3 ? '#ffb347' : c[0]; x.shadowColor = c[0]; x.shadowBlur = 10; rrect(x, dir > 0 ? bx + 8 : bx + bw - 8 - w, 33, w, bh - 4, 6); x.fill(); x.shadowBlur = 0; }
    });
    // zawodnicy
    ['a', 'b'].forEach(s => {
      const f = res[s], p = this.pos(s, W, H), dir = s === 'a' ? 1 : -1, c = COL[s];
      x.fillStyle = '#0008'; x.beginPath(); x.ellipse(p.x, p.y + R * 1.05, R * 1.05, R * .22, 0, 0, TAU); x.fill();
      if (!f) { x.globalAlpha = .35 + .25 * Math.sin(t / 400); x.strokeStyle = c[0]; x.setLineDash([6, 6]); x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, R, 0, TAU); x.stroke(); x.setLineDash([]); x.fillStyle = '#fff'; x.font = '900 ' + Math.round(R * .9) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', p.x, p.y + 2); x.globalAlpha = 1; return; }
      const isDead = dead[s], isWin = done && res.winner === f.u;
      const ko = isDead ? clamp((T - this.koT) / 700, 0, 1) : 0, bob = isDead ? 0 : Math.sin(t / 280 + (s === 'a' ? 0 : 1.7)) * 3 + (isWin ? -Math.abs(Math.sin(t / 220)) * R * .35 : 0);
      x.save(); x.translate(p.x + dir * (this.lg[s] * R * 1.5 - this.rc[s] * R * .55), p.y + bob + ko * R * .55); x.rotate(-dir * this.rc[s] * .22 + dir * -ko * 1.25); x.globalAlpha = isDead ? 1 - ko * .45 : 1;
      if (isWin || (!done && run && !isDead && el > INTRO && this.lg[s] > .1)) { const gg = x.createRadialGradient(0, 0, R * .6, 0, 0, R * 2.1); gg.addColorStop(0, 'rgba(' + (isWin ? '255,215,106' : c[2]) + ',.5)'); gg.addColorStop(1, 'rgba(' + (isWin ? '255,215,106' : c[2]) + ',0)'); x.fillStyle = gg; x.beginPath(); x.arc(0, 0, R * 2.1, 0, TAU); x.fill(); }
      const bg = x.createRadialGradient(-R * .3, -R * .35, R * .1, 0, 0, R); bg.addColorStop(0, '#2c3a52'); bg.addColorStop(1, '#0d1420'); x.fillStyle = bg; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill();
      x.lineWidth = 4; x.strokeStyle = isWin ? '#ffd76a' : c[0]; x.shadowColor = isWin ? '#ffd76a' : c[0]; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0;
      x.font = Math.round(R * 1.15) + 'px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(f.a && String(f.a).length <= 4 ? f.a : '🙂', 0, 3);
      const gl = (ox, oy, rr, big) => { const gg = x.createRadialGradient(ox - rr * .3, oy - rr * .3, rr * .1, ox, oy, rr); gg.addColorStop(0, c[0]); gg.addColorStop(1, c[1]); x.fillStyle = gg; x.beginPath(); x.arc(ox, oy, rr, 0, TAU); x.fill(); x.lineWidth = 2; x.strokeStyle = '#0008'; x.stroke(); };
      gl(dir * R * (.9 + this.lg[s] * .75), R * .15 - this.lg[s] * R * .1, R * (.36 + this.lg[s] * .1)); gl(dir * R * .55, R * .75, R * .3);
      if (isWin) { x.font = Math.round(R * .9) + 'px serif'; x.fillText('👑', 0, -R * 1.35 + Math.sin(t / 250) * 4); }
      if (isDead && ko > .6) { x.font = Math.round(R * .7) + 'px serif'; x.fillText('💫', 0, -R * 1.25); }
      x.restore(); x.globalAlpha = 1;
      x.font = '800 ' + Math.max(11, Math.round(R * .3)) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = isDead ? '#8aa0b6' : '#e6f1ff'; x.fillText(String(f.u).slice(0, 12), p.x, p.y + R * 1.55);
    });
    // intro VS
    const showVs = both && ((r.phase === 'betting') || (run && el < INTRO));
    if (showVs) { const k = run ? clamp(el / INTRO, 0, 1) : 0, sc = 1 + Math.sin(t / 380) * .05 + k * .6; x.save(); x.translate(W / 2, H * .3); x.scale(sc, sc); x.globalAlpha = run ? 1 - clamp((k - .6) / .4, 0, 1) : .9; x.font = '900 ' + Math.round(Math.min(W * .14, 76)) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd76a'; x.shadowColor = '#ffb347'; x.shadowBlur = 26; x.fillText('VS', 0, 0); x.restore(); }
    // iskry, liczby
    this.sp = this.sp.filter(p => p.l > 0).slice(-300);
    for (const p of this.sp) { p.vy += .22; p.x += p.vx; p.y += p.vy; p.vx *= .985; p.l -= p.dl; x.globalAlpha = clamp(p.l, 0, 1); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r * clamp(p.l, .3, 1), 0, TAU); x.fill(); }
    x.globalAlpha = 1;
    this.nums = this.nums.filter(n => n.t < 1);
    for (const n of this.nums) { n.t += dt * 1.1; x.globalAlpha = clamp(1.4 - n.t * 1.4, 0, 1); x.font = '900 ' + Math.round((n.crit ? 1.25 : .85) * Math.max(16, R * .55)) + 'px system-ui'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#000b'; x.strokeText(n.txt, n.x, n.y - n.t * R * 1.1); x.fillStyle = n.crit ? '#ffd76a' : '#fff'; x.fillText(n.txt, n.x, n.y - n.t * R * 1.1); }
    x.globalAlpha = 1;
    if (this.fa > 0) { g = x.createRadialGradient(W / 2, H * .6, 0, W / 2, H * .6, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(255,240,200,' + this.fa * .8 + ')'); g.addColorStop(1, 'rgba(255,90,60,0)'); x.fillStyle = g; x.fillRect(-20, -20, W + 40, H + 40); this.fa = Math.max(0, this.fa - dt * 2.4); }
    x.restore();
    // baner i dziennik
    const cd = this.countdown(); let tn = '', tc = '';
    if (r.phase === 'betting') { tn = !both ? (fa || fb ? 'Czekamy na drugiego zawodnika…' : 'Pusty ring, wejdź i walcz') : cd != null ? 'Obstawiaj! Start za ' + Math.max(0, cd).toFixed(1) + ' s' : 'Obstawiaj zwycięzcę'; tc = both ? 'go' : ''; }
    else if (run) { if (el < INTRO) { tn = '🥊 ' + (fa ? fa.u : '') + ' kontra ' + (fb ? fb.u : ''); tc = 'go'; } else if (last && !ended) { const who = res[last.f]; tn = (last.c ? '💥 CIOS KRYTYCZNY! ' : '🥊 ') + (who ? who.u : '') + ' trafia −' + last.d; tc = last.f; } else if (ended) { tn = '💀 K.O.!'; tc = 'win'; } else tn = 'Walka trwa…'; }
    else if (done) { tn = res.winner ? '🏆 Wygrywa ' + res.winner : 'Koniec walki'; tc = 'win'; }
    const bk = tn + '|' + tc; if (bk !== this.bnKey) { this.bnKey = bk; this.bn.textContent = tn; this.bn.className = 'rg-banner' + (tc ? ' ' + tc : ''); }
    const fk = fired + '|' + r.id + '|' + (done ? 'd' : '');
    if (fk !== this.fdKey) { this.fdKey = fk; this.fd.innerHTML = evs.slice(0, done ? evs.length : fired).reverse().map(e => { const w = res[e.f]; return '<div class="' + e.f + (e.c ? ' crit' : '') + '">' + (e.c ? '💥 ' : '🥊 ') + K.C.esc(w ? w.u : '?') + ' −' + e.d + (e.c ? ' (krytyk)' : '') + '</div>'; }).join('') || '<div>Czekamy na start…</div>'; }
    if (r.phase === 'betting') this.paint();
  }
}

A.register({ meta: { id: 'ring', ico: '🥊', name: 'Pojedynek', cls: 'g-ring', tag: 'Dwóch graczy walczy w ringu, a reszta obstawia zwycięzcę. Jak wyścig koni, ale z prawdziwymi osobami.' }, K: Ring });
})();
