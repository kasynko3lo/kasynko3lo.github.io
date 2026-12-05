// ASTRA ARENA: 12 gier "Gracz vs Bot ASTRA" dla strony Bitwy.
// Każda gra działa w przeglądarce, ma animacje i opcjonalną stawkę (0 = trening).
// Stawka korzysta z tych samych funkcji portfela co zwykłe gry kasyna (casino_wallet_change / casino_record_round).
(() => {
'use strict';

/* ---------- narzędzia ---------- */
const rnd = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
const R = n => Math.floor(rnd() * n);
const pick = a => a[R(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const gInt = (m, sd, lo, hi) => clamp(Math.round(m + gauss() * sd), lo, hi);
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('pl-PL');
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- lista gier ---------- */
const GAMES = [
  { id: 'dice', icon: '🎲', name: 'Kości 1v1', desc: 'Pojedynek dwóch rzutów. Wyższa suma wygrywa pulę.', tag: 'ONLINE', pvp: true },
  { id: 'coin', icon: '🪙', name: 'Orzeł czy reszka', desc: 'Do dwóch wygranych. Wybierz stronę monety i wygraj rzut.', rules: ['Przed każdym rzutem wybierasz orła albo reszkę.', 'Trafiony rzut = punkt dla Ciebie, pudło = punkt dla bota.', 'Pierwszy do 2 punktów wygrywa.'] },
  { id: 'aim', icon: '🎯', name: 'Celność', desc: 'Strzelaj w ruchomą tarczę. 5 strzałów, liczy się suma.', rules: ['Tarcza przesuwa się po polu i z każdym strzałem jest szybsza.', 'Kliknij (dotknij) pole, aby oddać strzał, im bliżej środka, tym więcej punktów (max 10).', 'Bot strzela po każdym Twoim strzale. Wygrywa wyższa suma.'] },
  { id: 'bj', icon: '🃏', name: 'Blackjack Duel', desc: 'Zbliż się do 21 bliżej niż bot, ale nie przekrocz.', rules: ['Dobieraj karty lub spasuj. Powyżej 21 przegrywasz.', 'Bot dobiera do 17 i dopiero wtedy odkrywa karty.', 'Wyższa suma (max 21) wygrywa, remis zwraca stawkę.'] },
  { id: 'mines', icon: '💣', name: 'Minefield', desc: 'Zbieraj diamenty na polu z minami i zdecyduj, kiedy się zatrzymać.', rules: ['Pole 5×5 ma 5 min. Każdy bezpieczny kafelek to +1 💎.', 'Możesz w każdej chwili zatrzymać się i zabrać punkty.', 'Mina = 0 punktów. Bot gra własne pole, wygrywa więcej diamentów.'] },
  { id: 'race', icon: '🏁', name: 'Wyścig', desc: 'Klikaj jak szalony i dojedź do mety przed botem.', rules: ['Po sygnale START tapuj przycisk (lub spację) tak szybko, jak potrafisz.', 'Każde kliknięcie popycha Twój bolid do przodu.', 'Kto pierwszy dojedzie do mety, wygrywa.'] },
  { id: 'rps', icon: '✂️', name: 'Papier, kamień, nożyce', desc: 'Klasyczny pojedynek do trzech punktów.', rules: ['Wybierz ✊ kamień, ✋ papier lub ✌️ nożyce.', 'Remis powtarza rundę.', 'Pierwszy do 3 punktów wygrywa.'] },
  { id: 'memory', icon: '🧠', name: 'Pamięć', desc: 'Powtarzaj coraz dłuższe sekwencje szybciej niż bot.', rules: ['Zapamiętaj kolejność świecących pól i powtórz ją.', 'Z każdym poziomem sekwencja jest dłuższa.', 'Kto wytrwa dłużej, wygrywa. Ten sam poziom = remis.'] },
  { id: 'reflex', icon: '⚡', name: 'Refleks', desc: 'Kto pierwszy zareaguje na sygnał? Do dwóch wygranych.', rules: ['Czekaj na zielony sygnał, nie klikaj za wcześnie!', 'Falstart oznacza punkt dla bota.', 'Szybszy czas reakcji wygrywa rundę, do 2 punktów.'] },
  { id: 'cards', icon: '🔢', name: 'Wyższa karta', desc: 'Pięć rund losowania kart. Wyższa karta zdobywa punkt.', rules: ['W każdej rundzie widzisz swoją kartę, karta bota jest zakryta.', 'Raz na grę możesz wymienić swoją kartę.', 'Po 5 rundach wygrywa więcej punktów.'] },
  { id: 'words', icon: '🔤', name: 'Słowne starcie', desc: 'Rozszyfruj pomieszane słowa szybciej niż bot.', rules: ['5 rund. W każdej układasz słowo z pomieszanych liter (bez polskich znaków też zadziała).', 'Kto pierwszy poda poprawne słowo, ten zdobywa punkt.', 'Po 8 sekundach pojawia się podpowiedź.'] },
  { id: 'bowling', icon: '🎳', name: 'Kręgle', desc: 'Trzy rundy, w każdej do dwóch rzutów. Powal jak najwięcej kręgli.', rules: ['Znacznik biega po torze, kliknij, gdy jest na środku.', 'W rundzie masz 2 rzuty (strike kończy rundę).', 'Wygrywa więcej powalonych kręgli po 3 rundach.'] },
  { id: 'archery', icon: '🏹', name: 'Łucznictwo', desc: 'Wstrzymaj oddech, uwzględnij wiatr i trafiaj w dziesiątkę.', rules: ['Celownik drży. Przytrzymaj, aby się uspokoić (oddech jest ograniczony).', 'Puść, aby wystrzelić. Wiatr znosi strzałę w bok.', '5 strzał, wygrywa wyższa suma.'] }
];

/* ---------- karty ---------- */
const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const newDeck = () => { const d = []; SUITS.forEach(s => RANKS.forEach((r, i) => d.push({ r, s, v: i + 2 }))); return shuffle(d); };
const cardHTML = (c, open) => `<div class="pcard${open ? ' open' : ''}${c.s === '♥' || c.s === '♦' ? ' red' : ''}"><div class="pface pfront"><b>${c.r}</b><i>${c.s}</i><em>${c.s}</em></div><div class="pface pback"><span>A</span></div></div>`;

/* ---------- silnik ---------- */
let cur = null;
function close() { if (cur) { cur.destroy(); cur = null; } }

function open(root, id, ctx) {
  close();
  const meta = GAMES.find(g => g.id === id);
  if (!meta || meta.pvp) return;
  const inst = { alive: true, timers: new Set(), listeners: [], destroy() { this.alive = false; this.timers.forEach(clearTimeout); this.timers.clear(); this.listeners.forEach(([t, e, f, o]) => t.removeEventListener(e, f, o)); this.listeners = []; if (this.raf) cancelAnimationFrame(this.raf); root.innerHTML = ''; } };
  cur = inst;
  let stake = 0;
  const pvp = ctx.pvp || null;
  const bal = () => Number(ctx.getBalance()) || 0;

  root.innerHTML = '<section class="arena" data-game="' + id + '"><div class="ar-top"><button class="btn ghost sm" type="button" data-ar="back">← Wszystkie gry</button><span class="ar-tag">' + (pvp ? 'POJEDYNEK ONLINE' : 'VS BOT ASTRA') + '</span></div><div class="ar-body"></div></section>';
  const body = root.querySelector('.ar-body');
  root.querySelector('[data-ar="back"]').onclick = () => { close(); ctx.exit(); };
  if (pvp) root.querySelector('[data-ar="back"]').remove();
  const track = (t, e, f, o) => { t.addEventListener(e, f, o); inst.listeners.push([t, e, f, o]); };

  /* ----- lobby gry ----- */
  function lobby() {
    if (!inst.alive) return;
    if (inst.raf) { cancelAnimationFrame(inst.raf); inst.raf = 0; }
    const maxS = Math.max(0, Math.min(100000, Math.floor(bal())));
    if (stake > maxS) stake = maxS;
    body.innerHTML = '<div class="ar-lobby"><div class="ar-lobby-icon">' + meta.icon + '</div><span class="eyebrow">TRYB: GRACZ VS BOT</span><h2>' + esc(meta.name) + '</h2><p class="mut">' + esc(meta.desc) + '</p>' +
      '<ul class="ar-rules">' + meta.rules.map((r, i) => '<li style="--i:' + i + '"><b>' + (i + 1) + '</b>' + esc(r) + '</li>').join('') + '</ul>' +
      '<div class="ar-stakebox"><label>Stawka w PLN* <small>(0 = trening bez ryzyka)</small><input id="arStake" type="number" min="0" max="' + maxS + '" step="1" value="' + stake + '" inputmode="numeric"></label>' +
      '<div class="stake-presets">' + [0, 25, 50, 100, 250].map(v => '<button type="button" data-s="' + v + '">' + v + '</button>').join('') + '<button type="button" data-s="max">MAX</button></div>' +
      '<p class="ar-pot" id="arPot"></p></div><button class="btn ar-start" id="arGo" type="button">▶ Zagraj</button><p class="virtual-note">* PLN to wyłącznie wirtualne punkty w grze — bez wpłat i wypłat. Wygrana = stawka ×2, remis = zwrot.</p></div>';
    const inp = body.querySelector('#arStake'), pot = body.querySelector('#arPot');
    const sync = () => { stake = clamp(Math.floor(Number(inp.value) || 0), 0, maxS); pot.innerHTML = stake ? 'Stawiasz <b>' + fmt(stake) + ' PLN*</b> · do wygrania <b>' + fmt(stake * 2) + ' PLN*</b> · saldo: ' + fmt(bal()) : 'Tryb treningowy: bez stawki, bez ryzyka. Saldo: ' + fmt(bal()) + ' PLN*'; };
    inp.oninput = sync; sync();
    body.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const v = b.dataset.s; inp.value = v === 'max' ? maxS : Math.min(+v, maxS); sync(); ctx.sfx('click'); });
    body.querySelector('#arGo').onclick = start;
  }

  async function start() {
    const btn = body.querySelector('#arGo'); if (btn) btn.disabled = true;
    if (stake > 0) {
      if (stake > bal()) { ctx.toast('Masz za mało PLN na tę stawkę.', 1); return lobby(); }
      try { await ctx.wallet(-stake); } catch (e) { ctx.toast((e && e.message) || 'Nie udało się pobrać stawki.', 1); return lobby(); }
    }
    if (!inst.alive) return;
    play();
  }

  /* ----- plansza gry ----- */
  function play() {
    const me = ctx.user || { name: 'Ty', avatar: '🦊' };
    body.innerHTML = '<div class="ar-game"><div class="ar-versus"><div class="ar-side you"><span class="av">' + (me.html || esc(me.avatar)) + '</span><b>' + esc(me.name) + '</b><div class="ar-score" id="arP">0</div></div>' +
      '<div class="ar-vs"><span>VS</span><small>' + (pvp ? 'ONLINE' : stake ? fmt(stake * 2) + ' PLN*' : 'TRENING') + '</small></div>' +
      '<div class="ar-side bot">' + (pvp ? '<span class="av bot">👥</span><b>Rywale</b><div class="ar-score" id="arB">—</div>' : '<span class="av bot">🤖</span><b>Bot ASTRA</b><div class="ar-score" id="arB">0</div>') + '</div></div>' +
      '<div class="ar-stage" id="arStage"></div><p class="ar-msg" id="arMsg"> </p></div>';
    const stage = body.querySelector('#arStage'), msgEl = body.querySelector('#arMsg');
    let finished = false, myScore = 0;
    const setScore = (el, v) => { if (el.textContent === String(v)) return; el.textContent = v; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
    const api = {
      stage,
      pvp: !!pvp,
      msg(t, cls) { if (pvp && /Bot/.test(t)) return; msgEl.textContent = t; msgEl.className = 'ar-msg' + (cls ? ' ' + cls : ''); msgEl.classList.remove('pop'); void msgEl.offsetWidth; msgEl.classList.add('pop'); },
      score(p, b) { if (pvp && p !== undefined) { myScore = parseFloat(p) || 0; ctx.pvp.progress(myScore); } if (p !== undefined) setScore(body.querySelector('#arP'), p); if (b !== undefined && !pvp) setScore(body.querySelector('#arB'), b); },
      sleep(ms) { return new Promise(res => { const t = setTimeout(() => { inst.timers.delete(t); if (inst.alive) res(); }, reduceMotion() ? Math.min(ms, 60) : ms); inst.timers.add(t); }); },
      wait(el, ev) { return new Promise(res => { const f = e => { el.removeEventListener(ev || 'click', f); res(e); }; el.addEventListener(ev || 'click', f); inst.listeners.push([el, ev || 'click', f]); }); },
      on: track,
      raf(fn) { let last = performance.now(); const loop = t => { if (!inst.alive || finished) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; if (fn(dt, t / 1000) === false) return; inst.raf = requestAnimationFrame(loop); }; inst.raf = requestAnimationFrame(loop); },
      stopRaf() { if (inst.raf) cancelAnimationFrame(inst.raf); inst.raf = 0; },
      sfx: ctx.sfx, rnd, R, pick, shuffle, clamp, gInt,
      float(host, text, x, y, cls) { const f = document.createElement('div'); f.className = 'ar-float ' + (cls || ''); f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px'; host.appendChild(f); setTimeout(() => f.remove(), 1100); },
      finish(res, note) { if (finished || !inst.alive) return; finished = true; api.stopRaf(); if (pvp) { ctx.pvp.submit(id === 'bj' && myScore > 21 ? 0 : myScore); return; } settle(res, note, stage); }
    };
    ENGINE[id](api);
  }

  /* ----- rozliczenie ----- */
  async function settle(res, note, stage) {
    let err = '';
    if (stake > 0) {
      const pay = async fn => { try { await fn(); return true; } catch (e) { try { await fn(); return true; } catch (e2) { err = (e2 && e2.message) || 'Błąd księgowania.'; return false; } } };
      if (res === 'win') await pay(() => ctx.wallet(stake * 2));
      else if (res === 'draw') await pay(() => ctx.wallet(stake));
      if (res !== 'draw') { try { await ctx.record(id, res === 'win', res === 'win' ? stake : -stake); } catch (_) {} }
    }
    if (!inst.alive) return;
    const T = { win: ['🏆', 'WYGRANA!', 'win'], lose: ['💀', 'PRZEGRANA', 'lose'], draw: ['🤝', 'REMIS', 'draw'] }[res];
    const money = stake ? (res === 'win' ? '+' + fmt(stake) + ' PLN*' : res === 'lose' ? '−' + fmt(stake) + ' PLN*' : 'Zwrot stawki: ' + fmt(stake) + ' PLN*') : 'Tryb treningowy';
    const ov = document.createElement('div');
    ov.className = 'ar-result ' + T[2];
    ov.innerHTML = '<div class="ar-result-card"><div class="ar-result-icon">' + T[0] + '</div><h3>' + T[1] + '</h3><p>' + esc(note || '') + '</p><div class="ar-money">' + money + '</div>' + (err ? '<p class="lose">' + esc(err) + '</p>' : '') +
      '<div class="ar-result-actions"><button class="btn" data-a="again" type="button">↻ Jeszcze raz</button><button class="btn ghost" data-a="stake" type="button">Zmień stawkę</button><button class="btn ghost" data-a="back" type="button">Wszystkie gry</button></div></div>';
    body.querySelector('.ar-game').appendChild(ov);
    ctx.sfx(res === 'win' ? 'success' : res === 'lose' ? 'error' : 'open');
    if (res === 'win') confetti(ov);
    if (res === 'lose') body.querySelector('.ar-game').classList.add('shake');
    ov.querySelector('[data-a="again"]').onclick = async () => {
      if (stake > bal()) { ctx.toast('Masz za mało PLN na tę stawkę, zmień stawkę.', 1); return lobby(); }
      if (stake > 0) { try { await ctx.wallet(-stake); } catch (e) { ctx.toast((e && e.message) || 'Nie udało się pobrać stawki.', 1); return lobby(); } }
      if (inst.alive) play();
    };
    ov.querySelector('[data-a="stake"]').onclick = lobby;
    ov.querySelector('[data-a="back"]').onclick = () => { close(); ctx.exit(); };
  }

  function confetti(host) {
    if (reduceMotion()) return;
    const colors = ['#00e701', '#baff62', '#ffc857', '#7dffb0', '#ffffff', '#4cc9f0'];
    for (let i = 0; i < 60; i++) {
      const p = document.createElement('i'); p.className = 'confetti';
      p.style.cssText = 'left:' + (rnd() * 100) + '%;background:' + pick(colors) + ';--dx:' + ((rnd() - .5) * 220) + 'px;--rot:' + (rnd() * 720 - 360) + 'deg;animation-delay:' + (rnd() * .5) + 's;animation-duration:' + (1.6 + rnd() * 1.4) + 's;width:' + (6 + R(6)) + 'px;height:' + (9 + R(9)) + 'px';
      host.appendChild(p); setTimeout(() => p.remove(), 3600);
    }
  }

  pvp ? play() : lobby();
}

/* ============================================================
   SILNIKI GIER
   ============================================================ */
const ENGINE = {};

/* ---- 1. Orzeł czy reszka ---- */
ENGINE.coin = async api => {
  const st = api.stage;
  st.innerHTML = '<div class="coin-wrap"><div class="coin-shadow"></div><div class="coin3d" id="coin"><div class="cface heads"><span>🦅</span><small>ORZEŁ</small></div><div class="cface tails"><span>👑</span><small>RESZKA</small></div></div></div><div class="round-dots" id="dots"></div><div class="choice-row"><button class="choice" data-c="h" type="button"><span>🦅</span>Orzeł</button><button class="choice" data-c="t" type="button"><span>👑</span>Reszka</button></div>';
  const coin = st.querySelector('#coin'), dots = st.querySelector('#dots'), btns = [...st.querySelectorAll('.choice')];
  let p = 0, b = 0, rot = 0, rounds = [];
  const drawDots = () => { dots.innerHTML = rounds.map(r => '<i class="' + r + '"></i>').join('') + '<i class="idle"></i>'.repeat(Math.max(0, 3 - rounds.length)); };
  drawDots();
  while (p < 2 && b < 2) {
    api.msg('Wybierz stronę monety'); btns.forEach(x => { x.disabled = false; x.classList.remove('on'); });
    const pickBtn = await new Promise(res => btns.forEach(x => api.wait(x).then(() => res(x))));
    btns.forEach(x => x.disabled = true); pickBtn.classList.add('on');
    const guess = pickBtn.dataset.c, result = rnd() < .5 ? 'h' : 't';
    api.sfx('roll'); api.msg('Moneta w powietrzu…');
    rot += 360 * 5 + (result === 'h' ? 0 : 180) - (rot % 360);
    coin.style.transform = 'rotateY(' + rot + 'deg)'; coin.parentNode.classList.add('hop');
    await api.sleep(1750); coin.parentNode.classList.remove('hop'); api.sfx('flip');
    if (guess === result) { p++; rounds.push('w'); api.msg('Trafiony rzut! ' + (result === 'h' ? 'Orzeł' : 'Reszka') + ' — punkt dla Ciebie', 'ok'); api.sfx('gem', p); }
    else { b++; rounds.push('l'); api.msg('Pudło! Wypadł ' + (result === 'h' ? 'orzeł' : 'reszka') + ' — punkt dla bota', 'bad'); api.sfx('boom'); }
    api.score(p, b); drawDots(); await api.sleep(1100);
  }
  api.finish(p > b ? 'win' : 'lose', 'Wynik ' + p + ':' + b);
};

/* ---- 2. Celność ---- */
ENGINE.aim = async api => {
  const st = api.stage;
  st.innerHTML = '<div class="shots-left" id="sl"></div><div class="aim-field" id="field"><div class="aim-target" id="tg"><i></i><i></i><i></i><b></b></div></div>';
  const field = st.querySelector('#field'), tg = st.querySelector('#tg'), sl = st.querySelector('#sl');
  const TR = 46; let x = 100, y = 80, ang = rnd() * 6.28, speed = 150, shot = 0, P = 0, B = 0, busy = false, active = true;
  const dims = () => { const r = field.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; };
  const drawShots = () => { sl.innerHTML = Array.from({ length: 5 }, (_, i) => '<i class="' + (i < shot ? 'used' : '') + '"></i>').join(''); };
  drawShots();
  ang = rnd() * 6.28; x = 120; y = 100;
  api.raf(dt => {
    const d = dims(); if (!d.w) return;
    x += Math.cos(ang) * speed * dt; y += Math.sin(ang) * speed * dt;
    if (x < TR) { x = TR; ang = Math.PI - ang; } if (x > d.w - TR) { x = d.w - TR; ang = Math.PI - ang; }
    if (y < TR) { y = TR; ang = -ang; } if (y > d.h - TR) { y = d.h - TR; ang = -ang; }
    if (rnd() < dt * .9) ang += (rnd() - .5) * 1.4;
    tg.style.transform = 'translate(' + (x - TR) + 'px,' + (y - TR) + 'px)';
    return active;
  });
  api.msg('Kliknij w ruchomą tarczę! Strzał 1 z 5');
  const shoot = ev => {
    if (busy || shot >= 5) return; busy = true;
    const d = dims(), cx = ev.clientX - d.l, cy = ev.clientY - d.t;
    const dist = Math.hypot(cx - x, cy - y), pts = clamp(Math.round(10 * (1 - dist / (TR * 1.25))), 0, 10);
    const hole = document.createElement('div'); hole.className = 'aim-hit' + (pts >= 8 ? ' gold' : pts === 0 ? ' miss' : ''); hole.style.left = cx + 'px'; hole.style.top = cy + 'px'; field.appendChild(hole);
    api.float(field, pts ? '+' + pts : 'PUDŁO', cx, cy - 12, pts >= 8 ? 'gold' : pts ? '' : 'miss');
    api.sfx(pts ? 'gem' : 'boom', pts); P += pts; shot++; api.score(P); drawShots();
    setTimeout(() => hole.remove(), 900);
    (async () => {
      await api.sleep(650); const bp = gInt(5.8, 2.4, 0, 10); B += bp; api.score(undefined, B);
      api.msg('Bot trafia ' + bp + ' pkt' + (shot < 5 ? ' · strzał ' + (shot + 1) + ' z 5' : ''), bp > pts ? 'bad' : 'ok'); api.sfx('hit');
      speed += 38;
      if (shot >= 5) { active = false; await api.sleep(900); api.finish(P > B ? 'win' : P < B ? 'lose' : 'draw', 'Ty ' + P + ' pkt · Bot ' + B + ' pkt'); }
      else { await api.sleep(250); busy = false; }
    })();
  };
  api.on(field, 'pointerdown', shoot);
};

/* ---- 3. Blackjack Duel ---- */
ENGINE.bj = async api => {
  const st = api.stage, deck = newDeck();
  const val = h => { let t = 0, a = 0; h.forEach(c => { if (c.r === 'A') { a++; t += 11; } else t += 'JQK'.includes(c.r) || c.r === '10' ? 10 : +c.r; }); while (t > 21 && a) { t -= 10; a--; } return t; };
  st.innerHTML = '<div class="bj-row"><div class="bj-label">Bot ASTRA <b id="bjB">?</b></div><div class="bj-hand" id="hB"></div></div><div class="bj-felt-line"></div><div class="bj-row"><div class="bj-label">Ty <b id="bjP">0</b></div><div class="bj-hand" id="hP"></div></div><div class="choice-row"><button class="choice" id="hit" type="button" disabled><span>➕</span>Dobierz</button><button class="choice" id="stand" type="button" disabled><span>✋</span>Pas</button></div>';
  const hP = st.querySelector('#hP'), hB = st.querySelector('#hB'), hit = st.querySelector('#hit'), stand = st.querySelector('#stand');
  const P = [], B = [], bEls = [];
  const deal = async (hand, host, arr, open) => { const c = deck.pop(); arr.push(c); host.insertAdjacentHTML('beforeend', cardHTML(c, open)); const el = host.lastElementChild; el.classList.add('deal'); if (!host.id.includes('B')) { } api.sfx('flip'); await api.sleep(420); return el; };
  const showP = () => { api.score(val(P)); st.querySelector('#bjP').textContent = val(P); };
  api.msg('Rozdaję karty…');
  await deal(P, hP, P, true); bEls.push(await deal(B, hB, B, true)); await deal(P, hP, P, true); bEls.push(await deal(B, hB, B, false)); showP();
  let bust = false;
  while (val(P) < 21) {
    api.msg('Twoja kolej: dobierasz czy pasujesz?'); hit.disabled = false; stand.disabled = false;
    const who = await new Promise(res => { api.wait(hit).then(() => res('hit')); api.wait(stand).then(() => res('stand')); });
    hit.disabled = true; stand.disabled = true;
    if (who === 'stand') break;
    await deal(P, hP, P, true); showP();
    if (val(P) > 21) { bust = true; break; }
  }
  bEls[1].classList.add('open'); api.sfx('open'); await api.sleep(650);
  st.querySelector('#bjB').textContent = val(B); api.score(undefined, val(B));
  if (bust) { api.msg('Przekroczyłeś 21!', 'bad'); await api.sleep(900); return api.finish('lose', 'Masz ' + val(P) + ', przekroczyłeś 21'); }
  api.msg(val(P) === 21 ? 'Oczko! Teraz bot…' : 'Pasujesz z ' + val(P) + '. Teraz bot…');
  await api.sleep(700);
  while (val(B) < 17) { await deal(B, hB, B, true); st.querySelector('#bjB').textContent = val(B); api.score(undefined, val(B)); api.msg('Bot dobiera kartę…'); await api.sleep(450); }
  const p = val(P), b = val(B); await api.sleep(450);
  if (b > 21) { api.msg('Bot przekroczył 21!', 'ok'); await api.sleep(800); return api.finish('win', 'Bot ma ' + b + ' (więcej niż 21)'); }
  api.finish(p > b ? 'win' : p < b ? 'lose' : 'draw', 'Ty ' + p + ' · Bot ' + b);
};

/* ---- 4. Minefield ---- */
ENGINE.mines = async api => {
  const st = api.stage, N = 25, M = 5, mines = new Set(shuffle([...Array(N).keys()]).slice(0, M));
  st.innerHTML = '<div class="mine-grid" id="mg">' + Array.from({ length: N }, (_, i) => '<button class="mtile" data-i="' + i + '" type="button" aria-label="Kafelek ' + (i + 1) + '"><span class="mf">?</span></button>').join('') + '</div><div class="choice-row one"><button class="choice bank" id="bank" type="button" disabled><span>💰</span>Zatrzymaj i zabierz <b id="bankN">0</b> 💎</button></div>';
  const tiles = [...st.querySelectorAll('.mtile')], bank = st.querySelector('#bank');
  let gems = 0, over = false, resolve;
  const done = new Promise(r => resolve = r);
  api.msg('Odkrywaj kafelki: 5 z 25 to miny 💣');
  const reveal = (t, mine, dim) => { t.classList.add('rev', mine ? 'mine' : 'gem'); if (dim) t.classList.add('dim'); t.querySelector('.mf').textContent = mine ? '💣' : '💎'; };
  tiles.forEach(t => api.on(t, 'click', () => {
    if (over || t.classList.contains('rev')) return; const i = +t.dataset.i;
    if (mines.has(i)) { over = true; reveal(t, true); t.classList.add('boom'); api.sfx('boom'); mines.forEach(m => { if (m !== i) setTimeout(() => reveal(tiles[m], true, true), 250 + R(500)); }); api.msg('💥 BUM! Trafiłeś minę, tracisz punkty', 'bad'); gems = 0; api.score(0); setTimeout(() => resolve('boom'), 1400); }
    else { reveal(t, false); gems++; api.sfx('gem', gems); api.score(gems); bank.disabled = false; st.querySelector('#bankN').textContent = gems; api.msg('💎 +1! Masz ' + gems + '. Ryzykujesz dalej?', 'ok'); if (gems >= N - M) { over = true; resolve('bank'); } }
  }));
  api.on(bank, 'click', () => { if (over || !gems) return; over = true; api.sfx('success'); resolve('bank'); });
  const how = await done;
  if (api.pvp) return api.finish('win', '');
  bank.disabled = true; tiles.forEach(t => t.disabled = true);
  if (how === 'bank') { api.msg('Zabierasz ' + gems + ' 💎. Czas na bota…', 'ok'); mines.forEach(m => setTimeout(() => reveal(tiles[m], true, true), 200 + R(500))); }
  await api.sleep(1100);
  api.msg('Bot kopie na swoim polu…'); st.classList.add('bot-run');
  const target = 3 + R(5); let bg = 0, bExploded = false;
  for (let k = 0; k < target; k++) {
    await api.sleep(650);
    if (rnd() < M / (N - k)) { bExploded = true; bg = 0; break; }
    bg++; api.score(undefined, bg); api.sfx('gem', bg); api.msg('Bot: ' + bg + ' 💎…');
  }
  st.classList.remove('bot-run'); await api.sleep(500);
  if (bExploded) { api.score(undefined, 0); api.msg('Bot wpadł na minę! 💥', 'ok'); api.sfx('boom'); } else api.msg('Bot zatrzymuje się z ' + bg + ' 💎');
  await api.sleep(1000);
  const note = 'Ty: ' + gems + ' 💎 · Bot: ' + (bExploded ? 'mina 💥' : bg + ' 💎');
  api.finish(gems > bg ? 'win' : gems < bg ? 'lose' : 'draw', note);
};

/* ---- 5. Wyścig ---- */
ENGINE.race = async api => {
  const st = api.stage;
  st.innerHTML = '<div class="race"><div class="lane you"><span class="lane-name">TY</span><div class="road"><div class="car" id="cP">🏎️</div><div class="flag">🏁</div></div></div><div class="lane bot"><span class="lane-name">BOT</span><div class="road"><div class="car" id="cB">🚙</div><div class="flag">🏁</div></div></div></div><div class="race-count" id="cnt">3</div><button class="tap-btn" id="tap" type="button" disabled>TAPUJ!</button>';
  const cP = st.querySelector('#cP'), cB = st.querySelector('#cB'), cnt = st.querySelector('#cnt'), tap = st.querySelector('#tap'), race = st.querySelector('.race');
  let p = 0, b = 0, running = false, over = false;
  const place = () => { cP.style.left = 'calc(' + p * 0.88 + '% + 0px)'; cB.style.left = 'calc(' + b * 0.88 + '% + 0px)'; api.score(Math.round(p) + '%', Math.round(b) + '%'); };
  place();
  api.msg('Przygotuj się: tapuj jak najszybciej po sygnale START');
  const press = () => { if (over) return; if (!running) { api.msg('Falstart! Poczekaj na sygnał…', 'bad'); return; } p = Math.min(100, p + 2.35); cP.classList.add('rev'); setTimeout(() => cP.classList.remove('rev'), 90); place(); };
  api.on(tap, 'pointerdown', e => { e.preventDefault(); press(); });
  api.on(document, 'keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); press(); } });
  tap.disabled = false;
  for (const n of ['3', '2', '1']) { cnt.textContent = n; cnt.classList.remove('pop'); void cnt.offsetWidth; cnt.classList.add('pop'); api.sfx('tick'); await api.sleep(800); }
  cnt.textContent = 'START!'; cnt.classList.add('go'); api.sfx('success'); running = true; race.classList.add('moving'); api.msg('TAPUJ! TAPUJ! TAPUJ!', 'ok');
  setTimeout(() => cnt.classList.add('hide'), 700);
  let sp = 100 / (7 + rnd() * 2), nextChange = 0;
  api.raf((dt, t) => {
    if (over) return false;
    if (t > nextChange) { sp = 100 / (7 + rnd() * 2.2) * (.75 + rnd() * .55); nextChange = t + .35 + rnd() * .4; }
    b = Math.min(100, b + sp * dt); place();
    if (p >= 100 || b >= 100) { over = true; race.classList.remove('moving'); (async () => { const win = p >= 100 && (b < 100 || p >= b); api.msg(win ? 'META! Wygrywasz wyścig! 🏁' : 'Bot dojechał pierwszy 🏁', win ? 'ok' : 'bad'); api.sfx(win ? 'success' : 'error'); await api.sleep(1100); api.finish(win ? 'win' : 'lose', win ? 'Dojechałeś do mety pierwszy' : 'Bot był szybszy'); })(); return false; }
  });
};

/* ---- 6. Papier, kamień, nożyce ---- */
ENGINE.rps = async api => {
  const st = api.stage, H = { r: '✊', p: '✋', s: '✌️' }, NAME = { r: 'kamień', p: 'papier', s: 'nożyce' }, beats = { r: 's', s: 'p', p: 'r' };
  st.innerHTML = '<div class="rps-arena"><div class="hand you" id="hy">✊</div><div class="rps-mid" id="rm">?</div><div class="hand bot" id="hb">✊</div></div><div class="choice-row"><button class="choice" data-h="r" type="button"><span>✊</span>Kamień</button><button class="choice" data-h="p" type="button"><span>✋</span>Papier</button><button class="choice" data-h="s" type="button"><span>✌️</span>Nożyce</button></div>';
  const hy = st.querySelector('#hy'), hb = st.querySelector('#hb'), rm = st.querySelector('#rm'), btns = [...st.querySelectorAll('.choice')];
  let p = 0, b = 0;
  while (p < 3 && b < 3) {
    btns.forEach(x => { x.disabled = false; x.classList.remove('on'); }); hy.textContent = hb.textContent = '✊'; rm.textContent = '?'; hy.className = 'hand you'; hb.className = 'hand bot';
    api.msg('Wybierz ruch');
    const pb = await new Promise(res => btns.forEach(x => api.wait(x).then(() => res(x)))); btns.forEach(x => x.disabled = true); pb.classList.add('on');
    const me = pb.dataset.h, bot = pick(['r', 'p', 's']);
    hy.classList.add('shake3'); hb.classList.add('shake3');
    for (const w of ['Kamień…', 'Papier…', 'Nożyce…']) { rm.textContent = w; api.sfx('tick'); await api.sleep(430); }
    hy.classList.remove('shake3'); hb.classList.remove('shake3'); hy.textContent = H[me]; hb.textContent = H[bot]; hy.classList.add('reveal'); hb.classList.add('reveal');
    if (me === bot) { rm.textContent = 'REMIS'; api.msg('Remis: obaj ' + NAME[me] + '. Gramy jeszcze raz', ''); api.sfx('open'); }
    else if (beats[me] === bot) { p++; rm.textContent = '+1'; hy.classList.add('winner'); api.msg(NAME[me] + ' bije ' + NAME[bot] + '! Punkt dla Ciebie', 'ok'); api.sfx('gem', p); }
    else { b++; rm.textContent = '−1'; hb.classList.add('winner'); api.msg('Bot: ' + NAME[bot] + ' bije ' + NAME[me] + '. Punkt dla bota', 'bad'); api.sfx('boom'); }
    api.score(p, b); await api.sleep(1300);
  }
  api.finish(p > b ? 'win' : 'lose', 'Wynik ' + p + ':' + b);
};

/* ---- 7. Pamięć (sekwencje) ---- */
ENGINE.memory = async api => {
  const st = api.stage, COL = ['#00e701', '#ff5d7a', '#ffc857', '#4cc9f0'];
  st.innerHTML = '<div class="simon" id="sm">' + COL.map((c, i) => '<button class="pad" data-i="' + i + '" style="--c:' + c + '" type="button" aria-label="Pole ' + (i + 1) + '" disabled></button>').join('') + '<div class="simon-core" id="core">3</div></div>';
  const pads = [...st.querySelectorAll('.pad')], core = st.querySelector('#core');
  const light = async (i, ms) => { pads[i].classList.add('lit'); api.sfx('gem', i * 2); await api.sleep(ms); pads[i].classList.remove('lit'); await api.sleep(130); };
  // bot: poziom, na którym odpada
  let botFail = 3; while (botFail < 12 && rnd() < clamp(.93 - .085 * (botFail - 3), .3, .95)) botFail++;
  const seq = []; for (let i = 0; i < 12; i++) seq.push(R(4));
  for (let L = 3; L <= 12; L++) {
    core.textContent = L; api.msg('Poziom ' + L + ': zapamiętaj sekwencję', ''); pads.forEach(p => p.disabled = true);
    await api.sleep(700);
    for (let i = 0; i < L; i++) await light(seq[i], Math.max(260, 520 - L * 14));
    api.msg('Twoja kolej: powtórz ' + L + ' pól', 'ok'); pads.forEach(p => p.disabled = false);
    let idx = 0, ok = true;
    await new Promise(res => {
      const fin = () => { hs.forEach(([p, h]) => p.removeEventListener('click', h)); res(); };
      const hs = pads.map((p, i) => { const h = () => { api.sfx('gem', i * 2); p.classList.add('lit'); setTimeout(() => p.classList.remove('lit'), 180); if (seq[idx] !== i) { ok = false; fin(); return; } idx++; if (idx === L) fin(); }; p.addEventListener('click', h); return [p, h]; });
    });
    pads.forEach(p => p.disabled = true);
    if (!ok) {
      pads.forEach(p => p.classList.add('wrong')); api.sfx('boom');
      const draw = botFail === L, botWon = botFail > L;
      api.msg('Pomyłka na poziomie ' + L + (draw ? ' (bot też odpada tutaj)' : botWon ? ': bot poszedł dalej' : ''), 'bad'); api.score(L - 1, Math.min(botFail - 1, L));
      await api.sleep(1300); return api.finish(draw ? 'draw' : 'lose', 'Odpadasz na poziomie ' + L + ' · Bot: ' + (draw ? 'też ' + L : 'dalej niż Ty'));
    }
    api.score(L, Math.min(botFail - 1, L)); api.sfx('success');
    if (!api.pvp && botFail <= L) { api.msg('Bot się pomylił na poziomie ' + botFail + '! Wygrywasz 🎉', 'ok'); await api.sleep(1200); return api.finish('win', 'Przeszedłeś poziom ' + L + ', bot odpadł na ' + botFail); }
    api.msg('Poziom ' + L + ' zaliczony! Bot też daje radę…', 'ok'); await api.sleep(950);
  }
  api.finish('win', 'Maksymalny poziom ukończony!');
};

/* ---- 8. Refleks ---- */
ENGINE.reflex = async api => {
  const st = api.stage;
  st.innerHTML = '<button class="reflex-pad wait" id="rp" type="button"><span id="rt">Przygotuj się…</span><small id="rs"></small></button><div class="round-dots" id="dots"></div>';
  const pad = st.querySelector('#rp'), rt = st.querySelector('#rt'), rs = st.querySelector('#rs'), dots = st.querySelector('#dots');
  let p = 0, b = 0, rounds = [];
  const drawDots = () => { dots.innerHTML = rounds.map(r => '<i class="' + r + '"></i>').join('') + '<i class="idle"></i>'.repeat(Math.max(0, 3 - rounds.length)); }; drawDots();
  while (p < 2 && b < 2) {
    pad.className = 'reflex-pad wait'; rt.textContent = 'Czekaj na ZIELONY…'; rs.textContent = ''; api.msg('Nie klikaj za wcześnie!');
    await api.sleep(900);
    let state = 'wait', t0 = 0, resolve; const done = new Promise(r => resolve = r);
    const click = () => { if (state === 'wait') { state = 'early'; resolve({ early: true }); } else if (state === 'go') { state = 'done'; resolve({ ms: performance.now() - t0 }); } };
    pad.addEventListener('pointerdown', click); const off = () => pad.removeEventListener('pointerdown', click);
    const delay = 1400 + rnd() * 2800;
    const goTimer = setTimeout(() => { if (state !== 'wait') return; state = 'go'; t0 = performance.now(); pad.className = 'reflex-pad go'; rt.textContent = 'KLIKAJ!'; api.sfx('open'); }, reduceMotion() ? 200 : delay);
    const toTimer = setTimeout(() => { if (state === 'go') { state = 'done'; resolve({ ms: 9999 }); } }, (reduceMotion() ? 200 : delay) + 2500);
    const r = await done; clearTimeout(goTimer); clearTimeout(toTimer); off();
    if (r.early) { b++; rounds.push('l'); pad.className = 'reflex-pad early'; rt.textContent = 'FALSTART!'; rs.textContent = 'Punkt dla bota'; api.msg('Za wcześnie! Falstart', 'bad'); api.sfx('boom'); }
    else {
      const bm = Math.round(190 + rnd() * 170);
      if (r.ms < bm) { p++; rounds.push('w'); pad.className = 'reflex-pad win'; rt.textContent = Math.round(r.ms) + ' ms'; rs.textContent = 'Bot: ' + bm + ' ms'; api.msg('Szybszy od bota! Punkt dla Ciebie', 'ok'); api.sfx('success'); }
      else { b++; rounds.push('l'); pad.className = 'reflex-pad lose'; rt.textContent = r.ms >= 9999 ? 'Za wolno!' : Math.round(r.ms) + ' ms'; rs.textContent = 'Bot: ' + bm + ' ms'; api.msg('Bot był szybszy. Punkt dla bota', 'bad'); api.sfx('error'); }
    }
    api.score(p, b); drawDots(); await api.sleep(1500);
  }
  api.finish(p > b ? 'win' : 'lose', 'Wynik ' + p + ':' + b);
};

/* ---- 9. Wyższa karta ---- */
ENGINE.cards = async api => {
  const st = api.stage, deck = newDeck();
  st.innerHTML = '<div class="cards-arena"><div class="cside"><small>Twoja karta</small><div class="cslot" id="sP"></div></div><div class="cmid" id="cm">VS</div><div class="cside"><small>Karta bota</small><div class="cslot" id="sB"></div></div></div><div class="round-dots" id="dots"></div><div class="choice-row"><button class="choice" id="swap" type="button"><span>🔄</span>Wymień kartę (1×)</button><button class="choice" id="reveal" type="button"><span>👁️</span>Odkryj kartę bota</button></div>';
  const sP = st.querySelector('#sP'), sB = st.querySelector('#sB'), cm = st.querySelector('#cm'), swap = st.querySelector('#swap'), rev = st.querySelector('#reveal'), dots = st.querySelector('#dots');
  let p = 0, b = 0, swapLeft = true, rounds = [], mine, mineEl, botSwapped = false;
  const drawDots = () => { dots.innerHTML = rounds.map(r => '<i class="' + r + '"></i>').join('') + '<i class="idle"></i>'.repeat(5 - rounds.length); };
  const put = (slot, c, open) => { slot.innerHTML = cardHTML(c, open); const el = slot.firstElementChild; el.classList.add('deal'); return el; };
  drawDots();
  for (let r = 1; r <= 5; r++) {
    const cp = deck.pop(); let cb = deck.pop(); cm.textContent = 'RUNDA ' + r;
    api.sfx('flip'); put(sB, cb, false); const pe = put(sP, cp, false); await api.sleep(450); pe.classList.add('open'); api.sfx('flip');
    mine = cp; mineEl = pe;
    api.msg('Runda ' + r + ' z 5: odkryć kartę bota czy wymienić swoją?');
    swap.disabled = !swapLeft; rev.disabled = false;
    await new Promise(res => {
      swap.onclick = async () => { if (!swapLeft) return; swapLeft = false; swap.disabled = true; rev.disabled = true; mineEl.classList.remove('open'); api.sfx('flip'); await api.sleep(450); mine = deck.pop(); mineEl = put(sP, mine, false); await api.sleep(350); mineEl.classList.add('open'); api.sfx('flip'); api.msg('Wymieniono kartę. Teraz odkryj kartę bota.'); rev.disabled = false; };
      rev.onclick = () => { if (rev.disabled) return; res(); };
    });
    swap.disabled = true; rev.disabled = true;
    // bot wymienia kartę raz na grę, jeśli jego karta jest słaba
    if (!botSwapped && cb.v <= 5 && rnd() < .8) { botSwapped = true; api.msg('Bot wymienia swoją kartę…'); await api.sleep(700); cb = deck.pop(); put(sB, cb, false); await api.sleep(450); }
    sB.firstElementChild.classList.add('open'); api.sfx('flip'); await api.sleep(750);
    if (mine.v > cb.v) { p++; rounds.push('w'); sP.firstElementChild.classList.add('winner'); api.msg(mine.r + mine.s + ' bije ' + cb.r + cb.s + '. Punkt dla Ciebie', 'ok'); api.sfx('gem', p); }
    else if (mine.v < cb.v) { b++; rounds.push('l'); sB.firstElementChild.classList.add('winner'); api.msg(cb.r + cb.s + ' bije ' + mine.r + mine.s + '. Punkt dla bota', 'bad'); api.sfx('boom'); }
    else { rounds.push('d'); api.msg('Remis: obie karty ' + mine.r + '. Nikt nie punktuje'); api.sfx('open'); }
    api.score(p, b); drawDots(); await api.sleep(1500);
  }
  api.finish(p > b ? 'win' : p < b ? 'lose' : 'draw', 'Po 5 rundach ' + p + ':' + b);
};

/* ---- 10. Słowne starcie ---- */
const WORDS = ['kasyno', 'ruletka', 'automat', 'wygrana', 'szczęście', 'żeton', 'karciarz', 'krupier', 'pieniądze', 'stawka', 'gracz', 'turniej', 'zwycięzca', 'diament', 'królowa', 'pojedynek', 'bonus', 'jackpot', 'rzut', 'kostka', 'moneta', 'strzała', 'tarcza', 'wyścig', 'refleks', 'pamięć', 'kręgle', 'łucznik', 'mistrz', 'planeta', 'galaktyka', 'rakieta', 'księżyc', 'słońce', 'zawodnik', 'puchar', 'medal', 'wyzwanie', 'strategia', 'przeciwnik', 'rywalizacja', 'korona', 'skarb', 'fortuna', 'szansa', 'ryzyko', 'zakład', 'rekord', 'bateria', 'klawiatura'];
const plain = s => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
ENGINE.words = async api => {
  const st = api.stage, list = shuffle(WORDS).slice(0, 5);
  st.innerHTML = '<div class="word-top"><span id="wr">Runda 1/5</span><div class="timebar"><i id="tb"></i></div></div><div class="tiles" id="tl"></div><p class="whint" id="wh"></p><form class="word-form" id="wf" autocomplete="off"><input id="wi" maxlength="20" placeholder="Wpisz słowo…" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn" type="submit">OK</button></form>';
  const tl = st.querySelector('#tl'), wi = st.querySelector('#wi'), wf = st.querySelector('#wf'), tb = st.querySelector('#tb'), wh = st.querySelector('#wh'), wr = st.querySelector('#wr');
  let p = 0, b = 0;
  for (let r = 0; r < 5; r++) {
    const word = list[r], target = plain(word); let sc = word; for (let k = 0; k < 20 && plain(sc) === target; k++) sc = shuffle([...word]).join('');
    wr.textContent = 'Runda ' + (r + 1) + '/5'; wh.textContent = ''; wi.value = ''; wi.disabled = false;
    tl.innerHTML = [...sc.toUpperCase()].map((ch, i) => '<span style="--i:' + i + '">' + esc(ch) + '</span>').join('');
    api.msg('Ułóż słowo z liter (' + word.length + ' liter)'); api.sfx('flip');
    const total = 20000, botTime = 4500 + rnd() * 10500, botSolves = rnd() < .78; let winner = null, t0 = performance.now(), hinted = false;
    await new Promise(res => {
      const submit = e => { e.preventDefault(); if (winner) return; if (plain(wi.value) === target) { winner = 'p'; res(); } else { wi.classList.remove('wrong'); void wi.offsetWidth; wi.classList.add('wrong'); api.sfx('error'); wi.select(); } };
      wf.addEventListener('submit', submit);
      const tick = () => {
        if (!cur || winner) { clearInterval(iv); wf.removeEventListener('submit', submit); res(); return; }
        const el = performance.now() - t0; tb.style.width = (100 - el / total * 100) + '%'; tb.classList.toggle('low', el > total * .7);
        if (!hinted && el > 8000) { hinted = true; wh.textContent = 'Podpowiedź: zaczyna się na „' + word[0].toUpperCase() + '”'; }
        if (botSolves && el >= botTime) { winner = 'b'; clearInterval(iv); wf.removeEventListener('submit', submit); res(); }
        else if (el >= total) { winner = 'none'; clearInterval(iv); wf.removeEventListener('submit', submit); res(); }
      };
      const iv = setInterval(tick, 80); cur && cur.timers.add(iv);
      setTimeout(() => wi.focus({ preventScroll: true }), 50);
    });
    if (!cur) return; wi.disabled = true;
    if (winner === 'p') { p++; api.msg('Dobrze! To „' + word + '”. Punkt dla Ciebie', 'ok'); api.sfx('success'); }
    else if (winner === 'b') { b++; api.msg('Bot był pierwszy: „' + word + '”', 'bad'); api.sfx('error'); }
    else api.msg('Czas minął. Szukane słowo: „' + word + '”', '');
    tl.classList.add('solved'); tl.innerHTML = [...word.toUpperCase()].map((ch, i) => '<span style="--i:' + i + '">' + esc(ch) + '</span>').join('');
    api.score(p, b); await api.sleep(1700); tl.classList.remove('solved');
  }
  api.finish(p > b ? 'win' : p < b ? 'lose' : 'draw', 'Po 5 rundach ' + p + ':' + b);
};

/* ---- 11. Kręgle ---- */
ENGINE.bowling = async api => {
  const st = api.stage, layout = [[50], [37, 63], [24, 50, 76], [11, 37, 63, 89]];
  let pinHTML = '', n = 0; layout.forEach((row, ri) => row.forEach(x => { pinHTML += '<i class="pin" data-n="' + (n++) + '" style="left:' + x + '%;top:' + (ri * 15 + 5) + '%"></i>'; }));
  st.innerHTML = '<div class="bowl-info"><span id="bf">Runda 1/3 · rzut 1</span><span id="bs"></span></div><div class="lane-wrap"><div class="bowl-lane" id="ln">' + pinHTML + '<div class="bowl-aim" id="ba"></div><div class="bowl-ball" id="bb"></div></div></div><div class="choice-row one"><button class="choice" id="roll" type="button"><span>🎳</span>RZUĆ!</button></div>';
  const ln = st.querySelector('#ln'), pins = [...st.querySelectorAll('.pin')], ba = st.querySelector('#ba'), bb = st.querySelector('#bb'), roll = st.querySelector('#roll'), bf = st.querySelector('#bf'), bs = st.querySelector('#bs');
  let P = 0, B = 0, mx = .5, active = true, thrown = false, t = 0, speed = 2.1;
  const upd = () => { ba.style.left = (8 + mx * 84) + '%'; };
  api.raf((dt) => { if (!active) return false; if (!thrown) { t += dt * speed; mx = .5 + .5 * Math.sin(t); upd(); } });
  const standing = new Set(pins.map((_, i) => i)); const log = { p: [], b: [] };
  const resetPins = () => { standing.clear(); pins.forEach((p, i) => { standing.add(i); p.classList.remove('down'); }); };
  for (let f = 1; f <= 3; f++) {
    resetPins(); let fp = 0, fb = 0;
    for (let rr = 1; rr <= 2; rr++) {
      if (rr === 2 && standing.size === 0) break;
      bf.textContent = 'Runda ' + f + '/3 · rzut ' + rr; thrown = false; ba.style.opacity = 1; bb.style.cssText = ''; bb.classList.remove('roll');
      api.msg('Kliknij RZUĆ, gdy znacznik jest na środku toru'); roll.disabled = false;
      const mxAt = await new Promise(res => { const h = () => res(mx); api.wait(roll).then(h); api.on(ln, 'pointerdown', () => res(mx), { once: true }); });
      if (!cur) return; thrown = true; roll.disabled = true; ba.style.opacity = 0;
      const d = Math.abs(mxAt - .5), acc = clamp(Math.round(10 - d * 32), 0, 10);
      const hit = Math.min(acc, standing.size);
      api.sfx('roll'); bb.style.left = (8 + mxAt * 84) + '%'; bb.classList.add('roll'); await api.sleep(900);
      const gone = shuffle([...standing]).slice(0, hit); gone.forEach((i, k) => setTimeout(() => { pins[i].classList.add('down'); pins[i].style.setProperty('--dx', ((rnd() - .5) * 90) + 'px'); api.sfx('hit'); }, k * 70));
      gone.forEach(i => standing.delete(i)); fp += hit; P += hit; api.score(P);
      await api.sleep(260 + hit * 80);
      if (hit === 10 && rr === 1) { api.msg('STRIKE! 🎳💥', 'ok'); } else if (standing.size === 0) { api.msg('SPARE! Wszystkie kręgle!', 'ok'); } else api.msg(hit ? 'Powalone: ' + hit + ' ' + (hit === 1 ? 'kręgiel' : 'kręgli') : 'Rynna! 0 kręgli', hit ? 'ok' : 'bad');
      await api.sleep(1000);
      if (hit === 10 && rr === 1) break;
    }
    // bot
    const r1 = gInt(6.6, 2.3, 0, 10); const r2 = r1 === 10 ? 0 : clamp(Math.round((10 - r1) * (.25 + rnd() * .7)), 0, 10 - r1); fb = r1 + r2; B += fb;
    log.p.push(fp); log.b.push(fb); bs.textContent = log.p.map((v, i) => 'R' + (i + 1) + ': ' + v + ' vs ' + log.b[i]).join(' · ');
    api.msg('Bot w rundzie ' + f + ' powalił ' + fb + (r1 === 10 ? ' (strike!)' : ''), fb > fp ? 'bad' : 'ok'); api.score(undefined, B); await api.sleep(1300);
  }
  active = false; api.finish(P > B ? 'win' : P < B ? 'lose' : 'draw', 'Ty ' + P + ' · Bot ' + B + ' kręgli');
};

/* ---- 12. Łucznictwo ---- */
ENGINE.archery = async api => {
  const st = api.stage, TR = 100;
  st.innerHTML = '<div class="arch-info"><span class="wind" id="wd">Wiatr</span><div class="breath"><i id="br"></i></div><div class="shots-left" id="sl"></div></div><div class="arch-field" id="af"><div class="arch-target" id="at"><i></i><i></i><i></i><i></i><i></i><b></b></div><div class="crosshair" id="cx"></div></div><div class="choice-row one"><button class="choice hold" id="hold" type="button"><span>🫁</span>Przytrzymaj, aby się uspokoić. Puść, aby strzelić</button></div>';
  const af = st.querySelector('#af'), at = st.querySelector('#at'), cx = st.querySelector('#cx'), br = st.querySelector('#br'), wd = st.querySelector('#wd'), sl = st.querySelector('#sl'), hold = st.querySelector('#hold');
  let shot = 0, P = 0, B = 0, holding = false, breath = 1, amp = 62, phase = [rnd() * 6, rnd() * 6, rnd() * 6], px = 0, py = 0, wind = 0, busy = false, time = 0, active = true;
  const drawShots = () => { sl.innerHTML = Array.from({ length: 5 }, (_, i) => '<i class="' + (i < shot ? 'used' : '') + '"></i>').join(''); };
  const newWind = () => { wind = Math.round((rnd() - .5) * 56); wd.textContent = wind === 0 ? 'Wiatr: brak' : (wind < 0 ? '← ' : '') + 'Wiatr ' + Math.abs(wind) + (wind > 0 ? ' →' : ''); wd.classList.toggle('strong', Math.abs(wind) > 20); };
  newWind(); drawShots();
  const fieldSize = () => { const r = af.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; };
  api.raf(dt => {
    if (!active) return false; time += dt;
    const target = holding ? 14 : 62; amp += (target - amp) * Math.min(1, dt * 5);
    if (holding) { breath -= dt * .5; if (breath <= 0) { breath = 0; release(); } } else breath = Math.min(1, breath + dt * .35);
    br.style.width = breath * 100 + '%'; br.classList.toggle('low', breath < .3);
    px = amp * (Math.sin(time * 1.35 + phase[0]) + .55 * Math.sin(time * 2.7 + phase[1])); py = amp * (Math.cos(time * 1.6 + phase[2]) + .5 * Math.sin(time * 2.1 + phase[0]));
    const f = fieldSize(); cx.style.transform = 'translate(' + (f.w / 2 + px - 18) + 'px,' + (f.h / 2 + py - 18) + 'px)';
  });
  const release = () => {
    if (busy) return; busy = true; holding = false; hold.classList.remove('on');
    const f = fieldSize(), sx = f.w / 2 + px + wind, sy = f.h / 2 + py;
    const arrow = document.createElement('div'); arrow.className = 'arrow'; arrow.style.left = (f.w / 2) + 'px'; arrow.style.top = (f.h + 20) + 'px'; af.appendChild(arrow);
    api.sfx('roll'); void arrow.offsetWidth; arrow.style.left = sx + 'px'; arrow.style.top = sy + 'px'; arrow.classList.add('fly');
    const dist = Math.hypot(sx - f.w / 2, sy - f.h / 2), pts = clamp(Math.floor(11 - dist / (TR / 10)), 0, 10);
    setTimeout(async () => {
      if (!cur) return; arrow.classList.add('stuck'); api.sfx(pts ? 'hit' : 'boom'); P += pts; shot++; api.score(P); drawShots();
      api.float(af, pts ? (pts === 10 ? '10 ★' : '+' + pts) : 'PUDŁO', sx, sy - 14, pts >= 9 ? 'gold' : pts ? '' : 'miss');
      api.msg('Twój strzał: ' + pts + ' pkt', pts >= 7 ? 'ok' : pts ? '' : 'bad');
      await api.sleep(800); const bp = gInt(6.2, 2.3, 0, 10); B += bp; api.score(undefined, B); api.msg('Bot: ' + bp + ' pkt', bp > pts ? 'bad' : 'ok'); api.sfx('hit'); await api.sleep(900);
      if (shot >= 5) { active = false; await api.sleep(300); return api.finish(P > B ? 'win' : P < B ? 'lose' : 'draw', 'Ty ' + P + ' pkt · Bot ' + B + ' pkt'); }
      newWind(); breath = 1; busy = false; api.msg('Strzał ' + (shot + 1) + ' z 5: przytrzymaj i puść');
    }, 330);
  };
  const down = e => { if (busy || e.button > 0) return; e.preventDefault && e.preventDefault(); holding = true; hold.classList.add('on'); };
  const up = () => { if (holding && !busy) release(); };
  api.on(hold, 'pointerdown', down); api.on(af, 'pointerdown', down); api.on(document, 'pointerup', up); api.on(document, 'pointercancel', up);
  api.on(document, 'keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); down(e); } });
  api.on(document, 'keyup', e => { if (e.code === 'Space') up(); });
  api.msg('Strzał 1 z 5: przytrzymaj, aby się uspokoić, puść, by strzelić');
};

window.Arena = { GAMES, open, close };
})();
