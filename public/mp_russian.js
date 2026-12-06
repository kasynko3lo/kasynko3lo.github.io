/* =====================================================================
   ROSYJSKA RULETKA do ASTRA LIVE (id gry: 'russian')
   Wklej w 6 miejscach, opis w komentarzach [1]..[6].
   Kontrakt z serwerem (do dopisania w SQL, patrz niżej):
     RPC:  mp_rr_bet({ p_amount })
     mp_state('russian') -> { now, round:{ id, phase, bet_end, start, pot, result }, bets:[{u,a,m,me,p}], history:[{loser,pot}] }
     result (dostępny od fazy 'running'):
        { order: ['nick1','nick2',...],   // losowa kolejność graczy
          bullet: 0..5,                   // komora z kulą (losuje serwer)
          loser: 'nick' }                 // = order[bullet % order.length]
     Strzały idą kolejno: strzał j bierze order[j % n], komora j. Kto trafi komorę 'bullet', odpada.
     Reszta dzieli pulę (stawka przegranego minus prowizja) proporcjonalnie do stawek, w b.p.
     Start rundy gdy dołączy 2. gracz (bet_end ustawiane jak w Jackpot). Max 6 graczy.
     Faza 'running' musi trwać min. 9 s (RR_MS poniżej).
   ===================================================================== */

/* [1] CSS: wklej na samej górze pliku, obok pozostałych wstrzykiwanych styli */
{const s=document.createElement('style');s.textContent=`
.mp-tile.g-rr{--g:#ff3b5c44;--gb:#ff3b5caa}
.mp-stage.rr{position:relative;aspect-ratio:16/10;min-height:340px;overflow:hidden;background:radial-gradient(90% 70% at 50% 0%,#3d101b,transparent 70%),radial-gradient(120% 80% at 50% 120%,#2a0a10aa,transparent 70%),linear-gradient(180deg,#140709,#070305)}
@media(max-width:600px){.mp-stage.rr{aspect-ratio:1/1;min-height:340px}}
.mp-stage.rr canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rr-pot{position:absolute;left:12px;top:10px;z-index:4;padding:6px 14px;border-radius:14px;background:#000a;border:1px solid #ffd76a55;text-align:center;pointer-events:none}
.rr-pot small{display:block;font:800 10px Figtree,system-ui,sans-serif;letter-spacing:.2em;color:#e8c97a}
.rr-pot b{font:900 20px Figtree,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.rr-turn{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:5;max-width:92%;padding:8px 18px;border-radius:99px;background:#000b;border:2px solid #ffffff33;color:#e6f1ff;font:800 14px Figtree,system-ui,sans-serif;letter-spacing:.03em;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;transition:border-color .2s,color .2s,box-shadow .2s}
.rr-turn:empty{display:none}
.rr-turn.go{border-color:#ffd76a;color:#ffd76a;box-shadow:0 0 22px #ffd76a77}
.rr-turn.safe{border-color:#5dffa0;color:#5dffa0;box-shadow:0 0 22px #5dffa077}
.rr-turn.dead{border-color:#ff3b5c;color:#ff8a9c;box-shadow:0 0 26px #ff3b5caa}
.rr-pop{position:absolute;left:50%;top:44%;z-index:9;pointer-events:none;font:900 clamp(44px,13vw,104px) Figtree,system-ui,sans-serif;letter-spacing:.04em;animation:rrPop 1.4s cubic-bezier(.2,.9,.3,1.1) forwards;white-space:nowrap}
.rr-pop.bang{color:#ff3b5c;text-shadow:0 0 30px #ff3b5c,0 0 70px #ff6a1a,0 4px 0 #5a0a18}
.rr-pop.klik{font-size:clamp(30px,8vw,60px);color:#cfe3f5;text-shadow:0 0 18px #8fe8ff,0 3px 0 #0a1826}
@keyframes rrPop{0%{opacity:0;transform:translate(-50%,-50%) scale(.3) rotate(-8deg)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.25) rotate(2deg)}28%{transform:translate(-50%,-50%) scale(1) rotate(0)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-60%) scale(1.05)}}
.rr-seats{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:12px 0 4px;min-height:44px}
.rr-seat{display:flex;align-items:center;gap:7px;padding:5px 12px 5px 5px;border-radius:99px;background:#0e1824;border:2px solid #ffffff1f;color:#cfe3f5;font:800 12px Figtree,system-ui,sans-serif;transition:transform .2s,border-color .2s,box-shadow .2s,background .2s,opacity .2s}
.rr-seat .no{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#ffffff14;font-size:10px;color:#8aa0b6}
.rr-seat .av{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;overflow:hidden}
.rr-seat .av>*{max-width:100%;max-height:100%}
.rr-seat.me{border-color:#8fe8ff88}
.rr-seat.n{border-color:#ffd76a;box-shadow:0 0 20px #ffd76acc;transform:translateY(-4px) scale(1.06);background:#2a2208}
.rr-seat.s{border-color:#5dffa0;color:#5dffa0;background:#0b2a1a}
.rr-seat.d{border-color:#ff3b5c;background:#3a0f1a;color:#ff8a9c;opacity:.85}
.rr-seat.d b{text-decoration:line-through}
.rr-seat i{font-style:normal;font-size:13px}
@media(prefers-reduced-motion:reduce){.rr-pop{animation-duration:.01s}}
`;document.head.appendChild(s);}

/* [2] GAMES: dopisz na końcu tablicy (po 'stocks'):
  { id: 'russian', ico: '🔫', name: 'Rosyjska ruletka', cls: 'g-rr', tag: 'Rewolwer ma 6 komór i jedną kulę. Gracze naciskają spust po kolei, kto przeżyje, dzieli pulę.' }
*/

/* [3] BET_SECS: dopisz  russian: 20  (np. { crash: 8, roulette: 20, jackpot: 25, stocks: 10, russian: 20 }) */

/* [4] ERR: zmień tekst mp_full na:  mp_full: 'Stół jest pełny.'  (rosyjska ruletka ma max 6 graczy) */

/* [5] Klasa: wklej tuż PRZED komentarzem "hub i montowanie" */
const RR_MS = 9000, RR_SPIN = 1500, RR_AFTER = 1800;
class Russian extends Table {
  constructor() {
    super('russian'); this.parts = []; this.puffs = []; this.rings = []; this.flash = 0; this.rid = null; this.fx = null; this.sc = null; this.scId = null;
    this.seatKey = ''; this.stKey = ''; this.names = []; this.myName = null; this.pt = 0; this.geo = null; this.tnKey = '';
    this.dust = []; for (let i = 0; i < 40; i++) this.dust.push({ x: Math.random(), y: Math.random(), s: Math.random() * 1.8 + .4, p: Math.random() * 6 });
  }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 450 : 1500; }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage rr" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="rr-pot"><small>PULA</small><b id="hp">0</b></div><div class="rr-turn" id="tn"></div></div>' +
      '<div class="rr-seats" id="sx"></div><div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Twoja stawka</span><b id="my">0 PLN*</b></div><div class="mp-info"><span>Szansa przeżycia</span><b id="ch">–</b></div>' +
      '<button class="mp-cta" id="go" type="button">Dołącz do gry</button>' +
      '<small class="mp-empty">Rewolwer ma 6 komór i jedną kulę. Gracze naciskają spust po kolei. Kto trafi kulę, odpada, a reszta dzieli pulę (minus 5% prowizji). Start, gdy dołączy drugi gracz. Max 6 graczy.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze przy stole</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.hs = q('#hs', this.el); this.pl = q('#pl', this.el); this.sx = q('#sx', this.el); this.tn = q('#tn', this.el);
    this.am = q('#am', this.el); this.go = q('#go', this.el); this.hp = q('#hp', this.el);
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => this.act(() => C.rpc('mp_rr_bet', { p_amount: Math.floor(+this.am.value || 0) }), 'open');
  }
  newRound() { this.fx = null; this.parts.length = 0; this.puffs.length = 0; this.rings.length = 0; this.flash = 0; this.seatKey = ''; this.stKey = ''; this.sc = null; this.scId = null; }
  phase(from, to) {
    if (to === 'running') { C.sfx('roll'); launch(this.st, 'OBRACAMY!', 'Zakłady zamknięte'); }
    if (to === 'done' && from === 'running') {
      const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
      if (stake > 0) setTimeout(() => { if (!this.dead) this.settleFx(stake, pay); }, 700);
    }
  }
  sched(r) {
    const res = r.result; if (!res || !Array.isArray(res.order) || !res.order.length) return null;
    if (this.scId === r.id && this.sc) return this.sc;
    const n = res.order.length, k = clamp(Math.floor(Number(res.bullet)) || 0, 0, 5), shots = k + 1;
    const slot = clamp((RR_MS - RR_SPIN - RR_AFTER) / (shots + .6), 560, 1100), st = []; let t = RR_SPIN;
    for (let j = 0; j < shots; j++) { const L = j === k ? slot * 1.6 : slot; st.push({ j, s: t, L, fire: t + L * (j === k ? .9 : .78), who: res.order[j % n] }); t += L; }
    this.scId = r.id; return this.sc = { n, k, shots, st, order: res.order, end: t };
  }
  paint() {
    if (!this.s) return;
    const r = this.s.round, me = this.mine()[0], open = r.phase === 'betting' && (!r.bet_end || now() < r.bet_end), full = this.s.bets.length >= 6;
    const txt = me ? 'Jesteś w grze ✓  ' + fmt(me.m) + ' PLN*' : open ? (full ? 'Stół pełny' : 'Dołącz za ' + fmt(Math.floor(+this.am.value || 0)) + ' PLN*') : r.phase === 'betting' ? 'Zakłady zamknięte' : r.phase === 'running' ? 'Gra trwa…' : 'Następna runda wkrótce';
    const dis = !open || !!me || full || !!this.acting, cls = 'mp-cta' + (me ? ' ok' : '');
    if (this.go.textContent !== txt) this.go.textContent = txt;
    if (this.go.className !== cls) this.go.className = cls;
    if (this.go.disabled !== dis) this.go.disabled = dis;
  }
  render() {
    const s = this.s, r = s.round, bets = s.bets, mine = this.mine()[0], n = bets.length, pot = bets.reduce((a, b) => a + b.m, 0), done = r.phase === 'done';
    this.st.dataset.ph = r.phase; this.myName = mine ? mine.u : null;
    this.hp.textContent = fmt(pot);
    q('#my', this.el).textContent = fmt(mine ? mine.m : 0) + ' PLN*';
    q('#ch', this.el).textContent = mine && n > 1 ? Math.round((1 - 1 / n) * 100) + '%' : '–';
    q('#pc', this.el).textContent = n;
    this.pl.innerHTML = n ? bets.map(b => {
      const net = (b.p || 0) - b.m;
      return '<div class="mp-row' + (b.me ? ' me' : '') + (done ? (net > 0 ? ' won' : ' lost') : '') + '"><span class="av">' + avatar(b) + '</span><b>' + C.esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' +
        (done ? (net > 0 ? '+' + fmt(net) + ' PLN*' : b.p > 0 ? 'zwrot' : '−' + fmt(b.m) + ' PLN*') : 'w grze…') + '</em></div>';
    }).join('') : '<p class="mp-empty">Pusty stół. Dołącz pierwszy!</p>';
    // miejsca przy stole (kolejność strzałów po starcie)
    const res = r.phase !== 'betting' && r.result && Array.isArray(r.result.order) ? r.result.order : null;
    const names = res || bets.map(b => b.u), by = new Map(bets.map(b => [b.u, b])), key = names.join('|') + '#' + bets.map(b => b.m).join(',');
    this.names = names;
    if (key !== this.seatKey) {
      this.seatKey = key; this.stKey = '';
      this.sx.innerHTML = names.length ? names.map((u, i) => { const b = by.get(u) || { u, a: null, m: 0 };
        return '<div class="rr-seat"><span class="no">' + (i + 1) + '</span><span class="av">' + avatar(b) + '</span><b>' + C.esc(u) + '</b><i></i></div>'; }).join('') : '<p class="mp-empty">Czekamy na graczy…</p>';
    }
    this.hs.innerHTML = s.history.map(h => h && h.loser ? '<span class="hi" title="' + C.esc(h.loser) + '">💀 ' + C.esc(String(h.loser).slice(0, 10)) + ' · ' + fmt(h.pot) + '</span>' : '').join('');
    this.paint();
  }
  pop(txt, cls) { const d = document.createElement('div'); d.className = 'rr-pop ' + cls; d.textContent = txt; this.st.appendChild(d); setTimeout(() => d.remove(), 1500); }
  trigger(sc, i) {
    const g = this.geo || { cx: 0, cy: 0, R: 50 }, ox = g.cx, oy = g.cy - g.R * .72, bang = i === sc.k;
    if (bang) {
      C.sfx('boom'); this.flash = 1; flash(this.st, 'lose'); this.pop('BANG!', 'bang');
      if (!reduce()) {
        this.st.classList.add('mp-shake'); setTimeout(() => this.st.classList.remove('mp-shake'), 600);
        for (let n = 0; n < 46; n++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, sp = 3 + Math.random() * 9; this.parts.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1, c: ['#fff4c2', '#ffb347', '#ff6a1a', '#ff3b5c'][n % 4], r: 1.5 + Math.random() * 3 }); }
        for (let n = 0; n < 16; n++) this.puffs.push({ x: ox + (Math.random() - .5) * 30, y: oy, vx: (Math.random() - .5) * 1.4, vy: -.6 - Math.random() * 1.2, r: 10 + Math.random() * 16, l: 1 });
      }
    } else { C.sfx('click'); this.rings.push({ x: ox, y: oy, l: 1 }); this.pop('KLIK', 'klik'); }
  }
  drawCyl(x, R, rot, alpha, reveal, k, heat) {
    const TAU = Math.PI * 2; x.save(); x.globalAlpha = alpha;
    let g = x.createRadialGradient(-R * .3, -R * .35, R * .1, 0, 0, R); g.addColorStop(0, '#d5dee8'); g.addColorStop(.4, '#85919f'); g.addColorStop(.85, '#39414b'); g.addColorStop(1, '#1b2026');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill(); x.lineWidth = 3; x.strokeStyle = '#0a0d11'; x.stroke();
    x.rotate(rot);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - Math.PI / 2 + TAU / 12; x.fillStyle = '#0a0d12bb'; x.beginPath(); x.arc(Math.cos(a) * R * .99, Math.sin(a) * R * .99, R * .13, 0, TAU); x.fill(); }
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 - Math.PI / 2, px = Math.cos(a) * R * .62, py = Math.sin(a) * R * .62, cr = R * .2;
      g = x.createRadialGradient(px - cr * .3, py - cr * .3, cr * .2, px, py, cr * 1.25); g.addColorStop(0, '#aab5c1'); g.addColorStop(1, '#2a3139');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, cr * 1.22, 0, TAU); x.fill();
      g = x.createRadialGradient(px, py, 0, px, py, cr); g.addColorStop(0, '#000'); g.addColorStop(.7, '#05080b'); g.addColorStop(1, '#1a2027');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, cr, 0, TAU); x.fill();
      x.save(); x.translate(px, py); x.rotate(-rot); x.fillStyle = '#ffffff40'; x.font = '800 ' + Math.max(9, Math.round(R * .08)) + 'px system-ui'; x.textAlign = 'center'; x.fillText(String(i + 1), 0, cr * 1.2 + R * .07); x.restore();
      if (reveal && i === k) {
        x.save(); if (heat > 0) { x.shadowColor = '#ffb347'; x.shadowBlur = 26 * heat; }
        g = x.createRadialGradient(px - cr * .25, py - cr * .25, cr * .1, px, py, cr * .85); g.addColorStop(0, '#fff3b0'); g.addColorStop(.55, '#d4a017'); g.addColorStop(1, '#6e4f04');
        x.fillStyle = g; x.beginPath(); x.arc(px, py, cr * .86, 0, TAU); x.fill(); x.restore();
        x.fillStyle = '#4a3302'; x.beginPath(); x.arc(px, py, cr * .3, 0, TAU); x.fill(); x.strokeStyle = '#fff3b088'; x.lineWidth = 1.5; x.stroke();
      }
    }
    g = x.createRadialGradient(-R * .05, -R * .05, R * .02, 0, 0, R * .17); g.addColorStop(0, '#e8eef5'); g.addColorStop(1, '#4a5560');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * .17, 0, TAU); x.fill(); x.strokeStyle = '#0a0d11'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#10151b'; x.beginPath(); x.arc(0, 0, R * .06, 0, TAU); x.fill();
    x.restore();
  }
  frame(t) {
    const r = this.s.round, { x, W, H } = this.fitCanvas(), TAU = Math.PI * 2, cx = W / 2, cy = H * .5, R = Math.min(W * .34, H * .32);
    const dt = Math.min(.1, (t - (this.pt || t)) / 1000); this.pt = t; this.geo = { cx, cy, R };
    if (this.rid !== r.id) { this.rid = r.id; this.fx = null; }
    const sc = r.phase !== 'betting' ? this.sched(r) : null, el = r.phase === 'running' ? now() - r.start : r.phase === 'done' ? 1e9 : 0;
    let rot = t * 0.00025, ham = 0, curJ = -1, k = sc ? sc.k : -1, fired = 0;
    if (sc) {
      if (el < RR_SPIN) { const p = clamp(el / RR_SPIN, 0, 1), e = 1 - Math.pow(1 - p, 3); rot = (1 - e) * 5 * TAU; }
      else {
        rot = 0;
        for (const s of sc.st) if (el >= s.s) {
          curJ = s.j; const u = (el - s.s) / s.L;
          if (s.j > 0) { const p = clamp(u / .4, 0, 1), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; rot = -(s.j - 1 + e) * TAU / 6; } else rot = 0;
          ham = u < .4 ? 0 : clamp((u - .4) / .3, 0, 1);
          if (el >= s.fire) { ham = el - s.fire < 120 ? 1 - (el - s.fire) / 120 : 0; fired = s.j + 1; }
        }
      }
      if (this.fx == null) this.fx = fired;
      while (this.fx < fired) this.trigger(sc, this.fx++);
    }
    const reveal = !!sc && fired >= sc.shots;
    // kurz w snopie światła
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe9b830'); g.addColorStop(.6, '#ffb34710'); g.addColorStop(1, '#0000');
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - W * .06, 0); x.lineTo(cx + W * .06, 0); x.lineTo(cx + W * .5, H); x.lineTo(cx - W * .5, H); x.closePath(); x.fill();
    for (const d of this.dust) { x.globalAlpha = .12 + .25 * Math.abs(Math.sin(t / 1200 + d.p)); x.fillStyle = '#ffe3a8'; x.fillRect(d.x * W + Math.sin(t / 3000 + d.p) * 8, (d.y * H + t * .01 * d.s) % H, d.s, d.s); }
    x.globalAlpha = 1;
    // cień pod bębenkiem
    x.fillStyle = '#000a'; x.beginPath(); x.ellipse(cx, cy + R * 1.12, R * 1.05, R * .14, 0, 0, TAU); x.fill();
    // bębenek
    x.save(); x.translate(cx, cy);
    if (sc && el < RR_SPIN * .8) { this.drawCyl(x, R, rot + .35, .16, false, k, 0); this.drawCyl(x, R, rot + .17, .2, false, k, 0); }
    this.drawCyl(x, R, rot, 1, reveal, k, this.flash);
    x.restore();
    // szkielet, wskaźnik, kurek
    g = x.createLinearGradient(cx - R * .2, 0, cx + R * .2, 0); g.addColorStop(0, '#2a3139'); g.addColorStop(.5, '#9aa6b3'); g.addColorStop(1, '#2a3139');
    x.fillStyle = g; x.strokeStyle = '#0a0d11'; x.lineWidth = 2; x.beginPath(); x.rect(cx - R * .17, cy - R * 1.2, R * .34, R * .24); x.fill(); x.stroke();
    x.fillStyle = '#ffd76a'; x.shadowColor = '#ffd76a'; x.shadowBlur = 10; x.beginPath(); x.moveTo(cx - R * .07, cy - R * .97); x.lineTo(cx + R * .07, cy - R * .97); x.lineTo(cx, cy - R * .87); x.closePath(); x.fill(); x.shadowBlur = 0;
    x.save(); x.translate(cx, cy - R * 1.2); x.rotate(-ham * .55); x.fillStyle = '#56616d'; x.strokeStyle = '#0a0d11'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(-R * .06, 0); x.lineTo(R * .06, 0); x.lineTo(R * .05, -R * .22); x.lineTo(R * .14, -R * .28); x.lineTo(-R * .05, -R * .28); x.closePath(); x.fill(); x.stroke(); x.restore();
    // efekty
    if (this.flash > 0) {
      const fy = cy - R * .72; g = x.createRadialGradient(cx, fy, 0, cx, fy, R * 1.7);
      g.addColorStop(0, 'rgba(255,244,194,' + this.flash + ')'); g.addColorStop(.3, 'rgba(255,150,40,' + this.flash * .6 + ')'); g.addColorStop(1, 'rgba(255,60,40,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, H); this.flash = Math.max(0, this.flash - dt * 2.6);
    }
    this.puffs = this.puffs.filter(p => p.l > 0);
    for (const p of this.puffs) { p.x += p.vx; p.y += p.vy; p.l -= .012; x.fillStyle = 'rgba(190,190,200,' + (p.l * .3) + ')'; x.beginPath(); x.arc(p.x, p.y, p.r * (1 + (1 - p.l) * 1.6), 0, TAU); x.fill(); }
    this.parts = this.parts.filter(p => p.l > 0);
    for (const p of this.parts) { p.vy += .25; p.x += p.vx; p.y += p.vy; p.vx *= .98; p.l -= .02; x.globalAlpha = clamp(p.l, 0, 1); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
    this.rings = this.rings.filter(p => p.l > 0);
    for (const p of this.rings) { p.l -= .04; x.strokeStyle = 'rgba(93,255,160,' + clamp(p.l, 0, 1) + ')'; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, R * .15 + (1 - p.l) * R * .55, 0, TAU); x.stroke(); }
    if (reveal) { g = x.createRadialGradient(cx, cy, H * .3, cx, cy, H * .85); g.addColorStop(0, 'rgba(120,0,20,0)'); g.addColorStop(1, 'rgba(120,0,20,.45)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    // statusy miejsc
    const names = this.names, stat = names.map(() => 'w');
    if (sc && names.length === sc.n) {
      for (const s of sc.st) if (el >= s.fire) { const i = s.j % sc.n; stat[i] = s.j === sc.k ? 'd' : stat[i] === 'd' ? 'd' : 's'; }
      if (reveal) for (let i = 0; i < stat.length; i++) if (stat[i] !== 'd') stat[i] = 's';
      if (!reveal && curJ >= 0 && el >= RR_SPIN && el < sc.st[curJ].fire) stat[curJ % sc.n] = 'n';
    }
    const sk = stat.join(''); if (sk !== this.stKey && this.sx.children.length === names.length) {
      this.stKey = sk;
      [...this.sx.children].forEach((e, i) => { e.className = 'rr-seat' + (names[i] === this.myName ? ' me' : '') + (stat[i] !== 'w' ? ' ' + stat[i] : ''); const m = e.querySelector('i'); if (m) m.textContent = stat[i] === 'd' ? '💀' : stat[i] === 's' ? '✓' : stat[i] === 'n' ? '🔫' : ''; });
    }
    // pasek tury
    let tn = '', tc = '';
    if (r.phase === 'betting') { const cd = this.countdown(); tn = cd != null ? 'Start za ' + Math.max(0, cd).toFixed(1) + ' s' : this.s.bets.length > 1 ? 'Zaraz start' : this.s.bets.length ? 'Czekam na drugiego gracza…' : 'Pusty stół, dołącz pierwszy'; }
    else if (sc) {
      if (el < RR_SPIN) tn = 'Kręcimy bębenkiem…';
      else if (curJ >= 0) {
        const c = sc.st[curJ];
        if (el < c.fire) { tn = '🔫 ' + c.who + ' naciska spust…'; tc = 'go'; }
        else if (c.j === sc.k) { tn = '💀 ' + c.who + ' odpada. Reszta dzieli pulę'; tc = 'dead'; }
        else { tn = '✓ ' + c.who + ' przeżywa'; tc = 'safe'; }
      }
    } else if (r.phase === 'running') tn = 'Losowanie…';
    const tk = tn + '|' + tc; if (tk !== this.tnKey) { this.tnKey = tk; this.tn.textContent = tn; this.tn.className = 'rr-turn' + (tc ? ' ' + tc : ''); }
    if (r.phase === 'betting') this.paint();
  }
}

/* [6] open(): w mapie klas dopisz  russian: Russian
   const K = { crash: Crash, roulette: Roulette, jackpot: Jackpot, stocks: Stocks, russian: Russian }[id] */
