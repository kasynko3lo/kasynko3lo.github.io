// ASTRA Konto: logowanie, profil, rankingi, historia oraz opcjonalne bitwy 1v1.
(() => {
const codeClean = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
let invite = '';
try { invite = codeClean(new URLSearchParams(location.search).get('room')); if (invite) sessionStorage.setItem('astra_room', invite); else invite = codeClean(sessionStorage.getItem('astra_room')); } catch (_) {}
let chatLog = [], lastSend = 0;
let me = null, prof = null, ch = null, pt = null, tab = 'play', lastK = '';
let soundOn = false, audioCtx = null;

// ASTRA — ROZSZERZONA BLACKLISTA NICKÓW
const BAD_NICKS = [
  // Polski
  'kurwa', 'kurew', 'kurwiszon', 'kurwisko',
  'chuj', 'huj', 'chujek', 'chujnia',
  'pizda', 'pizdo', 'pizdu', 'pizdowaty',
  'jebac', 'jebany', 'jebana', 'jebie', 'jebali',
  'jebnij', 'jebniety', 'jebnieta',
  'pierdol', 'pierdoli', 'pierdolen',
  'spierdal', 'wypierdal',
  'sperma', 'sperm', 'spermiarz',
  'cipa', 'fiut', 'kutas', 'kutasa',
  'dupek', 'skurwysyn', 'sukinsyn',
  'dziwka', 'szmata', 'rucha', 'ruchac',
  'ruchanie', 'pedal', 'pedaly',
  'zjeb', 'zjebany', 'gowno',
  'obsrany', 'suka', 'sukinsyn',
  'debil', 'idiota', 'kretyn',

  // Angielski
  'fuck', 'fucker', 'fucking', 'motherfucker',
  'shit', 'bullshit', 'bitch', 'bitches',
  'dick', 'dickhead', 'asshole',
  'pussy', 'whore', 'slut',
  'cock', 'cocksucker', 'bastard',
  'nigger', 'nigga', 'retard',

  // Seksualne
  'penis', 'vagina', 'blowjob',
  'cumshot', 'cum', 'porn',
  'hentai', 'anal', 'orgasm',
  'sexslave', 'sexmaniac'
];

// Normalizacja znaków
function normalizeNick(nick) {
  return String(nick)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/9/g, 'g')
    .replace(/[@]/g, 'a')
    .replace(/[$]/g, 's')
    .replace(/[!|]/g, 'i')
    .replace(/[^a-z0-9]/g, '');
}

// Sprawdzanie nicku
function isBadNick(nick) {
  const clean = normalizeNick(nick);

  return BAD_NICKS.some(word =>
    clean.includes(normalizeNick(word))
  );
}

const soundPref = () => { try { return localStorage.getItem('astra_snd') === '1'; } catch (_) { return false; } };
soundOn = soundPref();
function tone(freq, delay=0, duration=.12, type='sine', volume=.05) {
  if (!soundOn) return;
  try {
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    audioCtx=audioCtx||new AC();if(audioCtx.state==='suspended')audioCtx.resume();
    const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+duration+.02);
  }catch(_){}
}
function sfx(kind='click',step=0) {
  if(!soundOn)return;
  const seq={
    click:()=>{tone(900,0,.04,'sine',.05);tone(1400,.012,.03,'sine',.03)},
    success:()=>[523,659,784,1047].forEach((f,i)=>tone(f,i*.08,.35,'sine',.07)),
    error:()=>{tone(392,0,.25,'sine',.07);tone(311,.2,.4,'sine',.07)},
    roll:()=>{tone(500,0,.4,'sine',.05);tone(900,.1,.2,'triangle',.04)},
    open:()=>{tone(660,0,.12,'sine',.06);tone(990,.1,.2,'sine',.06)},
    gem:()=>{const f=523.25*Math.pow(2,[0,2,4,7,9,12][step%6]/12);tone(f,0,.18,'sine',.07);tone(f*2,.05,.25,'sine',.04)},
    boom:()=>{tone(90,0,.6,'sawtooth',.09);tone(160,.05,.3,'triangle',.05)},
    tick:()=>{tone(700,0,.06,'square',.03)},
    flip:()=>{tone(300,0,.05,'triangle',.05);tone(520,.04,.07,'triangle',.04)},
    hit:()=>{tone(220,0,.09,'square',.05);tone(140,.03,.12,'triangle',.05)}
  };
  (seq[kind]||seq.click)();
}
document.addEventListener('click',ev=>{if(ev.target.closest('button'))sfx('click')});
const soundButton=document.getElementById('soundToggle');
if(soundButton){
  const syncSound=()=>{soundButton.textContent=soundOn?'♫ Dźwięk: wł.':'♫ Dźwięk: wył.';soundButton.setAttribute('aria-pressed',String(soundOn))};
  syncSound();
  soundButton.onclick=()=>{soundOn=!soundOn;try{localStorage.setItem('astra_snd',soundOn?'1':'0')}catch(_){}syncSound();if(soundOn)sfx('success')};
}
const FACE = '⚀⚁⚂⚃⚄⚅', AV = ['🦊','🐯','🦁','🐼','🐲','🦄','🤖','👾'];
const STL = { new: 'NOWE', in_progress: 'W TRAKCIE', resolved: 'ROZWIĄZANE', rejected: 'ODRZUCONE' };
const app = $('#app');
// FIX: curGame = id aktualnie otwartego pokoju, showSeq = licznik odpowiedzi (odrzucamy spóźnione).
let gk = '', lastG = null, live = {}, arenaFor = null, partyFor = null, partyFoot = '', curGame = null, showSeq = 0, failCnt = 0;
// misje: każda zakończona bitwa PvP liczy się raz (pamięć także po odświeżeniu strony)
function countOnce(id, won) {
  if (!window.AstraRetention) return;
  let seen = []; try { seen = JSON.parse(localStorage.getItem('astra_counted') || '[]'); } catch (_) {}
  if (seen.includes(id)) return;
  seen.push(id); try { localStorage.setItem('astra_counted', JSON.stringify(seen.slice(-40))); } catch (_) {}
  AstraRetention.event('play');
  if (won) { AstraRetention.event('win'); AstraRetention.event('battle_win'); }
}
const submitted = new Set();
let seenNo = 0, pauseUntil = 0, roundIv = null;
// Popup „Nowa runda” z odliczaniem (używany między grami w serii best of N).
const hideRound = () => { clearInterval(roundIv); roundIv = null; const o = document.getElementById('roundPop'); if (o) o.remove(); };
function roundPopup(title, sub, ms, done) {
  hideRound();
  let left = Math.ceil(ms / 1000);
  const o = document.createElement('div'); o.id = 'roundPop';
  o.setAttribute('role', 'dialog'); o.setAttribute('aria-live', 'assertive');
  o.style.cssText = 'position:fixed;inset:0;z-index:100001;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.72);backdrop-filter:blur(6px)';
  o.innerHTML = '<div style="width:min(360px,100%);background:linear-gradient(#1c3140,#15252f);border:1px solid rgba(255,255,255,.14);border-radius:18px;box-shadow:0 30px 80px #000c;padding:26px;text-align:center;color:#fff">' +
    '<div style="font-size:44px">⚔️</div><h2 style="margin:8px 0 6px">' + esc(title) + '</h2>' +
    '<p style="margin:0 0 14px;color:#b1bad3;font-size:14px;line-height:1.5">' + sub + '</p>' +
    '<div style="font-size:15px;color:#b1bad3">Start za <b id="roundCnt" style="font-size:34px;color:#7ee03a;display:block;line-height:1.2">' + left + '</b></div></div>';
  document.body.appendChild(o); sfx('open');
  roundIv = setInterval(() => {
    left--;
    if (left <= 0) { hideRound(); if (done) done(); }
    else { const c = document.getElementById('roundCnt'); if (c) c.textContent = left; sfx('tick'); }
  }, 1000);
}
const stop = () => { if (window.AstraMP) AstraMP.unmount(); if (window.AstraParty) { try { AstraParty.unmount(); } catch (_) {} } partyFor = null; partyFoot = ''; hideRound(); seenNo = 0; pauseUntil = 0; curGame = null; showSeq++; arenaFor = null; gk = ''; chatLog = []; chatCleanup(); const rc = document.getElementById('roomChat'); if (rc) rc.remove(); if (window.Arena) { try { Arena.close(); } catch (_) {} } if (ch) { sb.removeChannel(ch); ch = null; } clearInterval(pt); };

function authView(mode = 'login') {
  stop(); friendsStop(); AstraAuth.unwatch(); app.innerHTML = ''; AstraAuth.show(mode);
}

function recovery() {
  stop(); app.innerHTML = ''; AstraAuth.recovery(() => { lastK = ''; render(); });
}

function verifyView() {
  stop(); app.innerHTML = ''; AstraAuth.verify(me.email);
}

async function loadProf() {
  const { data } = await sb.from('profiles').select('*').eq('id', me.id).single();
  prof = data;
  if (prof && prof.banned) { AstraAuth.ban(); return; }
  if (prof) AVU[prof.username] = prof.vip && prof.avatar_url ? prof.avatar_url : '';
  if (prof && prof.role === 'admin') ADM.add(prof.username);
  if (prof && window.AstraNav) AstraNav.update({ name: prof.username, role: prof.role === 'admin' ? 'ADMINISTRATOR' : prof.vip ? 'GRACZ VIP' : 'GRACZ ONLINE', balance: prof.balance, vip: !!prof.vip, admin: prof.role === 'admin', avatar: avH(prof) });
  const c = $('#chips');
  if (c && prof) c.innerHTML = '<span class="chip">Saldo: <b>' + prof.balance + '</b> PLN</span>' + (prof.vip ? '<span class="chip" style="border-color:#d6a743;color:#d6a743">✦ VIP</span>' : '') + '<span class="chip">Gry: <b>' + prof.games_played + '</b></span><span class="chip">Wygrane: <b>' + prof.wins + '</b></span>';
}

async function main() {
  await loadProf(); await loadAv([prof && prof.username]);
  if (prof && prof.banned) return;
  if (!prof) { app.innerHTML = '<div class="card">Nie udało się wczytać profilu. Odśwież stronę.</div>'; return; }
  AstraAuth.hide(); AstraAuth.watch(me.id);
  app.innerHTML = '<div class="bar"><div class="who"><span class="av' + cosCls(prof.username) + '">' + avH(prof) + '</span><b>' + admTag(prof.username) + esc(prof.username) + '</b>' + cosTag(prof.username) + '</div><div class="chips" id="chips"></div><button class="btn ghost sm" id="lo">Wyloguj</button></div>' +
    (prof.banned ? '<div class="card lose">Twoje konto jest zablokowane.</div>' : '') +
    '<nav class="tabs" id="tb"></nav><div id="view"></div>';
  $('#lo').onclick = () => sb.auth.signOut();
  const T = [['play', '⚔ Bitwy'], ['friends', '👥 Znajomi'], ['mp', '🎰 Live'], ['hist', 'Historia'], ['rank', 'Rankingi'], ['prof', 'Profil'], ['rep', 'Pomoc']];
  $('#tb').innerHTML = T.map(t => '<button data-t="' + t[0] + '">' + t[1] + '</button>').join('');
  $('#tb').querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.t));
  let opened = false;
  if (invite) {
    const c = invite; invite = ''; try { sessionStorage.removeItem('astra_room'); } catch (_) {}
    try { const r = await rpc('join_game', { p_code: c }); await loadProf(); openGame(r.game_id); opened = true; } catch (x) { toast(errMsg(x), 1); }
  }
  if (!opened) {
    let saved = ''; try { saved = sessionStorage.getItem(OPEN_KEY) || ''; } catch (_) {}
    if (saved) { try { const g = await rpc('game_view', { p_game: saved }); if (g && (g.status == 'waiting' || g.status == 'active')) { openGame(saved); opened = true; } } catch (_) {} try { if (!opened) sessionStorage.removeItem(OPEN_KEY); } catch (_) {} }
  }
  if (!opened) { let g = ''; try { g = sessionStorage.getItem('astra_goto') || ''; sessionStorage.removeItem('astra_goto'); } catch (_) {} if (['play', 'friends', 'hist', 'mp', 'rank', 'prof', 'rep'].includes(g)) tab = g; go(tab); }
  loadProf(); friendsInit().then(updateBadge);
}
function mpView() {
  $('#view').innerHTML = battleSwitch('mp') + '<div id="liveBox"></div>';
  if (!window.AstraMP) { $('#liveBox').innerHTML = '<div class="card">Moduł ASTRA Live nie został załadowany.</div>'; return; }
  AstraMP.mount($('#liveBox'), { me, rpc, sb, esc, toast, errMsg, sfx, avH, balance: () => prof ? prof.balance : 0, refresh: loadProf });
}
function go(t) {
  tab = t; if (window.AstraNav) AstraNav.tab(t); stop(); navShow(true); try { sessionStorage.removeItem(OPEN_KEY); } catch (_) {} setPresence(); resetAv();
  $('#tb').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t == t));
  ({ play: playView, mp: mpView, friends: friendsView, hist: histView, rank: rankView, prof: profView, rep: repView })[t]();
}
window.addEventListener('astra:balance', () => { if (me) loadProf(); }); // bonus VIP / reset salda z menu
window.AstraGo = go; // udostępnia przełączanie zakładek menu z nav.js

// FIX: zmiany portfela idą w kolejce (nie nakładają się), a błąd zapisu rundy nie blokuje gry z botem.
let walletQ = Promise.resolve();
function arenaCtx() {
  return {
    user: { name: prof ? prof.username : 'Ty', avatar: prof ? prof.avatar : '🦊', html: prof ? avH(prof) : '🦊' },
    getBalance: () => prof ? prof.balance : 0,
    wallet: d => (walletQ = walletQ.catch(() => {}).then(async () => { await rpc('casino_wallet_change', { p_delta: d }); await loadProf(); })),
    record: (id, won, profit) => {
  if (!curGame && window.AstraRetention) { AstraRetention.event('play'); if (won) AstraRetention.event('win'); }
  return Promise.resolve(rpc('casino_record_round', { p_game_type: 'duel_' + id, p_won: won, p_profit: profit })).catch(x => toast(errMsg(x), 1));
},
    toast, sfx,
    exit: () => go('play')
  };
}

// Sprawdza saldo przed wejściem do bitwy (odświeża profil, żeby nie opierać się na starych danych).
async function hasFunds(stake) {
  const st = Math.max(0, Math.floor(+stake || 0));
  try { await loadProf(); } catch (_) {}
  if (prof && st > (prof.balance || 0)) {
    toast('Za mało salda: stawka to ' + st + ' PLN, a masz ' + (prof.balance || 0) + ' PLN.', 1);
    return false;
  }
  return true;
}

// Przełącznik (zamiast dużego kwadratu checkboxa).
(() => { const s = document.createElement('style'); s.textContent = `
#view label.sw-row{display:flex!important;align-items:center;justify-content:space-between;gap:14px;margin:12px 0;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);cursor:pointer;transition:border-color .2s,background .2s}
#view label.sw-row:hover{border-color:rgba(126,224,58,.45)}
#view label.sw-row:has(input:checked){border-color:rgba(126,224,58,.6);background:rgba(126,224,58,.08)}
.sw-row .sw-txt{display:flex;flex-direction:column;gap:2px;min-width:0}
.sw-row .sw-txt b{font-size:14px}
.sw-row .sw-txt small{color:#9aa8b8;font-size:12px;font-weight:500}
#view .card input.sw{appearance:none;-webkit-appearance:none;flex:none;display:block;position:relative;width:46px!important;max-width:46px!important;min-width:46px;height:26px;margin:0;padding:0;border:0;border-radius:99px;background:#2f4553;cursor:pointer;transition:background .2s;box-shadow:none}
#view .card input.sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 2px 6px #0006;transition:transform .2s}
#view .card input.sw:checked{background:#00c853}
#view .card input.sw:checked::after{transform:translateX(20px)}
#view .card input.sw:focus-visible{outline:2px solid #7ee03a;outline-offset:3px}
`; document.head.appendChild(s); })();

// Przełącznik w Bitwach: pojedynki w pokojach / gry na żywo.
function battleSwitch(on) {
  if (!document.getElementById('bswCss')) {
    const st = document.createElement('style'); st.id = 'bswCss';
    st.textContent = '.bsw{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px;margin:0 0 14px;border-radius:20px;background:#08141f;border:1px solid #2d4d6b}'
      + '.bsw button{display:grid;gap:2px;justify-items:center;padding:12px 8px;border:0;border-radius:15px;background:transparent;color:#b1bad3;font-family:inherit;font-weight:900;font-size:16px;cursor:pointer;transition:.2s}'
      + '.bsw small{font-weight:600;font-size:11px;opacity:.8}'
      + '.bsw button.on{background:linear-gradient(180deg,#b6ff9b,#3fcf55);color:#06210f;box-shadow:0 8px 22px -8px #00e701aa}'
      + '.bsw i{display:inline-block;width:8px;height:8px;margin-right:6px;border-radius:50%;background:#ff4560;animation:bswDot 1.4s infinite}'
      + '@keyframes bswDot{50%{opacity:.25}}';
    document.head.appendChild(st);
  }
  const b = (t, title, sub) => '<button type="button" data-bsw="' + t + '"' + (on == t ? ' class="on"' : '') + '><span>' + title + '</span><small>' + sub + '</small></button>';
  return '<div class="bsw">' + b('play', '⚔️ Pojedynki', 'Pokoje ze znajomymi') + b('mp', '<i></i>Na żywo', 'Crash · Ruletka · Jackpot') + '</div>';
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-bsw]');
  if (b && b.dataset.bsw !== tab) go(b.dataset.bsw);
});

async function playView() {
  const v = $('#view');
  let pub = []; try { pub = (await rpc('open_rooms')) || []; await loadAv(pub.map(r => r.host)); } catch (_) {}
  const { data: open } = await sb.from('games').select('id,room_code,status,stake').in('status', ['waiting', 'active']).order('created_at', { ascending: false });
  v.innerHTML = battleSwitch('play') + '<section class="duel-hero"><div><span class="eyebrow">ASTRA MULTIPLAYER</span><h2>Wybierz przeciwnika.<br><i>Zdobądź zwycięstwo.</i></h2><p>Twórz prywatne pokoje, zapraszaj znajomych i walcz o wirtualne PLN.</p><small class="virtual-note">* PLN to wyłącznie wirtualne punkty w grze — bez wpłat i wypłat.</small></div><div class="duel-emblem">⚔</div></section>' +
    '<div class="lobby-grid"><div class="card create-card"><span class="eyebrow">NOWA ROZGRYWKA</span><h3>Stwórz bitwę</h3><p class="mut">Wybierz stawkę i sposób wyboru trybu, a potem wyślij kod pokoju znajomemu.</p><label class="sw-row"><span class="sw-txt"><b>Pokój publiczny</b><small>Widoczny na liście dla wszystkich</small></span><input type="checkbox" id="pb" class="sw"></label><label>Maks. liczba graczy<select id="mp"><option value="2">2 graczy</option><option value="3">3 graczy</option><option value="4">4 graczy</option></select></label><label>Wybór trybu gry<select id="mt"><option value="vote">Głosowanie: obaj musicie zgodzić się na tryb</option><option value="draft">Draft: na zmianę usuwacie tryby, ostatni zostaje</option></select></label><label>Liczba gier w serii<select id="ng"><option value="1">1 gra</option><option value="3">Best of 3 (do 2 wygranych)</option><option value="5">Best of 5 (do 3 wygranych)</option><option value="7">Best of 7 (do 4 wygranych)</option></select></label><label>Stawka w PLN* (jednorazowo, pula dla zwycięzcy serii)<input id="st" type="number" min="0" max="100000" value="50"></label><div class="stake-presets"><button type="button" data-stake="0">0</button><button type="button" data-stake="25">25</button><button type="button" data-stake="50">50</button><button type="button" data-stake="100">100</button><button type="button" data-stake="250">250</button></div><button class="btn" id="cg">＋ Utwórz pokój</button></div>' +
    '<div class="card join-card"><span class="eyebrow">MASZ KOD ZAPROSZENIA?</span><h3>Dołącz do bitwy</h3><p class="mut">Wpisz kod otrzymany od drugiego gracza.</p><label>Kod pokoju<input id="jc" maxlength="5" autocapitalize="characters" placeholder="ABCDE" style="text-transform:uppercase;letter-spacing:.18em;font-weight:900;font-size:20px"></label><button class="btn ghost" id="jg">Dołącz do pokoju →</button></div></div>' +
    '<div class="card"><div class="section-head"><div><span class="eyebrow">PUBLICZNE POKOJE</span><h3>Dołącz do gry</h3></div><button class="btn ghost sm" id="pr">↻ Odśwież</button></div>' + (pub.length ? pub.map(r => '<div class="row lobby-row"><span><b>' + '<span class="av xs">' + avH({ username: r.host, avatar: r.avatar }) + '</span> ' + esc(r.host) + '</b><small>' + r.stake + ' PLN* · ' + r.joined + '/' + r.max + ' graczy · ' + (r.method == 'draft' ? 'draft' : 'głosowanie') + '</small></span><button class="btn sm" data-pj="' + esc(r.code) + '" data-ps="' + (+r.stake || 0) + '"' + (prof && r.stake > prof.balance ? ' disabled title="Za mało salda">Brak środków' : '>Dołącz →') + '</button></div>').join('') : '<p class="mut empty-state">Brak publicznych pokoi. Utwórz własny i zaznacz „Pokój publiczny”.</p>') + '</div>' +
    '<div class="card open-card"><div class="section-head"><div><span class="eyebrow">TWOJE ROZGRYWKI</span><h3>Aktywne bitwy</h3></div><span class="live-count">' + (open ? open.length : 0) + ' aktywne</span></div>' + (open && open.length ? open.map(g => '<div class="row lobby-row"><span><b>🎲 ' + esc(g.room_code) + '</b><small>' + g.stake + ' PLN* · ' + (g.status == 'waiting' ? 'oczekuje na gracza' : 'bitwa w toku') + '</small></span><button class="btn sm" data-g="' + g.id + '">Otwórz →</button></div>').join('') : '<p class="mut empty-state">Nie masz aktywnych bitew. Stwórz pokój i zaproś znajomego!</p>') + '</div>';
  v.querySelectorAll('[data-stake]').forEach(b => b.onclick = () => { $('#st').value = b.dataset.stake; });
  const codeInput = $('#jc');
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); });
  $('#cg').onclick = async () => {
    try {
      const args = { p_method: $('#mt').value, p_max: +$('#mp').value, p_public: $('#pb').checked, p_stake: Math.max(0, Math.floor(+$('#st').value) || 0) };
      if (!(await hasFunds(args.p_stake))) return;
      const ng = +$('#ng').value;
      if (ng > 1) args.p_games = ng; // wymaga migracji SQL (seria gier)
      const r = await rpc('create_game', args); await loadProf(); openGame(r.game_id);
    } catch (x) { toast(errMsg(x), 1); }
  };
  $('#jg').onclick = async () => { try { const r = await rpc('join_game', { p_code: $('#jc').value }); await loadProf(); openGame(r.game_id); } catch (x) { toast(errMsg(x), 1); } };
  v.querySelectorAll('[data-g]').forEach(b => b.onclick = () => openGame(b.dataset.g));
  v.querySelectorAll('[data-pj]').forEach(b => b.onclick = async () => { if (!(await hasFunds(b.dataset.ps))) return playView(); try { const r = await rpc('join_game', { p_code: b.dataset.pj }); await loadProf(); openGame(r.game_id); } catch (x) { toast(errMsg(x), 1); playView(); } });
  if ($('#pr')) $('#pr').onclick = () => playView();
}

const OPEN_KEY = 'astra_open_game';
const navShow = on => { const t = $('#tb'); if (t) t.style.display = on ? '' : 'none'; };
function openGame(id) {
  stop(); curGame = id; failCnt = 0; submitted.clear(); navShow(false); gk = ''; try { sessionStorage.setItem(OPEN_KEY, id); } catch (_) {} showGame(id);
  live = {}; ensureChat(); ch = sb.channel('g' + id).on('postgres_changes', { event: '*', schema: 'public', table: 'games', filter: 'id=eq.' + id }, () => showGame(id)).on('broadcast', { event: 'chat' }, m => chatIn(m.payload)).on('broadcast', { event: 'prog' }, m => { live[m.payload.u] = m.payload.s; if (lastG) liveStrip(lastG); }).subscribe();
  setPresence(); pt = setInterval(() => showGame(id), 2500); // zapasowe odpytywanie, gdy Realtime jest niedostępny
}

const MODES = { dice_duel: ['🎲', 'Kości'], cards_duel: ['🔢', 'Wyższa karta'], rps_duel: ['✂️', 'Papier, kamień, nożyce'], coin_duel: ['🪙', 'Orzeł czy reszka'], aim_duel: ['🎯', 'Celność'], archery_duel: ['🏹', 'Łucznictwo'], bowling_duel: ['🎳', 'Kręgle'], mines_duel: ['💣', 'Minefield'], bj_duel: ['🃏', 'Blackjack (najbliżej 21)'], c4_duel: ['🔴', 'Czwórka'], checkers_duel: ['♟️', 'Warcaby'], ships_duel: ['🚢', 'Statki'], liar_duel: ['🎲', 'Kości oszusta'] };
const PARTY = { c4_duel: 1, checkers_duel: 1, ships_duel: 1, liar_duel: 1 };
const PVP = MODES, ARENA_OF = { aim_duel: 'aim', archery_duel: 'archery', bowling_duel: 'bowling', mines_duel: 'mines', bj_duel: 'bj' };
const poolFor = n => Object.keys(MODES).filter(m => PARTY[m] ? (n == 2 ? true : (n <= 4 && m == 'liar_duel')) : (n == 2 || (m != 'rps_duel' && m != 'coin_duel')));
const RPS = { r: '✊ Kamień', p: '✋ Papier', s: '✌️ Nożyce' }, COIN = { h: '🦅 Orzeł', t: '🪙 Reszka' };
const CARD_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

/* ───── Czat pokoju: tylko na żywo (broadcast), bez zapisu w bazie ───── */
const CHAT_CD = 2500, REACT_CD = 1200, CHAT_MAX = 140, REACTS = ['👍', '🔥', '😂', '😮', '😡', 'GG'];
let lastReact = 0, burst = [], lockUntil = 0, muted = new Set(), unread = 0, chatOpen = true, chatTick = null, rxMap = {};
const cleanMsg = t => String(t || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
const hhmm = () => new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const blockedIds = () => new Set(((fr && fr.blocked) || []).map(b => b.id));

function chatCleanup() {
  clearInterval(chatTick); chatTick = null; unread = 0; burst = []; rxMap = {};
  const L = document.getElementById('reactLayer'); if (L) L.remove();
}

function ensureChat() {
  if ($('#roomChat') || !$('#view')) return;
  const el = document.createElement('div'); el.id = 'roomChat'; el.className = 'card room-chat';
  el.innerHTML = '<button type="button" class="chat-head" id="chead" aria-expanded="true"><span>💬 Czat pokoju <em id="cunread" hidden></em></span><small>tylko na żywo · nie jest zapisywany · max ' + CHAT_MAX + ' znaków</small></button>' +
    '<div class="chat-body" id="cbody"><div class="chat-log" id="clog" aria-live="polite"><span class="mut">Kliknij nick gracza, aby wyciszyć go tylko u siebie.</span></div>' +
    '<div class="chat-react">' + REACTS.map(e => '<button type="button" data-re="' + e + '">' + e + '</button>').join('') + '</div>' +
    '<div class="chat-row"><input id="cin" maxlength="' + CHAT_MAX + '" placeholder="Napisz do graczy…" autocomplete="off"><button class="btn sm" id="csend" type="button">Wyślij</button></div>' +
    '<div class="chat-meta"><div class="cd-bar"><i id="cdbar"></i></div><span id="ccount" class="mut">0/' + CHAT_MAX + '</span></div></div>';
  $('#view').insertAdjacentElement('afterend', el);

  const cin = $('#cin'), csend = $('#csend'), cdbar = $('#cdbar'), ccount = $('#ccount');
  const send = (raw, isReact) => {
    const now = Date.now();
    if (!ch || !me) return;
    if (now < lockUntil) return toast('Za dużo wiadomości. Odczekaj ' + Math.ceil((lockUntil - now) / 1000) + ' s.', 1);
    if (isReact ? now - lastReact < REACT_CD : now - lastSend < CHAT_CD) return;
    const t = cleanMsg(raw); if (!t) return;
    burst = burst.filter(x => now - x < 12000);
    if (burst.length >= 6) { lockUntil = now + 8000; return toast('Zwolnij: czat zablokowany na 8 s.', 1); }
    burst.push(now); if (isReact) lastReact = now; else lastSend = now;
    try { ch.send({ type: 'broadcast', event: 'chat', payload: { u: me.id, t } }); } catch (_) {}
    const mp = lastG && lastG.players.find(p => p.id == me.id); if (mp) showMsg(mp, t, true);
    if (!isReact) { cin.value = ''; ccount.textContent = '0/' + CHAT_MAX; }
  };
  const syncCd = () => {
    const now = Date.now(), left = Math.max(0, CHAT_CD - (now - lastSend)), lock = Math.max(0, lockUntil - now);
    const wait = Math.max(left, lock);
    csend.disabled = wait > 0; csend.textContent = wait > 0 ? 'Wyślij (' + Math.ceil(wait / 1000) + ')' : 'Wyślij';
    cdbar.style.width = wait > 0 ? Math.min(100, wait / (lock ? 8000 : CHAT_CD) * 100) + '%' : '0%';
    const rl = Math.max(0, REACT_CD - (now - lastReact)) > 0 || lock > 0;
    el.querySelectorAll('[data-re]').forEach(b => b.disabled = rl);
  };
  chatTick = setInterval(syncCd, 150); syncCd();
  csend.onclick = () => send(cin.value, false);
  cin.onkeydown = e => { if (e.key == 'Enter') { e.preventDefault(); send(cin.value, false); } };
  cin.oninput = () => { ccount.textContent = cin.value.length + '/' + CHAT_MAX; };
  el.querySelectorAll('[data-re]').forEach(b => b.onclick = () => send(b.dataset.re, true));
  $('#chead').onclick = () => {
    chatOpen = !chatOpen; $('#cbody').hidden = !chatOpen; $('#chead').setAttribute('aria-expanded', String(chatOpen));
    if (chatOpen) { unread = 0; $('#cunread').hidden = true; const l = $('#clog'); l.scrollTop = l.scrollHeight; }
  };
  $('#clog').onclick = e => {
    const b = e.target.closest('[data-u]'); if (!b || b.dataset.u == me.id) return;
    const id = b.dataset.u, pl = lastG && lastG.players.find(p => p.id == id);
    if (muted.has(id)) { muted.delete(id); toast('Odciszono ' + (pl ? pl.username : 'gracza') + '.'); } else { muted.add(id); toast('Wyciszono ' + (pl ? pl.username : 'gracza') + ' (tylko u Ciebie).'); }
  };
  if (chatLog.length) { const l = $('#clog'); l.innerHTML = chatLog.join(''); l.scrollTop = l.scrollHeight; }
}

// Ochrona po stronie odbiorcy: nawet zmodyfikowany klient nie zaspamuje innych.
function rxOk(u) {
  const now = Date.now(), a = (rxMap[u] = (rxMap[u] || []).filter(x => now - x < 10000));
  if (a.length && now - a[a.length - 1] < 600) return false;
  if (a.length >= 8) return false;
  a.push(now); return true;
}

function floatReact(pl, e) {
  let L = document.getElementById('reactLayer');
  if (!L) { L = document.createElement('div'); L.id = 'reactLayer'; L.setAttribute('aria-hidden', 'true'); document.body.appendChild(L); }
  while (L.children.length >= 10) L.firstChild.remove();
  const f = document.createElement('div'); f.className = 'react-float' + (e === 'GG' ? ' gg' : '');
  f.style.left = (6 + Math.random() * 78) + '%';
  f.innerHTML = '<span>' + esc(e) + '</span><small>' + esc(pl.username) + '</small>';
  L.appendChild(f); setTimeout(() => f.remove(), 2800);
}

function showMsg(pl, t, own) {
  const react = REACTS.includes(t);
  if (react) floatReact(pl, t);
  chatLog.push('<div class="cm' + (own ? ' own' : '') + (react ? ' re' : '') + '"><time>' + hhmm() + '</time> <b data-u="' + esc(pl.id) + '" title="' + (own ? '' : 'Kliknij, aby wyciszyć') + '"><span class="av xs">' + avH(pl) + '</span>' + admTag(pl.username) + esc(pl.username) + '</b> ' + esc(t) + '</div>');
  chatLog = chatLog.slice(-50);
  const l = $('#clog');
  if (l) { l.innerHTML = chatLog.join(''); l.scrollTop = l.scrollHeight; }
  if (!own && !chatOpen && !react) { unread++; const u = $('#cunread'); if (u) { u.hidden = false; u.textContent = unread; } }
}

function chatIn(m) {
  const pl = lastG && lastG.players.find(p => p.id == (m && m.u)); if (!pl || typeof m.t != 'string' || pl.id == (me && me.id)) return;
  if (muted.has(pl.id) || blockedIds().has(pl.id) || !rxOk(pl.id)) return;
  const t = cleanMsg(m.t); if (t) showMsg(pl, t, false);
}

const liveStrip = g => {
  const el = $('#pvpLive'); if (!el) return;
  const R = (g.state && g.state.rolled) || {};
  el.innerHTML = g.players.map(p => '<span class="chip"><span class="av xs">' + avH(p) + '</span> ' + admTag(p.username) + esc(p.username) + ': <b>' + (p.left ? 'wyszedł' : R[p.id] ? '✅ gotowe' : (live[p.id] || 0)) + '</b></span>').join('');
};
// FIX: tok = unikalny token areny (pokój + numer gry + tryb). Stare areny nie zapisują postępu ani wyniku do nowej gry.
const pvpCtx = (id, tok) => Object.assign(arenaCtx(), { exit: () => {}, pvp: {
  progress: s => {
    if (curGame !== id || arenaFor !== tok) return;
    live[me.id] = s;
    if (ch) { try { ch.send({ type: 'broadcast', event: 'prog', payload: { u: me.id, s } }); } catch (_) {} }
    if (lastG) liveStrip(lastG);
  },
  submit: async s => {
    if (submitted.has(tok)) return; submitted.add(tok); // blokada podwójnego wysłania
    try { await rpc('game_submit', { p_game: id, p_score: Math.max(0, Math.round(s)) }); }
    catch (x) { submitted.delete(tok); toast(errMsg(x), 1); }
    await loadProf();
    if (curGame === id) { gk = ''; showGame(id); }
  }
} });

// Blackjack w pokoju: gracz kontra gracz, na zmianę (logika w bazie: bj_party_play).
async function bjParty(id, tok, g, action) {
  const v = $('#view'); if (!v) return;
  let box = document.getElementById('bjParty');
  if (!box || box.dataset.tok !== tok) {
    v.innerHTML = '<div class="card center" id="bjParty"></div>';
    box = document.getElementById('bjParty'); box.dataset.tok = tok;
  }
  let r;
  try { r = await rpc('bj_party_play', { p_game: String(id), p_action: action || 'view' }); }
  catch (x) { if (action) toast(errMsg(x), 1); else if (!box.innerHTML) box.textContent = errMsg(x); return; }
  if (curGame !== id || !box.isConnected || box.dataset.tok !== tok) return;
  if (!document.getElementById('bjCss')) {
    const st = document.createElement('style'); st.id = 'bjCss';
    st.textContent = `
#bjParty{background:radial-gradient(120% 80% at 50% 40%,#14523a,#0a2419 60%,#07140f);border:2px solid #2f7a52;border-radius:28px;padding:18px 12px;box-shadow:inset 0 0 60px #0009,0 20px 50px #0008;overflow:hidden;color:#fff}
.bj-pot{display:inline-block;padding:6px 16px;border-radius:99px;background:#0006;border:1px solid #ffd76a66;color:#ffd76a;font-weight:800}
.bj-seat{margin:14px 0;padding:10px 4px;border-radius:18px;border:2px solid transparent;transition:.3s}
.bj-seat.on{border-color:#7dff6b;animation:bjGlow 1.4s ease-in-out infinite}
.bj-name{font-weight:800;margin-bottom:8px}
.bj-sum{display:inline-block;min-width:34px;margin-left:8px;padding:2px 8px;border-radius:99px;background:#000a;color:#9dff8a;animation:bjPop .35s}
.bj-hand{display:flex;justify-content:center;min-height:112px;padding-left:26px}
.bj-card{position:relative;flex:0 1 76px;min-width:34px;height:108px;margin-left:-26px;border-radius:12px;background:linear-gradient(160deg,#fff,#e4ece6);color:#17210f;box-shadow:-4px 8px 18px #0008;font-weight:900}
.bj-card i{position:absolute;top:6px;left:8px;font-style:normal;font-size:20px;line-height:1}
.bj-card em{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:36px;padding-top:12px}
.bj-card.red{color:#c8304a}
.bj-card.back{background:repeating-linear-gradient(45deg,#1d4a37 0 8px,#173a2c 8px 16px);border:4px solid #eef5ef;box-sizing:border-box;color:#c8ff8a}
.bj-card.deal{animation:bjDeal .55s cubic-bezier(.2,.9,.3,1.2) backwards}
.bj-card.flip{animation:bjFlip .6s ease-out backwards}
.bj-msg{font-size:18px;font-weight:800;margin:10px 0}
.bj-msg.end{font-size:34px;animation:bjPop .7s cubic-bezier(.2,1.6,.4,1) .5s backwards}
.bj-msg.r2{color:#ffd76a;text-shadow:0 0 24px #ffb700}.bj-msg.r0{color:#ff6b81}
.bj-btns{display:flex;gap:10px;margin:8px 0}
.bj-btns button{flex:1;padding:16px;border:0;border-radius:16px;font-family:inherit;font-weight:800;font-size:17px;color:#06210f;background:linear-gradient(#9dff7a,#3fcf55);box-shadow:0 5px 0 #1f7a33;transition:.1s}
.bj-btns button+button{background:linear-gradient(#ffe08a,#f0ad2e);box-shadow:0 5px 0 #96660f}
.bj-btns button:active{transform:translateY(4px);box-shadow:0 1px 0 #0006}
.bj-btns button:disabled{opacity:.5}
.bj-conf{position:absolute;top:-12px;width:8px;height:14px;pointer-events:none;animation:bjFall 2.2s ease-in forwards}
@keyframes bjDeal{from{opacity:0;transform:translate(140px,-160px) rotate(40deg) scale(.6)}}
@keyframes bjFlip{from{transform:rotateY(90deg) scale(1.1)}}
@keyframes bjPop{from{opacity:0;transform:scale(.3)}}
@keyframes bjGlow{50%{box-shadow:0 0 26px #7dff6b66}}
@keyframes bjFall{to{transform:translateY(560px) rotate(720deg);opacity:0}}
@media(prefers-reduced-motion:reduce){#bjParty *{animation:none!important}.bj-conf{display:none}}`;
    document.head.appendChild(st);
  }
  // Animujemy tylko karty, których jeszcze nie było na stole.
  const prev = box.bjPrev || { mine: 0, opp: 0, shown: false };
  const card = (n, anim, i) => {
    const suit = '♠♥♣♦'[Math.floor(n / 13)] + '︎', rank = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'][n % 13];
    return '<span class="bj-card' + (Math.floor(n / 13) % 2 ? ' red' : '') + (anim ? ' ' + anim : '') + '" style="animation-delay:' + i * .12 + 's"><i>' + rank + '</i><em>' + suit + '</em></span>';
  };
  const sum = c => { let s = 0, a = 0; c.forEach(n => { const k = n % 13 + 1; if (k === 1) { a++; s += 11; } else s += Math.min(k, 10); }); while (s > 21 && a--) s -= 10; return s; };
  const opp = esc((g.players.find(p => p.id == r.opp_id) || {}).username || 'Przeciwnik');
  const oppCards = r.opp
    ? r.opp.map((n, i) => card(n, prev.shown ? '' : 'flip', i)).join('')
    : Array.from({ length: r.opp_count }, (_, i) => '<span class="bj-card back' + (i >= prev.opp ? ' deal' : '') + '" style="animation-delay:' + i * .12 + 's"><em>A</em></span>').join('');
  const myCards = r.mine.map((n, i) => card(n, i >= prev.mine ? 'deal' : '', i)).join('');
  const seat = (name, total, cards, on) => '<div class="bj-seat' + (on ? ' on' : '') + '"><div class="bj-name">' + name + '<span class="bj-sum">' + total + '</span></div><div class="bj-hand">' + cards + '</div></div>';
  const html = '<span class="bj-pot">🃏 Pula ' + g.pot + ' PLN*</span>' +
    seat(opp, r.opp ? sum(r.opp) : '?', oppCards, !r.finished && !r.my_turn) +
    seat('Ty', sum(r.mine), myCards, r.my_turn) +
    '<div class="bj-msg' + (r.finished ? ' end r' + r.result : '') + '">' + (r.finished ? ['Przegrana', 'Remis', 'Wygrana! 🏆'][r.result] : r.my_turn ? 'Twój ruch' : 'Ruch gracza ' + opp + '…') + '</div>' +
    (r.my_turn ? '<div class="bj-btns"><button type="button" data-bj="hit">➕ Dobierz</button><button type="button" data-bj="stand">✋ Pasuję</button></div>' : '') +
    '<p><button class="btn ghost sm" id="lv" data-leave>Opuść grę</button></p>';
  if (box.dataset.html !== html.replace(/ (deal|flip)\b/g, '')) {
    box.dataset.html = html.replace(/ (deal|flip)\b/g, '');
    const fresh = r.mine.length > prev.mine || r.opp_count > prev.opp || (r.opp && !prev.shown);
    box.innerHTML = html;
    box.bjPrev = { mine: r.mine.length, opp: r.opp_count, shown: !!r.opp };
    if (fresh) sfx('click');
    box.querySelectorAll('[data-bj]').forEach(b => b.onclick = () => { box.querySelectorAll('[data-bj]').forEach(x => x.disabled = true); box.dataset.html = ''; bjParty(id, tok, g, b.dataset.bj); });
    if (r.finished && r.result === 2 && !prev.shown) {
      box.style.position = 'relative';
      for (let i = 0; i < 60; i++) {
        const c = document.createElement('span'); c.className = 'bj-conf';
        c.style.cssText = 'left:' + Math.random() * 100 + '%;background:hsl(' + Math.random() * 360 + ' 90% 60%);animation-delay:' + (.5 + Math.random()) + 's';
        box.appendChild(c); setTimeout(() => c.remove(), 4000);
      }
    }
  }
  // Po pokazaniu kart wynik trafia do pokoju, a pokój rozlicza pulę.
  if (r.finished && !box.dataset.sent) {
    box.dataset.sent = '1';
    setTimeout(() => { if (curGame === id) pvpCtx(id, tok).pvp.submit(r.result); }, 4000);
  }
}

// Własny popup potwierdzenia (zwykłe confirm() bywa blokowane przez przeglądarkę).
let leaving = false;
function confirmModal(title, text, yes, no) {
  return new Promise(res => {
    const o = document.createElement('div');
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.style.cssText = 'position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);backdrop-filter:blur(6px)';
    o.innerHTML = '<div style="width:min(380px,100%);background:linear-gradient(#1c3140,#15252f);border:1px solid rgba(255,255,255,.14);border-radius:18px;box-shadow:0 30px 80px #000c;padding:24px;text-align:center;color:#fff">' +
      '<div style="font-size:42px">🏳️</div>' +
      '<h3 style="margin:8px 0 6px">' + esc(title) + '</h3>' +
      '<p style="margin:0 0 18px;color:#b1bad3;font-size:14px;line-height:1.5">' + esc(text) + '</p>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
      '<button type="button" class="btn danger" data-y>' + esc(yes) + '</button>' +
      '<button type="button" class="btn ghost" data-n>' + esc(no) + '</button></div></div>';
    const kd = e => { if (e.key === 'Escape') done(false); };
    const done = v => { document.removeEventListener('keydown', kd); o.remove(); res(v); };
    o.onclick = e => { if (e.target === o) done(false); };
    o.querySelector('[data-y]').onclick = () => done(true);
    o.querySelector('[data-n]').onclick = () => done(false);
    document.addEventListener('keydown', kd);
    document.body.appendChild(o);
    o.querySelector('[data-n]').focus();
  });
}

// Okienko z wynikiem w stylu Stake: mnożnik i kwota. payout = 0 oznacza przegraną.
const resultShown = new Set();
function showResult(stake, payout) {
  const old = document.getElementById('resultPop'); if (old) old.remove();
  const won = payout > 0, col = won ? '#00e701' : '#ed4163';
  const o = document.createElement('div'); o.id = 'resultPop';
  o.setAttribute('role', 'status');
  o.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:100002;min-width:200px;padding:18px 28px;text-align:center;background:#1a2c38;border:4px solid ' + col + ';border-radius:10px;box-shadow:0 20px 60px #000c;color:#fff;cursor:pointer';
  o.innerHTML = '<div style="font-size:34px;font-weight:900;color:' + col + '">' + (won ? (payout / stake).toFixed(2) : '0.00') + '×</div>' +
    '<div style="height:2px;background:#2f4553;margin:10px auto;width:60px"></div>' +
    '<div style="font-size:18px;font-weight:800;color:' + col + '">' + (won ? 'Wygrałeś ' + payout : 'Przegrałeś ' + stake) + ' PLN*</div>';
  o.onclick = () => o.remove();
  document.body.appendChild(o);
  setTimeout(() => o.remove(), 4000);
}

async function leaveRoom(id) {
  if (leaving || !id) return;
  const g = lastG, playing = !!(g && g.status == 'active' && g.state && g.state.phase == 'play');
  if (playing) {
    const ok = await confirmModal('Poddać mecz?', 'Czy na pewno chcesz poddać mecz? Opuszczasz trwającą grę, a Twoja stawka przepada.', 'Tak, poddaję', 'Wróć do meczu');
    if (!ok || curGame !== id) return;
  }
  leaving = true; toast('Wychodzę z pokoju…');
  let err = null;
  try { stop(); } catch (_) {}
  try { await Promise.race([rpc('leave_room', { p_game: id }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]); } catch (x) { err = x; }
  try { await loadProf(); } catch (_) {}
  leaving = false;
  if (err && !/forbidden|not_found|no_game|not found/i.test((err && err.message) || '')) { toast(errMsg(err), 1); return openGame(id); }
  try { sessionStorage.removeItem(OPEN_KEY); } catch (_) {}
  go('play');
  if (playing && !err && g.stake > 0) showResult(g.stake, 0); // poddanie meczu = przegrana stawka
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-leave]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  leaveRoom(curGame);
}, true);

// Pokój, do którego nikt nie dołączył, zamyka się po 5 minutach (stawka wraca na saldo).
const WAIT_LIMIT = 5 * 60 * 1000, waitSince = {};

async function showGame(id) {
  if (curGame !== id) return;
  const seq = ++showSeq;
  let g;
  try { g = await rpc('game_view', { p_game: id }); failCnt = 0; }
  catch (x) {
    if (leaving) return; // FIX: w trakcie wychodzenia ignorujemy błędy z odpytywania
    if (seq !== showSeq || curGame !== id) return;
    const msg = (x && x.message) || '';
    // Chwilowy błąd sieci nie może wyrzucać z pokoju — próbujemy ponownie przy następnym odpytaniu.
    if (!/forbidden|not_found|no_game|not found/i.test(msg)) { if (++failCnt === 4) toast('Problem z połączeniem. Próbuję ponownie…', 1); return; }
    const was = lastG && lastG.id == id && lastG.players.some(p => p.id == lastG.me) && /forbidden/.test(msg);
    toast(was ? 'Dowódca wyrzucił Cię z pokoju. Stawka wróciła na saldo.' : errMsg(x), 1);
    if (was) { lastG = null; await loadProf(); }
    return go('play');
  }
  if (leaving) return;
  if (seq !== showSeq || curGame !== id) return;
  await loadAv(g.players.map(p => p.username));
  if (seq !== showSeq || curGame !== id) return; // odrzuć spóźnioną, nieaktualną odpowiedź
  const v = $('#view'); if (!v) return;
  lastG = g;
  const mine = g.me, S = g.state || {}, rolled = S.rolled || {}, final = S.final || {}, score = S.score || {};
  const meP = g.players.find(p => p.id == mine) || {}, alive = g.players.filter(p => !p.left), n = alive.length;
  const playing = g.status == 'active' && S.phase == 'play', arenaId = ARENA_OF[g.type];
  // Auto-zamknięcie: host czeka w poczekalni sam dłużej niż 5 minut.
  if (g.status == 'waiting' && n < 2 && g.host == mine) {
    const t0 = waitSince[id] || (waitSince[id] = Date.now());
    if (Date.now() - t0 >= WAIT_LIMIT) {
      delete waitSince[id];
      toast('Pokój zamknięty: nikt nie dołączył w ciągu 5 minut. Stawka wróciła na saldo.', 1);
      leaveRoom(id);
      return;
    }
  } else delete waitSince[id];
  const tok = id + ':' + (g.game_no || 1) + ':' + g.type; // każda gra w serii = osobna arena
  // Seria (best of N): przy starcie kolejnej gry 3 s przerwy i popup „Nowa runda”.
  const gno = +g.game_no || 1;
  if (gno > seenNo) {
    if (seenNo > 0 && (+g.games || 1) > 1 && g.status == 'active') {
      const swn = S.series || {};
      pauseUntil = Date.now() + 2800;
      roundPopup('Nowa runda!', 'Gra ' + Math.min(gno, +g.games) + '/' + g.games + ' · ' + g.players.map(p => esc(p.username) + ' ' + (swn[p.id] || 0)).join(' – '), 3000, () => { if (curGame === id) { gk = ''; showGame(id); } });
    }
    seenNo = gno;
  }
  if (g.status != 'active') hideRound();
  if (g.status == 'active' && Date.now() < pauseUntil) {
    if (arenaFor) { if (window.Arena) { try { Arena.close(); } catch (_) {} } arenaFor = null; }
    gk = '';
    if (!$('#pvpWait')) v.innerHTML = '<div class="card center" id="pvpWait"><div class="mut">Następna gra za chwilę…</div></div>';
    return;
  }
  if (playing && g.type == 'bj_duel' && g.players.length == 2 && !rolled[mine] && !meP.left) {
    if (arenaFor) { if (window.Arena) { try { Arena.close(); } catch (_) {} } arenaFor = null; }
    gk = '';
    return bjParty(id, tok, g);
  }
  // Gry zręcznościowe: plansza gry nie może być przerysowywana przy każdej aktualizacji pokoju.
  if (playing && arenaId && !rolled[mine] && !meP.left) {
    if (arenaFor !== tok) {
      if (arenaFor && window.Arena) { try { Arena.close(); } catch (_) {} }
      arenaFor = tok; gk = ''; live = {};
      v.innerHTML = '<div class="card center"><div class="mut">' + MODES[g.type][0] + ' ' + MODES[g.type][1] + ' · pula ' + g.pot + ' PLN* · wszyscy grają jednocześnie</div><div id="pvpLive" class="chips" style="justify-content:center"></div><button class="btn ghost sm" id="lv" data-leave>Opuść grę</button></div><div id="pvpArena"></div>';
      if (window.Arena) { try { Arena.open($('#pvpArena'), arenaId, pvpCtx(id, tok)); } catch (e) { toast('Nie udało się uruchomić gry. Odśwież stronę.', 1); } }
    }
    liveStrip(g); return;
  }
  // Gry planszowe i imprezowe (Czwórka, Warcaby, Statki, Kości oszusta): jedna plansza na całą grę, bez przerysowywania.
  if (PARTY[g.type] && window.AstraParty && (playing || g.status == 'finished') && !meP.left) {
    const ptok = id + ':' + (g.game_no || 1) + ':' + g.type;
    if (partyFor !== ptok) {
      if (arenaFor) { if (window.Arena) { try { Arena.close(); } catch (_) {} } arenaFor = null; }
      partyFor = ptok; partyFoot = ''; gk = '';
      v.innerHTML = '<div class="card center"><div class="mut" id="ptHead"></div><div id="ptHost"></div><div id="ptFoot"></div></div>';
      const reload = () => { gk = ''; return showGame(id); };
      try { AstraParty.mount($('#ptHost'), g.type, { rpc, avH, esc, toast, errMsg, sfx, reload }); } catch (e) { toast('Nie udało się uruchomić gry. Odśwież stronę.', 1); }
    }
    const head = $('#ptHead'); if (head) head.textContent = MODES[g.type][0] + ' ' + MODES[g.type][1] + ' · pula ' + g.pot + ' PLN* · kod ' + g.code + ((+g.games || 1) > 1 ? ' · seria best of ' + g.games + ' (gra ' + Math.min(g.game_no || 1, g.games) + '/' + g.games + ': ' + g.players.map(p => p.username + ' ' + ((S.series || {})[p.id] || 0)).join(' – ') + ')' : '');
    try { AstraParty.update(g); } catch (e) { console.error(e); }
    const fkey = g.status + ':' + (g.idle ? 1 : 0) + ':' + (S.rematch_id || '') + ':' + (meP.result || '');
    if (fkey !== partyFoot) {
      partyFoot = fkey; const ft = $('#ptFoot'); if (ft) {
        if (g.status == 'finished') {
          const win = g.players.filter(p => p.result == 'win'), iWon = meP.result == 'win', gain = win.length ? Math.floor(g.pot / win.length) - g.stake : 0;
          ft.innerHTML = '<h2 class="' + (iWon ? 'win' : 'lose') + '">' + (iWon ? 'Wygrana! +' + gain : 'Przegrana −' + g.stake) + ' PLN*' + (win.length > 1 ? ' (remis, pula dzielona)' : '') + '</h2><p class="mut">Zwycięża: ' + win.map(p => esc(p.username)).join(', ') + '</p><p><button class="btn" id="rm">🔁 ' + (S.rematch_id ? 'Dołącz do rewanżu' : 'Rewanż') + '</button> <button class="btn ghost" id="bk">Wróć do lobby</button></p>';
        } else ft.innerHTML = '<p><button class="btn ghost" id="lv" data-leave>Opuść grę</button>' + (g.idle ? ' <button class="btn" id="kk">⏱ Wyrzuć nieaktywnych</button>' : '') + '</p>';
        if ($('#kk')) $('#kk').onclick = async () => { try { await rpc('kick_idle', { p_game: id }); } catch (x) { toast(errMsg(x), 1); } await loadProf(); gk = ''; showGame(id); };
        if ($('#rm')) $('#rm').onclick = async () => { if (!(await hasFunds(g.stake))) return; try { const r = await rpc('rematch', { p_game: id }); await loadProf(); openGame(r.game_id); } catch (x) { toast(errMsg(x), 1); } };
        if ($('#bk')) $('#bk').onclick = () => go('play');
      }
    }
    if (g.status == 'finished' && meP.result && g.stake > 0 && !resultShown.has(id) && g.players.some(p => p.result == 'win')) {
      resultShown.add(id); const winners = g.players.filter(p => p.result == 'win').length;
      setTimeout(() => { if (curGame === id) showResult(g.stake, meP.result == 'win' ? Math.floor(g.pot / winners) : 0); }, 2600);
    }
    if (g.status == 'finished' && meP.result) countOnce(id, meP.result == 'win');
    if (g.status == 'finished') loadProf();
    return;
  }
  if (partyFor) { if (window.AstraParty) { try { AstraParty.unmount(); } catch (_) {} } partyFor = null; partyFoot = ''; gk = ''; }
  if (arenaFor) { if (window.Arena) { try { Arena.close(); } catch (_) {} } arenaFor = null; }
  const key = JSON.stringify(g) + JSON.stringify(g.players.map(p => COS[p.username]));
  // FIX: jeśli stan pokoju się nie zmienił, ale box zaproszeń nie powstał (wolna sieć, przerwane ładowanie) — dorysuj go.
  if (key === gk) { const ib = $('#invBox'); if (g.status == 'waiting' && ib && !ib.dataset.st) inviteBox(g); return; }
  gk = key;

  const nm = u => esc((g.players.find(p => p.id == u) || {}).username || '?');
  const diceTxt = u => !final[u] ? '' : g.type == 'cards_duel' ? CARD_RANKS[final[u][0] - 2] + ' (' + final[u][0] + ')' : final[u].map(k => FACE[k - 1]).join(' ') + ' = ' + (final[u][0] + final[u][1]);
  const selecting = g.status == 'active' && S.phase == 'select', mode = MODES[g.type];
  const sub = p => {
    if (p.left) return '';
    if (g.status == 'waiting') return '';
    if (selecting) return S.method == 'draft' ? (S.turn == p.id ? '⏳ wybiera' : '') : (S.picks && S.picks[p.id] ? MODES[S.picks[p.id]][0] + ' ' + MODES[S.picks[p.id]][1] : '…');
    if (g.type == 'rps_duel' || g.type == 'coin_duel') return 'Punkty: ' + (score[p.id] || 0) + (g.status == 'active' && rolled[p.id] ? ' · ✅' : '');
    if (g.type == 'dice_duel' || g.type == 'cards_duel') return g.status == 'finished' ? diceTxt(p.id) : (rolled[p.id] ? '✅ rzucił' : '…');
    return g.status == 'finished' ? (final[p.id] != null ? 'Wynik: ' + final[p.id] : '') : (rolled[p.id] ? '✅ oddał wynik' : '…');
  };
  const title = g.status == 'waiting' ? 'Poczekalnia' : selecting ? 'Wybór trybu · ' + (S.method == 'draft' ? 'draft' : 'głosowanie') : (mode ? mode[0] + ' ' + mode[1] : 'Pokój');
  const games = +g.games || 1, rounds = +g.rounds || 0, sw = S.series || {};
  const seriesTxt = (games > 1 ? ' · seria best of ' + games + (g.status == 'active' || g.status == 'finished' ? ' (gra ' + Math.min(g.game_no || 1, games) + '/' + games + ': ' + g.players.map(p => esc(p.username) + ' ' + (sw[p.id] || 0)).join(' – ') + ')' : '') : '') + (rounds ? ' · rundy: ' + rounds : '');
  let h = '<div class="card center"><div class="mut">' + title + ' · pula ' + g.pot + ' PLN* · ' + n + '/' + g.max + ' graczy' + seriesTxt + '</div><div class="code">' + esc(g.code) + '</div>' +
    '<div class="vs" style="flex-wrap:wrap">' + g.players.map(p => '<div class="pl"><div class="av big' + cosCls(p.username) + '">' + avH(p) + '</div><b>' + admTag(p.username) + esc(p.username) + (p.id == mine ? ' (Ty)' : '') + (p.id == g.host ? ' 👑 Dowódca' : '') + (p.left ? ' · wyszedł' : '') + '</b><div>' + cosTag(p.username) + '</div><div class="dice">' + sub(p) + '</div>' + (g.host == mine && p.id != mine && (g.status == 'waiting' || selecting) ? '<div style="display:block;position:static;clear:both;margin-top:8px"><button type="button" class="btn ghost sm" data-kick="' + esc(p.id) + '" data-name="' + esc(p.username) + '">✖ Wyrzuć</button></div>' : '') + '</div>').join('') + '</div>';
  if (g.status == 'waiting') {
    h += '<p class="mut">Podaj znajomym kod. Max ' + g.max + ' graczy. Tryb wybierzecie ' + (S.method == 'draft' ? 'w drafcie (na zmianę usuwacie tryby, ostatni zostaje)' : 'głosowaniem (wszyscy muszą wskazać ten sam tryb)') + '. Pokój zamknie się automatycznie po 5 minutach bez graczy.</p>' +
      (g.host == mine ? (n >= 2 ? '<button class="btn" id="st">▶ Rozpocznij (' + n + '/' + g.max + ')</button> ' : '<p>Czekam na co najmniej 1 gracza…</p>') : '<p>Czekam, aż host rozpocznie grę…</p>') + '<button class="btn ghost" id="cp">🔗 Skopiuj link zaproszenia</button> <button class="btn ghost" id="lv" data-leave>Opuść pokój (zwrot stawki)</button>';
  } else if (selecting) {
    const pool = poolFor(n), rem = S.method == 'draft' ? (S.remaining || pool) : pool, myTurn = S.turn == mine;
    h += S.method == 'draft' ? '<p>' + (myTurn ? '<b>Twoja kolej: usuń jeden tryb.</b>' : 'Teraz usuwa: <b>' + nm(S.turn) + '</b>.') + ' Zostanie ostatni.</p>' : '<p>Wskaż tryb. Gra ruszy, gdy <b>wszyscy</b> wybiorą ten sam. Wybory widzicie na żywo, swój możesz zmienić.</p>';
    h += '<div class="stake-presets">' + pool.map(m => {
      const out = !rem.includes(m), voters = g.players.filter(p => S.picks && S.picks[p.id] == m).map(p => '<span class="av xs">' + avH(p) + '</span>').join(''), picked = S.method != 'draft' && S.picks && S.picks[mine] == m;
      const dis = S.method == 'draft' ? (out || !myTurn) : false;
      return '<button type="button" class="btn ' + (picked ? '' : 'ghost') + '" data-sel="' + m + '"' + (dis ? ' disabled' : '') + (out ? ' style="opacity:.4;text-decoration:line-through"' : '') + '>' + MODES[m][0] + ' ' + MODES[m][1] + (voters ? ' ' + voters : '') + (out && S.bans && S.bans[m] ? ' (✕ ' + nm(S.bans[m]) + ')' : '') + '</button>';
    }).join(' ') + '</div><p><button class="btn ghost" id="lv" data-leave>Opuść pokój (zwrot stawki)</button> ' + (g.idle ? '<button class="btn" id="kk">⏱ Anuluj nieaktywny pokój</button>' : '') + '</p>';
  } else if (g.status == 'active') {
    if (S.last_game && games > 1) h += '<p class="mut">Poprzednia gra wygrał: ' + ((S.last_game.winners || []).map(nm).join(', ') || '—') + '.</p>';
    if (S.last_tie) h += '<p class="mut">Remis (' + S.last_tie.sum + '): rzucacie jeszcze raz.</p>';
    if (S.last) h += '<p class="mut">Ostatnia runda: ' + g.players.map(p => nm(p.id) + ' ' + (g.type == 'rps_duel' ? RPS : COIN)[S.last.moves[p.id]]).join(' · ') + (S.last.coin ? ' · wypadło: ' + COIN[S.last.coin] : '') + '</p>';
    if (g.type == 'rps_duel' || g.type == 'coin_duel') {
      const o = g.type == 'rps_duel' ? RPS : COIN;
      h += '<p class="mut">' + (g.type == 'rps_duel' ? 'Do ' + (rounds || 3) + ' punktów.' : 'Typuj wynik rzutu monetą. Do ' + (rounds || 2) + ' punktów; gdy obaj trafiacie albo pudłujecie, runda się powtarza.') + '</p>' + (rolled[mine] ? '<p>Czekam na ruch przeciwnika…</p>' : Object.keys(o).map(k => '<button class="btn" data-mv="' + k + '">' + o[k] + '</button>').join(' ') + ' ');
    } else if (g.type == 'dice_duel' || g.type == 'cards_duel') {
      h += rolled[mine] ? '<p>Czekam na pozostałych graczy…</p>' : '<button class="btn" id="rl">' + (g.type == 'cards_duel' ? '🔢 Dobierz kartę' : '🎲 Rzuć kośćmi') + '</button> ';
    } else h += '<p>✅ Twój wynik został zapisany. Czekam na pozostałych graczy…</p>';
    h += '<button class="btn ghost" id="lv" data-leave>Opuść grę</button>' + (g.idle ? ' <button class="btn" id="kk">⏱ Wyrzuć nieaktywnych</button>' : '');
  }
  if (g.status == 'finished') {
    const win = g.players.filter(p => p.result == 'win'), iWon = meP.result == 'win', gain = win.length ? Math.floor(g.pot / win.length) - g.stake : 0;
    h += '<h2 class="' + (iWon ? 'win' : 'lose') + '">' + (iWon ? 'Wygrana! +' + gain : 'Przegrana −' + g.stake) + ' PLN*' + (win.length > 1 ? ' (remis, pula dzielona)' : '') + '</h2><p class="mut">Zwycięża: ' + win.map(p => esc(p.username)).join(', ') + '</p><p><button class="btn" id="rm">🔁 ' + (S.rematch_id ? 'Dołącz do rewanżu' : 'Rewanż') + '</button> <button class="btn ghost" id="bk">Wróć do lobby</button></p>';
  }
  // Okienko z wynikiem pokazujemy raz na zakończoną grę (każdy gracz widzi swój wynik).
  if (g.status == 'finished' && meP.result && g.stake > 0 && !resultShown.has(id) && g.players.some(p => p.result == 'win')) {
    resultShown.add(id);
    const winners = g.players.filter(p => p.result == 'win').length;
    showResult(g.stake, meP.result == 'win' ? Math.floor(g.pot / winners) : 0);
  }
  if (g.status == 'finished' && meP.result) countOnce(id, meP.result == 'win');
  if (g.status == 'cancelled') h += '<p>Pokój zamknięty, stawki zwrócone.</p><button class="btn" id="bk">Wróć</button>';
  v.innerHTML = h + '</div>' + (g.status == 'waiting' ? '<div id="invBox" class="card"><h3>👥 Zaproś znajomych</h3><p class="mut">Ładowanie znajomych…</p></div>' : '');
  if (g.status == 'waiting') inviteBox(g);
  const act = (fn, a) => async () => { try { await rpc(fn, a); } catch (x) { toast(errMsg(x), 1); } await loadProf(); gk = ''; showGame(id); };
  if (v.querySelector('#st')) v.querySelector('#st').onclick = act('start_room', { p_game: id });
  v.querySelectorAll('[data-kick]').forEach(b => b.onclick = async () => {
    if (!confirm('Wyrzucić gracza ' + b.dataset.name + '? Jego stawka wróci na saldo, a on nie wróci do tego pokoju.')) return;
    await act('kick_player', { p_game: id, p_user: b.dataset.kick })();
  });
  if ($('#kk')) $('#kk').onclick = act('kick_idle', { p_game: id });
  if ($('#rm')) $('#rm').onclick = async () => { if (!(await hasFunds(g.stake))) return; try { const r = await rpc('rematch', { p_game: id }); await loadProf(); openGame(r.game_id); } catch (x) { toast(errMsg(x), 1); } };
  if ($('#cp')) $('#cp').onclick = async () => {
    const url = location.origin + '/duel.html?room=' + g.code;
    try { if (navigator.share) { await navigator.share({ title: 'ASTRA Bitwy', text: 'Dołącz do mojej bitwy! Kod: ' + g.code, url }); return; } } catch (_) { return; }
    try { await navigator.clipboard.writeText(url); toast('Link skopiowany. Wyślij go znajomym.'); } catch (_) { toast('Kod pokoju: ' + g.code); }
  };
  if ($('#rl')) $('#rl').onclick = act('game_roll', { p_game: id });
  if ($('#bk')) $('#bk').onclick = () => go('play');
  v.querySelectorAll('[data-sel]').forEach(b => b.onclick = act('room_select', { p_game: id, p_mode: b.dataset.sel }));
  v.querySelectorAll('[data-mv]').forEach(b => b.onclick = act('game_move', { p_game: id, p_move: b.dataset.mv }));
  if (g.status == 'finished') loadProf(); else if (g.status == 'cancelled') { stop(); loadProf(); }
}

async function histView() {
  const v = $('#view');
  v.innerHTML = '<div class="card"><div class="tabs"><button data-f="">Wszystkie</button><button data-f="win">Wygrane</button><button data-f="loss">Przegrane</button></div><div class="tw" id="hl">Ładowanie…</div></div>';
  const load = async f => {
    v.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b.dataset.f == f));
    let q = sb.from('my_history').select('*').order('finished_at', { ascending: false }).limit(100);
    if (f) q = q.eq('result', f);
    const [{ data, error }, casino] = await Promise.all([q, sb.from('casino_rounds').select('*').order('created_at', { ascending: false }).limit(100)]);
    if (error) return toast(errMsg(error), 1);
    if (casino.error) return toast(errMsg(casino.error), 1);
    const rows = [...(data || []).map(r => ({ ...r, kind: 'battle', date: r.finished_at })), ...(casino.data || []).map(r => ({ ...r, kind: 'casino', date: r.created_at, result: r.won ? 'win' : 'loss', chips: r.profit, opponent: '—' }))].filter(r => !f || r.result === f).sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0,100);
    $('#hl').innerHTML = rows.length ? '<table><tr><th>Tryb / gra</th><th>Przeciwnik</th><th>Wynik</th><th>Zmiana</th><th>Data</th></tr>' + rows.map(r => '<tr><td>' + (r.kind === 'battle' ? 'Bitwa · ' + ((PVP[r.game_type] || [])[1] || 'Kości 1v1') : String(r.game_type).startsWith('duel_') ? 'Bitwa vs Bot · ' + esc(((window.Arena && Arena.GAMES.find(g => 'duel_' + g.id === r.game_type)) || {}).name || r.game_type) : 'Kasyno · ' + esc(r.game_type)) + '</td><td>' + esc(r.opponent || '—') + '</td><td class="' + (r.result == 'win' ? 'win' : 'lose') + '">' + (r.result == 'win' ? 'Wygrana' : 'Przegrana') + '</td><td>' + (r.chips > 0 ? '+' : '') + r.chips + '</td><td>' + fdate(r.date) + '</td></tr>').join('') + '</table>' : '<p class="mut">Brak rozegranych gier.</p>';
  };
  v.querySelectorAll('[data-f]').forEach(b => b.onclick = () => load(b.dataset.f));
  load('');
}

async function rankView() {
  const v = $('#view'), L = [['balance', '💰', 'TOP wspólnego balansu', 'PLN'], ['wins', '🏆', 'TOP zwycięstw (gry + bitwy)', 'wygr.'], ['games_played', '🎮', 'TOP rozegranych gier (gry + bitwy)', 'gier'], ['casino_profit', '📈', 'TOP zysku z gier kasyna', 'PLN'], ['casino_games_played', '🎰', 'TOP rund kasyna', 'rund']];
  v.innerHTML = '<div class="grid2 rk-grid">' + L.map(l => '<div class="card rk-card"><div class="rk-title"><span>' + l[1] + '</span><h3>' + l[2] + '</h3></div><div id="rk_' + l[0] + '" class="rk-list"><p class="mut">Ładowanie…</p></div></div>').join('') + '</div>';
  const medal = ['🥇', '🥈', '🥉'], fmt = (n, k) => (k == 'casino_profit' && n > 0 ? '+' : '') + Number(n || 0).toLocaleString('pl-PL');
  await Promise.all(L.map(async ([k, , , unit]) => {
    const { data, error } = await sb.from('leaderboard').select('*').order(k, { ascending: false }).limit(20);
    if (!$('#rk_' + k)) return;
    if (error) { $('#rk_' + k).innerHTML = '<p class="lose">Błąd</p>'; return; }
    await loadAv(data.map(r => r.username));
    if (!$('#rk_' + k)) return;
    $('#rk_' + k).innerHTML = data.length ? data.map((r, i) => '<div class="rk-row' + (i < 3 ? ' top top' + (i + 1) : '') + (prof && r.username == prof.username ? ' me' : '') + '"><span class="rk-pos">' + (medal[i] || i + 1) + '</span><span class="av rk-av' + cosCls(r.username) + '">' + avH(r) + '</span><b class="rk-name">' + esc(r.username) + cosTag(r.username) + (prof && r.username == prof.username ? '<small>TY</small>' : '') + '</b><span class="rk-val ' + (k == 'casino_profit' ? (r[k] < 0 ? 'neg' : r[k] > 0 ? 'pos' : '') : '') + '">' + fmt(r[k], k) + ' <small>' + unit + '</small></span></div>').join('') : '<p class="mut">Brak danych.</p>';
  }));
}

function profView() {
  const v = $('#view'), p = prof, wr = p.games_played ? Math.round(p.wins / p.games_played * 100) : 0;

  const tile = (l, val, a, b2) => '<div class="pt" style="--a:' + a + ';--b:' + b2 + '"><small>' + l + '</small><b>' + val + '</b></div>';
  v.innerHTML = '<div class="prof-hero"><span class="av big' + cosCls(p.username) + '" id="profAv">' + avH(p) + '</span><div class="pw"><div class="pn">' + esc(p.username) + '</div><div id="profTitle">' + cosTag(p.username) + '</div>' + (p.vip ? '<span class="vipt" style="color:#ffd76a;font-weight:800">✦ VIP</span>' : '') + '</div><div class="prof-tiles">' +
    tile('Gry', p.games_played, '#3b82f6', '#1d4ed8') + tile('Wygrane', p.wins, '#22c55e', '#15803d') + tile('Przegrane', p.losses, '#ef4444', '#b91c1c') + tile('Win rate', wr + '%', '#a855f7', '#6d28d9') + '</div></div>' +
    '<div class="grid2"><div class="card"><h3>Profil</h3><div class="avs">' + AV.map(a => '<button data-a="' + a + '" class="' + (a == p.avatar ? 'on' : '') + '">' + a + '</button>').join('') + '</div><label>Nick<input id="pn" maxlength="16" value="' + esc(p.username) + '"></label><button class="btn" id="ps">Zapisz</button>' +
    '<p class="mut">Dołączono: ' + fdate(p.created_at) + '</p>' + (p.vip ? '<p style="color:#d6a743;font-weight:800">✦ Ranga VIP aktywna · dzienny bonus +250 PLN na stronie głównej</p>' : '<div class="vip-info"><b>✦ VIP na zawsze za 20 PLN</b> — dzienny bonus +250 PLN. Link do płatności (tipply) wkrótce.</div>') + '</div>' +
    '<div class="card"><h3>Zmiana hasła</h3><label>Nowe hasło<input id="np" type="password" autocomplete="new-password"></label><button class="btn" id="pc">Zmień hasło</button></div>' + avatarCard(p) + '</div><div class="card inv-card" id="invHost" style="margin-top:14px"><h3>🎒 Ekwipunek</h3><p class="mut">Ładowanie…</p></div>';

  avatarHandlers(); invCard();

  let av = p.avatar;

  v.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    av = b.dataset.a;
    v.querySelectorAll('[data-a]').forEach(x => x.classList.toggle('on', x == b));
  });

  $('#ps').onclick = async () => {
    const u = $('#pn').value.trim();

    if (!/^[A-Za-z0-9_]{3,16}$/.test(u))
      return toast('Nick: 3–16 znaków (litery, cyfry, _).', 1);

    if (typeof isBadNick === 'function' && isBadNick(u))
      return toast('Ten nick jest niedozwolony. Wybierz inną nazwę.', 1);

    const { error } = await sb.from('profiles')
      .update({ username: u, avatar: av })
      .eq('id', me.id);

    if (error) return toast(errMsg(error), 1);

    toast('Zapisano.');
    await loadProf();
    main();
  };

  $('#pc').onclick = async () => {
    const pw = $('#np').value;
    if (pw.length < 8) return toast('Hasło musi mieć co najmniej 8 znaków.', 1);

    const { error } = await sb.auth.updateUser({ password: pw });
    toast(error ? errMsg(error) : 'Hasło zmienione.', !!error);
    $('#np').value = '';
  };
}


async function repView() {
  const v = $('#view');
  const { data: hist } = await sb.from('my_history').select('game_id,game_type,finished_at').order('finished_at', { ascending: false }).limit(20);
  const { data: reports, error: reportsError } = await sb.from('reports').select('*,report_messages(*)').order('created_at', { ascending: false });
  if (reportsError) { v.innerHTML = '<div class="card"><p class="lose">Nie udało się pobrać zgłoszeń: ' + esc(errMsg(reportsError)) + '</p></div>'; return; }
  const active = (reports || []).find(r => r.status === 'new' || r.status === 'in_progress');
  const formMarkup = active
    ? '<div class="notice-limit"><b>Masz już otwarte zgłoszenie #' + active.id + '.</b><p>Możesz dopisać wiadomość w istniejącym zgłoszeniu. Kolejne zgłoszenie będzie możliwe po zamknięciu obecnego przez administrację.</p></div>'
    : '<form id="rf"><label>Tytuł<input name="t" maxlength="120" required minlength="3"></label><label>Kategoria<select name="c"><option value="game">Problem z grą</option><option value="balance">Saldo / wirtualne PLN</option><option value="account">Konto i profil</option><option value="opp">Gracz / zachowanie</option></select></label><label>Priorytet<select name="pr"><option value="normal">Normalny</option><option value="low">Niski</option><option value="high">Wysoki</option></select></label><label>Powiązana bitwa (opcjonalnie)<select name="g"><option value="">—</option>' + (hist || []).map(h => '<option value="' + h.game_id + '">' + esc((PVP[h.game_type] || [])[1] || h.game_type) + ' · ' + fdate(h.finished_at) + '</option>').join('') + '</select></label><label>Opis<textarea name="d" required minlength="5" maxlength="4000"></textarea></label><button class="btn" type="submit">Wyślij zgłoszenie</button></form>';
  v.innerHTML = '<div class="report-layout"><div class="card"><span class="eyebrow">CENTRUM POMOCY</span><h3>🐛 Zgłoś problem</h3><p class="mut">Jedno otwarte zgłoszenie na konto. Odpowiedź administratora pojawi się poniżej.</p>' + formMarkup + '</div><div class="card"><span class="eyebrow">TWOJE KONTO</span><h3>Moje zgłoszenia</h3><div id="rl">Ładowanie…</div></div></div>';
  if ($('#rf')) $('#rf').onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const title = (f.get('t') || '').trim(), description = (f.get('d') || '').trim();
    if (title.length < 3 || description.length < 5) return toast('Uzupełnij tytuł i opis (min. 3 i 5 znaków).', 1);
    const btn = ev.target.querySelector('button[type="submit"]'); btn.disabled = true;
    const { error } = await sb.from('reports').insert({ user_id: me.id, title, description, category: f.get('c'), priority: f.get('pr'), game_id: f.get('g') || null });
    if (error) { btn.disabled = false; return toast(error.code == '23505' ? 'Masz już otwarte zgłoszenie.' : errMsg(error), 1); }
    sfx('success'); toast('Zgłoszenie wysłane.'); repView();
  };
  $('#rl').innerHTML = reports && reports.length ? reports.map(r => '<article class="report-item"><div class="report-top"><div><span class="badge ' + r.status + '">' + STL[r.status] + '</span> <b>#' + r.id + ' ' + esc(r.title) + '</b></div><time>' + fdate(r.created_at) + '</time></div><div class="msg">' + esc(r.description) + '</div>' + (r.report_messages || []).sort((a, b) => a.id - b.id).map(m => '<div class="msg ' + (m.is_admin ? 'adm' : '') + '">' + (m.is_admin ? '<b>Administrator:</b> ' : '<b>Ty:</b> ') + esc(m.body) + '</div>').join('') + (r.status === 'new' || r.status === 'in_progress' ? '<div class="report-reply"><input data-r="' + r.id + '" placeholder="Napisz wiadomość…" maxlength="2000"><button class="btn sm" data-s="' + r.id + '">Wyślij</button></div>' : '<p class="mut report-closed">Zgłoszenie zamknięte</p>') + '<button class="btn danger sm" data-del="' + r.id + '">Usuń zgłoszenie</button></article>').join('') : '<p class="mut empty-state">Nie masz jeszcze zgłoszeń.</p>';
  v.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
    const id = +b.dataset.s, body = v.querySelector('[data-r="' + id + '"]').value.trim();
    if (!body) return;
    const { error } = await sb.from('report_messages').insert({ report_id: id, author_id: me.id, body });
    if (error) return toast(errMsg(error), 1);
    sfx('success'); repView();
  });
  v.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const id = +b.dataset.del;
    if (!confirm('Usunąć to zgłoszenie wraz z historią wiadomości? Tej operacji nie można cofnąć.')) return;
    b.disabled = true;
    const { error } = await sb.from('reports').delete().eq('id', id).eq('user_id', me.id);
    if (error) { b.disabled = false; return toast(errMsg(error), 1); }
    sfx('success'); toast('Zgłoszenie usunięte.'); repView();
  });
}

/* ───── Avatary (emoji albo zdjęcie/GIF dla VIP) ───── */
const ADM = new Set(), ADMC = new Set(); let admOff = false;
async function loadAdm(names) {
  if (admOff) return;
  const need = [...new Set((names || []).filter(n => n && !ADMC.has(n)))];
  for (let i = 0; i < need.length; i += 60) {
    const part = need.slice(i, i + 60);
    try { ((await rpc('admin_names', { p_names: part })) || []).forEach(n => ADM.add(n)); part.forEach(n => ADMC.add(n)); }
    catch (x) { if (/function|does not exist|not found/i.test((x && x.message) || '')) admOff = true; return; }
  }
}
// FIX: krótki, niełamiący się znacznik ADM (bez doklejonej spacji i cienia, które rozpychały okno)
const admTag = n => ADM.has(n) ? '<span class="adm-tag">ADM</span>' : '';
(() => { const s = document.createElement('style'); s.textContent = '.adm-tag{display:inline-block;flex:none;padding:0 5px;margin-right:4px;border-radius:4px;background:#c58a27;color:#241600;font-size:9px;line-height:14px;font-weight:900;white-space:nowrap;vertical-align:middle;align-self:center;width:auto;margin-right:0}' +
  '.lobby-row b{display:flex!important;flex-direction:row!important;align-items:center;gap:8px;flex-wrap:wrap}.lobby-row b .av{flex:none}'+
  '.vs .pl{display:flex!important;flex-direction:column;align-items:center;gap:8px}.vs .pl>b{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px}.vs .pl [data-kick]{position:static!important;transform:none!important;float:none!important;margin:10px 0 0!important}'; document.head.appendChild(s); })();

// Kosmetyki ze sklepu: ramka, tło i tytuł gracza (odświeżane co 20 s).
const COS = {}, COSAT = {};

(() => { const s = document.createElement('style'); s.textContent = '.fr_ruby{box-shadow:0 0 0 3px #e0173f,0 0 14px #e0173f!important}.fr_emerald{box-shadow:0 0 0 3px #12c46b,0 0 14px #12c46b!important}.fr_ocean{box-shadow:0 0 0 3px #1e9bff,0 0 0 5px #0a3d7a,0 0 14px #1e9bff!important}.fr_sakura{box-shadow:0 0 0 3px #ff8fc2,0 0 0 5px #fff3,0 0 16px #ff8fc2!important}.fr_plasma{box-shadow:0 0 0 3px #00e5ff,0 0 18px #00e5ff;animation:astraPlasma 2.2s ease-in-out infinite alternate}.fr_void{box-shadow:0 0 0 3px #000,0 0 0 5px #7a3cff,0 0 24px #7a3cff,inset 0 0 14px #000!important}@keyframes astraPlasma{from{box-shadow:0 0 0 3px #00e5ff,0 0 18px #00e5ff}to{box-shadow:0 0 0 3px #c400ff,0 0 26px #c400ff}}.bg_forest{background:linear-gradient(160deg,#0d3b1e,#2f7d3a 60%,#bfe36a)!important}.bg_candy{background:linear-gradient(135deg,#ff9ad5,#ffd6f0 45%,#8fd8ff)!important}.bg_ocean{background:linear-gradient(180deg,#0a6fb5,#053a63 60%,#021a2e)!important}.bg_cyber{background:linear-gradient(135deg,#ff2bd6,#4a0d8a 50%,#00e5ff)!important}.bg_velvet{background:radial-gradient(circle at 30% 20%,#b01238,#4d0518 70%)!important}.bg_goldleaf{background:linear-gradient(135deg,#fff1a8,#e8b84a 40%,#9a6a14 70%,#ffe27a)!important}.bg_nebula{background:radial-gradient(circle at 25% 30%,#ff5fd1aa,transparent 45%),radial-gradient(circle at 75% 70%,#4d7cffaa,transparent 50%),#10062a!important}.fr_amber{box-shadow:0 0 0 3px #ffb347,0 0 12px #ffb347!important}.fr_mint{box-shadow:0 0 0 3px #7dffc8,0 0 12px #7dffc8!important}.fr_frost{box-shadow:0 0 0 3px #d9f4ff,0 0 0 5px #6cc6ff,0 0 14px #6cc6ff!important}.fr_toxic{box-shadow:0 0 0 3px #b6ff00,0 0 0 5px #1d3300,0 0 16px #b6ff00!important}.fr_candy{box-shadow:0 0 0 3px #ff7ac8,0 0 0 5px #7ad7ff,0 0 14px #ff7ac8!important}.fr_sunrise{box-shadow:0 0 0 3px #ffd166,0 0 0 5px #ef476f,0 0 16px #ff9f5a!important}.fr_blood{box-shadow:0 0 0 3px #8b0000,0 0 0 5px #ff1c1c,0 0 20px #ff1c1c!important}.fr_thunder{box-shadow:0 0 0 3px #ffe94d,0 0 22px #ffe94d;animation:astraThunder 1.4s steps(1) infinite}.fr_cosmic{box-shadow:0 0 0 3px #5b3bff,0 0 0 5px #ff5fd1,0 0 0 7px #00e5ff,0 0 24px #7a3cff!important}.fr_midnight{box-shadow:0 0 0 3px #4d4dff,0 0 0 5px #b84dff,0 0 24px #b84dff;animation:astraMid 3s ease-in-out infinite alternate}@keyframes astraThunder{0%{box-shadow:0 0 0 3px #ffe94d,0 0 22px #ffe94d}12%{box-shadow:0 0 0 3px #fff,0 0 34px #fff}25%{box-shadow:0 0 0 3px #ffe94d,0 0 18px #ffe94d}60%{box-shadow:0 0 0 3px #7a7aff,0 0 14px #7a7aff}}@keyframes astraMid{from{box-shadow:0 0 0 3px #1b1b4d,0 0 0 5px #4d4dff,0 0 20px #4d4dff}to{box-shadow:0 0 0 3px #4d4dff,0 0 0 5px #b84dff,0 0 28px #b84dff}}.bg_peach{background:linear-gradient(160deg,#ffd1a8,#ff9a8b)!important}.bg_sky{background:linear-gradient(180deg,#5cc8ff,#d7f1ff)!important}.bg_steel{background:linear-gradient(145deg,#8a97a5,#3b4652 60%,#1e252d)!important}.bg_desert{background:linear-gradient(180deg,#ffcf7a,#e6893a 60%,#8a4a1c)!important}.bg_rose{background:radial-gradient(circle at 30% 30%,#ff8fb1,#b0124d 75%)!important}.bg_emerald{background:linear-gradient(145deg,#1fd18a,#055c3a)!important}.bg_toxic{background:radial-gradient(circle at 50% 60%,#c6ff3a,#2b6b00 60%,#0b1f00)!important}.bg_neon{background:linear-gradient(180deg,#14003a,#7a1fff 50%,#ff2bd6)!important}.bg_storm{background:linear-gradient(180deg,#1b2433,#3f4d66 55%,#9aa7bd)!important}.bg_obsidian{background:radial-gradient(circle at 30% 25%,#3a3a4a,#0a0a10 70%)!important}.bg_lilac{background:linear-gradient(160deg,#e3d4ff,#a98bff)!important}.bg_mocha{background:linear-gradient(160deg,#8b5e3c,#3b2416)!important}.bg_slate{background:linear-gradient(160deg,#6b7a8f,#2b3442)!important}.bg_coral{background:linear-gradient(135deg,#ff8a7a,#e8436b)!important}.bg_aqua{background:linear-gradient(160deg,#6ff5e0,#0b7fbf)!important}.bg_dusk{background:linear-gradient(180deg,#ff9e5e,#8a3a9e 60%,#241046)!important}.bg_grape{background:radial-gradient(circle at 30% 30%,#b46cff,#3b0a73)!important}.bg_inferno{background:radial-gradient(circle at 50% 100%,#ffe14d,#ff4d1a 45%,#2a0500)!important}.bg_prism{background:conic-gradient(from 45deg,#ff4d4d,#ffd24d,#4dff88,#4dc3ff,#b04dff,#ff4d4d)!important}.bg_synth{background:linear-gradient(180deg,#0a0030,#ff2bd6 55%,#ffd24d)!important}.bg_celestial{background:radial-gradient(circle at 50% 30%,#fff7c2,#7fd3ff 40%,#2b3cff 75%,#0a0a40)!important}.bg_eclipse{background:radial-gradient(circle at 50% 50%,#000 38%,#ffb347 40%,#ff5a1f 46%,#12060a 70%)!important}'; document.head.appendChild(s); })();
(() => { const s = document.createElement('style'); s.textContent = '/* kosmetyki ze sklepu */.cos-title{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:99px;background:#ffd76a22;border:1px solid #ffd76a77;color:#ffd76a;font-size:11px;font-style:normal;font-weight:800;white-space:nowrap;vertical-align:middle}.fr_neon{box-shadow:0 0 0 3px #3dff7a,0 0 14px #3dff7a!important}.fr_gold{box-shadow:0 0 0 3px #ffc83d,0 0 12px #ffc83d!important}.fr_royal{box-shadow:0 0 0 3px #9b5cff,0 0 14px #9b5cff!important}.fr_fire{box-shadow:0 0 0 3px #ff6a1a,0 0 18px #ff2a00!important}.fr_rainbow{box-shadow:0 0 0 2px #ff4d4d,0 0 0 4px #ffd24d,0 0 0 6px #4dff88,0 0 0 8px #4dc3ff!important}.fr_diamond{box-shadow:0 0 0 3px #bff3ff,0 0 20px #7fe3ff,inset 0 0 8px #fff!important}.bg_night{background:linear-gradient(160deg,#0b1030,#1c2a6b)!important}.bg_sunset{background:linear-gradient(160deg,#ff9a5a,#c2417a 60%,#4a2a7a)!important}.bg_ice{background:linear-gradient(160deg,#dff6ff,#7cc9ee 60%,#3a86b8)!important}.bg_matrix{background:repeating-linear-gradient(0deg,#031a0a 0 6px,#07351a 6px 8px)!important}.bg_lava{background:radial-gradient(circle at 30% 70%,#fc3,#ff5a1f 40%,#4a0d05)!important}.bg_aurora{background:linear-gradient(200deg,#0b2a3a,#1fd1a5 45%,#7a5cff 80%)!important}.bg_galaxy{background:radial-gradient(circle at 50% 50%,#6a3aa8,#0d0630 70%)!important}'; document.head.appendChild(s); })();
async function loadCos(names) {
  const need = [...new Set((names || []).filter(n => n && !(Date.now() - COSAT[n] < 20000)))];
  if (!need.length) return;
  try { const { data, error } = await sb.rpc('public_cosmetics', { p_names: need.slice(0, 60) }); if (error) throw error;
    need.forEach(n => { COS[n] = (data && data[n]) || {}; COSAT[n] = Date.now(); }); } catch (_) {}
}
const cosCls = n => { const c = COS[n] || {}; return ' ' + [c.frame, c.bg].filter(x => /^(fr|bg)_[a-z]+$/.test(x || '')).join(' '); };
const cosTag = n => { const t = (COS[n] || {}).title; return t ? '<em class="cos-title">' + String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '</em>' : ''; };

// === EKWIPUNEK W PROFILU: ramki, tła i tytuły ze sklepu ===
(() => { const st = document.createElement('style'); st.textContent = `
.inv-top{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:6px 0 14px}
.inv-top .av.big{width:96px;height:96px;font-size:44px}
.inv-sec{margin:16px 0 8px;font-weight:800;display:flex;justify-content:space-between;gap:8px}
.inv-sec small{color:#9aa8b8;font-weight:600}
.inv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px}
.inv-it{--c:#9aa3c7;position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 6px 10px;border-radius:14px;border:1px solid color-mix(in srgb,var(--c) 50%,transparent);background:radial-gradient(120% 80% at 50% 0,color-mix(in srgb,var(--c) 26%,transparent),transparent 70%),#0f1c27;color:#fff;font:inherit;font-weight:700;font-size:12px;cursor:pointer;transition:transform .15s}
.inv-it:hover{transform:translateY(-3px)}
.inv-it.rare{--c:#5db3ff}.inv-it.epic{--c:#c06bff}.inv-it.legendary{--c:#ffb938}
.inv-it.on{outline:2px solid #00e701;box-shadow:0 0 16px #00e70055}
.inv-it.on:after{content:"✓";position:absolute;top:6px;right:8px;color:#00e701;font-size:14px}
.inv-it .av{width:52px;height:52px;font-size:24px;display:grid;place-items:center;border-radius:50%;background:#2a2f55;border:3px solid #3a4070}
.inv-it .em{font-size:30px;height:52px;display:grid;place-items:center}
.inv-it .rr{font-size:10px;color:var(--c);text-transform:uppercase;letter-spacing:.5px}
.inv-empty{padding:18px;text-align:center;border:1px dashed #2f4553;border-radius:12px;color:#9aa8b8}
.inv-it .av,.prof-hero .av{overflow:hidden}.inv-it .av img,.prof-hero .av img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.prof-hero{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:20px;border-radius:22px;margin-bottom:14px;overflow:hidden;border:1px solid #ffffff22;background:radial-gradient(420px 200px at 100% 0,#00e70040,transparent),radial-gradient(360px 200px at 0 100%,#00e70033,transparent),linear-gradient(135deg,#1c2f45,#101c2a)}
.prof-hero .av.big{width:92px;height:92px;font-size:44px;flex:none;display:grid;place-items:center;border-radius:50%}
.prof-hero .pw{flex:1;min-width:140px}.prof-hero .pn{font-size:24px;font-weight:800;word-break:break-word}
.prof-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:100%}
.pt{padding:12px 8px;border-radius:14px;text-align:center;color:#fff;background:linear-gradient(135deg,var(--a),var(--b));box-shadow:0 6px 0 #0006,0 10px 18px #0005}
.pt small{display:block;font-size:11px;font-weight:700;opacity:.9;text-transform:uppercase;letter-spacing:.5px}.pt b{font-size:22px}
.inv-card{border:1px solid #00e70044!important;background:linear-gradient(180deg,#00e7000f,transparent 40%)}
html,body{overflow-x:hidden;max-width:100%}
#view{max-width:100%;min-width:0;box-sizing:border-box}
@media(max-width:760px){#view>*{max-width:100%;min-width:0;box-sizing:border-box}
#view .grid2{display:block!important}#view .grid2>*{margin:0 0 14px!important;width:100%!important}
#view .card{box-sizing:border-box;width:100%}#view .card label,#view .card input,#view .card select,#view .card textarea{display:block;width:100%!important;max-width:100%!important;box-sizing:border-box}
#view .card .row,#view .card .chips,#view .card .btns{flex-wrap:wrap}
#app,#view{max-width:100%;min-width:0;overflow-x:hidden}#view .card *{max-width:100%}#view .card p,#view .card .chips{white-space:normal!important}#view .grid2{grid-template-columns:minmax(0,1fr)!important}#view .card{min-width:0;max-width:100%;overflow-wrap:anywhere}#view .avs{display:grid!important;grid-template-columns:repeat(4,1fr);gap:8px}#view input{max-width:100%;width:100%}.prof-tiles{grid-template-columns:repeat(2,1fr)}.prof-hero{padding:16px}.prof-hero .av.big{width:78px;height:78px}.inv-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
.inv-card{display:block!important;width:100%;box-sizing:border-box}
.inv-card>*{box-sizing:border-box}
.inv-card .inv-top{display:flex!important;flex-direction:row;align-items:center;gap:14px;flex-wrap:wrap}
.inv-card .inv-top>div{flex:1;min-width:150px}
.inv-card .inv-sec{display:flex!important;flex-direction:row;width:100%}
.inv-card .inv-grid{display:grid!important;width:100%}
.inv-card .inv-it{display:flex!important;flex-direction:column!important;width:auto;min-width:0;writing-mode:horizontal-tb!important}
.inv-card .av,.prof-hero .av{border-radius:50%!important;aspect-ratio:1;flex:none}
.inv-card .inv-top .av.big{width:92px!important;height:92px!important}
.inv-card .inv-it .av{width:56px!important;height:56px!important}
.inv-card p,.inv-card h3{width:100%}
.inv-card .av{overflow:hidden!important;display:grid;place-items:center}.inv-card .av img{width:100%!important;height:100%!important;object-fit:cover;border-radius:50%;display:block}
.inv-shop{display:inline-block;margin-top:8px;color:#7ee03a;font-weight:800;text-decoration:none}
`; document.head.appendChild(st); })();
const INV = { items: [], owned: new Set(), cos: {}, ok: false };
const RARN = { common: 'Zwykły', rare: 'Rzadki', epic: 'Epicki', legendary: 'Legendarny' };
async function invLoad() {
  const [it, ui, uc] = await Promise.all([
    sb.from('shop_items').select('*').eq('active', true).order('sort'),
    sb.from('user_items').select('item_id'),
    sb.from('user_cosmetics').select('frame,bg,title').maybeSingle()
  ]);
  if (it.error || ui.error) throw (it.error || ui.error);
  INV.items = it.data || []; INV.owned = new Set((ui.data || []).map(x => x.item_id)); INV.cos = (uc && uc.data) || {}; INV.ok = true;
  COS[prof.username] = { frame: INV.cos.frame, bg: INV.cos.bg, title: (INV.items.find(i => i.id == INV.cos.title) || {}).name ? (INV.items.find(i => i.id == INV.cos.title).emoji + ' ' + INV.items.find(i => i.id == INV.cos.title).name) : null };
  COSAT[prof.username] = Date.now();
}
async function invCard() {
  const host = document.getElementById('invHost'); if (!host) return;
  try { await invLoad(); } catch (x) { if (host.isConnected) host.innerHTML = '<h3>🎒 Ekwipunek</h3><p class="mut">Ekwipunek będzie dostępny po uruchomieniu skryptu sklep.sql w Supabase.</p>'; return; }
  if (!host.isConnected) return;
  const RK = { common: 0, rare: 1, epic: 2, legendary: 3 }, mine = INV.items.filter(i => INV.owned.has(i.id) && i.kind != 'crate').sort((a, b) => RK[a.rarity] - RK[b.rarity] || a.sort - b.sort), total = INV.items.filter(i => i.kind != 'crate').length;
  const tt = INV.items.find(i => i.id == INV.cos.title);
  const sec = (k, label) => {
    const L = mine.filter(i => i.kind == k);
    const none = '<button type="button" class="inv-it' + (INV.cos[k] ? '' : ' on') + '" data-eq="' + k + '" data-item=""><span class="em">⛔</span>Brak</button>';
    return '<div class="inv-sec"><span>' + label + '</span><small>' + L.length + ' / ' + INV.items.filter(i => i.kind == k).length + '</small></div>' +
      (L.length ? '<div class="inv-grid">' + none + L.map(i => '<button type="button" class="inv-it ' + esc(i.rarity) + (INV.cos[k] == i.id ? ' on' : '') + '" data-eq="' + k + '" data-item="' + esc(i.id) + '">' +
        (k == 'title' ? '<span class="em">' + esc(i.emoji) + '</span>' : '<span class="av ' + (k == 'frame' ? esc(i.id) : k == 'bg' ? esc(i.id) : '') + '">' + avH(prof) + '</span>') +
        esc(i.name) + '<span class="rr">' + (RARN[i.rarity] || '') + '</span></button>').join('') + '</div>' : '<div class="inv-empty">Nic tu jeszcze nie ma.</div>');
  };
  host.innerHTML = '<h3>🎒 Ekwipunek</h3><div class="inv-top"><span class="av big' + cosCls(prof.username) + '">' + avH(prof) + '</span><div><b style="font-size:18px">' + esc(prof.username) + '</b><div>' + (tt ? '<em class="cos-title" style="margin:0">' + esc(tt.emoji + ' ' + tt.name) + '</em>' : '<span class="mut">Brak tytułu</span>') + '</div><div class="mut">Kolekcja: ' + mine.length + ' / ' + total + '</div><a class="inv-shop" href="shop.html">🛒 Przejdź do sklepu</a></div></div>' +
    sec('frame', 'Ramki') + sec('bg', 'Tła') + sec('title', 'Tytuły') + '<p class="mut">Wybrany wygląd widzą inni gracze w rankingach i bitwach. Tło awatara widać przy emoji.</p>';
  const pa = document.getElementById('profAv'); if (pa) pa.className = 'av big' + cosCls(prof.username);
  const pt = document.getElementById('profTitle'); if (pt) pt.innerHTML = cosTag(prof.username);
  host.querySelectorAll('[data-eq]').forEach(b => b.onclick = async () => {
    try { INV.cos = await rpc('shop_equip', { p_slot: b.dataset.eq, p_item: b.dataset.item || null }); sfx('click'); delete COSAT[prof.username]; await invCard(); }
    catch (x) { toast(errMsg(x), 1); }
  });
}
const AVU = {};
function avH(o) {
  const u = o && AVU[o.username || o.name];
  return u ? '<img class="av-img" alt="" decoding="async" src="' + esc(u) + '">' : esc(o && o.avatar);
}
async function loadAv(names) {
  const need = [...new Set((names || []).filter(n => n && !(n in AVU)))];
  for (let i = 0; i < need.length; i += 60) {
    const part = need.slice(i, i + 60); part.forEach(n => AVU[n] = '');
    try { Object.assign(AVU, (await rpc('avatar_urls', { p_names: part })) || {}); } catch (_) { part.forEach(n => delete AVU[n]); }
  }
  await loadAdm(names);
  await loadCos(names);
}
const resetAv = () => { Object.keys(AVU).forEach(k => delete AVU[k]); if (prof) AVU[prof.username] = prof.vip && prof.avatar_url ? prof.avatar_url : ''; };

async function squareBlob(file, size) {
  const bmp = await createImageBitmap(file), s = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  const b = await new Promise(r => c.toBlob(r, 'image/webp', .88));
  if (!b) throw new Error('bad_image');
  return b;
}
async function uploadAvatar(file) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('bad_image');
  let blob = file, ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  if (file.type === 'image/gif') { if (file.size > 2 * 1024 * 1024) throw new Error('image_too_big'); }
  else { blob = await squareBlob(file, 256); ext = blob.type === 'image/webp' ? 'webp' : 'png'; }
  if (blob.size > 2 * 1024 * 1024) throw new Error('image_too_big');
  const name = Date.now() + '.' + ext, path = me.id + '/' + name, bucket = sb.storage.from('avatars');
  const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw (/row-level|policy|unauthorized/i.test(error.message || '') ? new Error('vip_required') : error);
  await rpc('set_avatar_url', { p_url: bucket.getPublicUrl(path).data.publicUrl });
  try { const { data } = await bucket.list(me.id); const old = (data || []).filter(f => f.name !== name).map(f => me.id + '/' + f.name); if (old.length) await bucket.remove(old); } catch (_) {}
}
function avatarCard(p) {
  if (!p.vip) return '<div class="card vip-lock"><h3>🔒 Własny avatar</h3><div class="av-prev"><span class="av big">' + avH(p) + '</span></div><p class="mut">Zdjęcie lub animowany GIF jako avatar to funkcja rangi <b style="color:#d6a743">✦ VIP</b>. Do tego czasu możesz używać emoji.</p></div>';
  return '<div class="card"><h3>✦ Avatar VIP</h3><div class="av-prev"><span class="av big" id="avPrev">' + avH(p) + '</span></div>' +
    '<p class="mut">Wgraj zdjęcie lub GIF (PNG, JPG, WebP, GIF · max 2 MB). Zdjęcia są przycinane do kwadratu 256×256, GIF-y zachowują animację. Widzą go wszyscy gracze w pokojach, czacie i rankingach.</p>' +
    '<input type="file" id="avf" accept="image/png,image/jpeg,image/webp,image/gif" hidden><button class="btn" id="avu" type="button">📷 Wybierz plik</button> ' + (p.avatar_url ? '<button class="btn ghost" id="avd" type="button">Usuń zdjęcie</button>' : '') + '</div>';
}
function avatarHandlers() {
  const f = $('#avf'), u = $('#avu'), d = $('#avd');
  if (u && f) {
    u.onclick = () => f.click();
    f.onchange = async () => {
      const file = f.files && f.files[0]; if (!file) return;
      u.disabled = true; u.textContent = 'Wysyłanie…';
      try { await uploadAvatar(file); toast('Avatar zapisany.'); await loadProf(); resetAv(); profView(); }
      catch (x) { toast(errMsg(x), 1); u.disabled = false; u.textContent = '📷 Wybierz plik'; }
      f.value = '';
    };
  }
  if (d) d.onclick = async () => {
    d.disabled = true;
    try { await rpc('set_avatar_url', { p_url: null }); try { const b = sb.storage.from('avatars'), { data } = await b.list(me.id); if (data && data.length) await b.remove(data.map(x => me.id + '/' + x.name)); } catch (_) {} toast('Zdjęcie usunięto.'); await loadProf(); resetAv(); profView(); }
    catch (x) { toast(errMsg(x), 1); d.disabled = false; }
  };
}

/* ───── Znajomi: zaproszenia, blokowanie, obecność online, zaproszenia do pokoju ───── */
let fr = null, frAt = 0, pres = null, online = {}, frCh = null, frPoll = null, frMode = 'list', sugT = null;
const invSeen = new Set();
const invisible = () => { try { return localStorage.getItem('astra_invis') === '1'; } catch (_) { return false; } };
const stOf = id => { const a = online[id]; return a && a.length ? (a[a.length - 1].st || 'online') : ''; };
const stTxt = s => s === 'game' ? 'w grze' : s ? 'online' : 'offline';
const dotH = s => '<i class="dot ' + (s === 'game' ? 'game' : s ? 'on' : '') + '" title="' + stTxt(s) + '"></i>';
const frNames = () => fr ? [...fr.friends, ...fr.incoming, ...fr.outgoing, ...fr.blocked].map(x => x.username) : [];

async function friendsLoad(force) {
  if (!force && fr && Date.now() - frAt < 15000) return fr;
  fr = await rpc('friends_overview'); frAt = Date.now(); updateBadge(); checkInvites();
  return fr;
}
function updateBadge() {
  const n = fr ? fr.incoming.length + fr.invites.length : 0, b = document.querySelector('#tb [data-t="friends"]');
  if (window.AstraNav) AstraNav.badge('friends', n);
  if (b) b.innerHTML = '👥 Znajomi' + (n ? ' <span class="nbadge">' + n + '</span>' : '');
}
async function friendsRefresh() {
  try {
    const before = fr ? JSON.stringify(fr) : '';
    await friendsLoad(true);
    const s = document.activeElement;
    if (tab === 'friends' && $('#frRoot') && !(s && s.id === 'fs') && JSON.stringify(fr) !== before) { await loadAv(frNames()); renderFriends(); }
  } catch (_) {}
}
function checkInvites() {
  if (!fr) return;
  fr.invites.forEach(inv => { if (!invSeen.has(inv.id)) { invSeen.add(inv.id); showInvite(inv); } });
}
function showInvite(inv) {
  let B = document.getElementById('invBanner');
  if (!B) { B = document.createElement('div'); B.id = 'invBanner'; document.body.appendChild(B); }
  const d = document.createElement('div'); d.className = 'inv-card';
  d.innerHTML = '<div><b>' + esc(inv.from) + '</b> zaprasza Cię do bitwy<small>Kod pokoju: ' + esc(inv.code) + '</small></div><div class="inv-act"><button class="btn sm" data-j type="button">Dołącz</button><button class="btn ghost sm" data-x type="button" aria-label="Odrzuć">✕</button></div>';
  const done = () => { d.remove(); rpc('friend_invite_dismiss', { p_id: inv.id }).catch(() => {}); if (fr) { fr.invites = fr.invites.filter(i => i.id != inv.id); updateBadge(); } };
  d.querySelector('[data-j]').onclick = async () => { try { const r = await rpc('join_game', { p_code: inv.code }); done(); await loadProf(); openGame(r.game_id); } catch (x) { toast(errMsg(x), 1); done(); } };
  d.querySelector('[data-x]').onclick = done;
  B.appendChild(d); sfx('open'); setTimeout(() => d.remove(), 60000);
}

function startPresence() {
  if (pres || !me) return;
  pres = sb.channel('astra-online', { config: { presence: { key: me.id } } })
    .on('presence', { event: 'sync' }, () => { online = pres ? pres.presenceState() : {}; if (tab === 'friends' && $('#flist')) renderFriendList(); })
    .subscribe(s => { if (s === 'SUBSCRIBED') setPresence(); });
}
function setPresence() { if (pres) { try { pres.track({ st: ch ? 'game' : 'online', t: Date.now() }); } catch (_) {} } }
function stopPresence() { if (pres) { try { sb.removeChannel(pres); } catch (_) {} pres = null; online = {}; } }

async function friendsInit() {
  if (frCh || !me) return;
  try { await friendsLoad(true); } catch (_) {}
  frCh = sb.channel('fr-' + me.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => friendsRefresh())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_invites', filter: 'to_user=eq.' + me.id }, () => friendsRefresh())
    .subscribe();
  frPoll = setInterval(friendsRefresh, 30000);
  if (!invisible()) startPresence();
}
function friendsStop() {
  if (frCh) { try { sb.removeChannel(frCh); } catch (_) {} frCh = null; }
  clearInterval(frPoll); stopPresence(); fr = null; invSeen.clear();
  const B = document.getElementById('invBanner'); if (B) B.remove();
}

const frSort = (a, b) => (stOf(b.id) ? 1 : 0) - (stOf(a.id) ? 1 : 0) || a.username.localeCompare(b.username);
const frRow = (f, i) => {
  const st = stOf(f.id), wr = f.games ? Math.round(f.wins / f.games * 100) : 0;
  return '<div class="row fr-row"><span class="fr-who"><span class="av">' + avH(f) + '</span><span><b>' + (i != null ? (i + 1) + '. ' : '') + dotH(st) + esc(f.username) + (f.vip ? ' <em class="vipt">✦ VIP</em>' : '') + '</b><small>' + stTxt(st) + ' · ' + f.wins + ' wygranych · ' + wr + '% win rate · ' + f.balance + ' PLN*</small></span></span>' +
    '<span class="fr-act"><button class="btn sm" data-battle="' + f.id + '" title="Utwórz pokój i zaproś">⚔ Zaproś</button><button class="btn ghost sm" data-rm="' + f.id + '" title="Usuń ze znajomych">🗑</button><button class="btn ghost sm" data-bl="' + f.id + '" title="Zablokuj">🚫</button></span></div>';
};
function renderFriendList() {
  const el = $('#flist'); if (!el || !fr) return;
  let list = [...fr.friends];
  if (frMode === 'rank') list.sort((a, b) => b.balance - a.balance); else list.sort(frSort);
  const on = fr.friends.filter(f => stOf(f.id)).length;
  const cnt = $('#fcount'); if (cnt) cnt.textContent = fr.friends.length + ' znajomych · ' + on + ' online';
  el.innerHTML = list.length ? list.map((f, i) => frRow(f, frMode === 'rank' ? i : null)).join('') : '<p class="mut empty-state">Nie masz jeszcze znajomych. Wpisz nick gracza powyżej i wyślij zaproszenie.</p>';
}
function reqRow(r, kind) {
  return '<div class="row fr-row"><span class="fr-who"><span class="av">' + avH(r) + '</span><b>' + esc(r.username) + (r.vip ? ' <em class="vipt">✦ VIP</em>' : '') + '</b></span><span class="fr-act">' +
    (kind == 'in' ? '<button class="btn sm" data-acc="' + r.id + '">✓ Przyjmij</button><button class="btn ghost sm" data-dec="' + r.id + '">Odrzuć</button><button class="btn ghost sm" data-bl="' + r.user_id + '" title="Zablokuj">🚫</button>' : '<button class="btn ghost sm" data-cancel="' + r.user_id + '">Anuluj</button>') + '</span></div>';
}
function renderFriends() {
  const v = $('#view'); if (!v || !fr) return;
  const fqOld = $('#fq') ? $('#fq').value : null;
  v.innerHTML = '<div id="frRoot"><div class="grid2"><div class="card"><span class="eyebrow">NOWY ZNAJOMY</span><h3>Dodaj znajomego</h3>' +
    '<div class="chat-row"><input id="fs" maxlength="16" placeholder="Wpisz nick gracza…" autocomplete="off" autocapitalize="off"><button class="btn sm" id="fadd" type="button">Zaproś</button></div><div id="fsug" class="fr-sug"></div>' +
    '<h4 class="fr-h">Wysłane zaproszenia (' + fr.outgoing.length + ')</h4>' + (fr.outgoing.length ? fr.outgoing.map(r => reqRow(r, 'out')).join('') : '<p class="mut">Brak oczekujących.</p>') + '</div>' +
    '<div class="card"><span class="eyebrow">SKRZYNKA</span><h3>Zaproszenia do znajomych ' + (fr.incoming.length ? '<span class="nbadge">' + fr.incoming.length + '</span>' : '') + '</h3>' +
    (fr.incoming.length ? fr.incoming.map(r => reqRow(r, 'in')).join('') : '<p class="mut empty-state">Brak nowych zaproszeń.</p>') +
    '<label class="sw-row"><span class="sw-txt"><b>Tryb niewidoczny</b><small>Znajomi nie zobaczą, że jesteś online</small></span><input type="checkbox" id="finv" class="sw"' + (invisible() ? ' checked' : '') + '></label></div></div>' +
    '<div class="card"><div class="section-head"><div><span class="eyebrow">TWOI ZNAJOMI</span><h3>Lista znajomych</h3><small class="mut" id="fcount"></small></div><div class="tabs mini"><button data-fm="list" class="' + (frMode == 'list' ? 'on' : '') + '">Lista</button><button data-fm="rank" class="' + (frMode == 'rank' ? 'on' : '') + '">Ranking</button></div></div>' +
    '<label class="fq">Stawka szybkiego zaproszenia (PLN*)<input id="fq" type="number" min="0" max="100000" value="0"></label><div id="flist"></div></div>' +
    (fr.blocked.length ? '<details class="card"><summary>Zablokowani (' + fr.blocked.length + ')</summary>' + fr.blocked.map(b => '<div class="row"><span><span class="av xs">' + avH(b) + '</span> ' + esc(b.username) + '</span><button class="btn ghost sm" data-unbl="' + b.id + '">Odblokuj</button></div>').join('') + '</details>' : '') + '</div>';
  if (fqOld !== null) $('#fq').value = fqOld;
  renderFriendList();
  const root = $('#frRoot');
  const run = async (fn, ok, bad) => { try { const r = await fn(); if (ok) toast(typeof ok == 'function' ? ok(r) : ok); } catch (x) { toast(errMsg(x), 1); } await friendsLoad(true).catch(() => {}); await loadAv(frNames()); if ($('#frRoot')) renderFriends(); };
  const add = name => run(() => rpc('friend_request', { p_username: name }), r => r && r.status == 'accepted' ? 'Jesteście znajomymi!' : 'Zaproszenie wysłane.');
  $('#fadd').onclick = () => { const n = $('#fs').value.trim(); if (n) add(n); };
  $('#fs').onkeydown = e => { if (e.key == 'Enter') { e.preventDefault(); $('#fadd').click(); } };
  $('#fs').oninput = () => {
    clearTimeout(sugT); const q = $('#fs').value.trim(), box = $('#fsug');
    if (q.length < 2) { box.innerHTML = ''; return; }
    sugT = setTimeout(async () => {
      try {
        const r = (await rpc('search_users', { p_q: q })) || [];
        await loadAv(r.map(x => x.username)); if (!$('#fsug')) return;
        const have = new Set([...fr.friends, ...fr.outgoing].map(x => x.username));
        $('#fsug').innerHTML = r.map(x => '<div class="row"><span class="fr-who"><span class="av xs">' + avH(x) + '</span>' + esc(x.username) + (x.vip ? ' <em class="vipt">✦</em>' : '') + '</span>' + (have.has(x.username) ? '<small class="mut">już dodany</small>' : '<button class="btn sm" data-add="' + esc(x.username) + '">＋ Zaproś</button>') + '</div>').join('') || '<p class="mut">Brak graczy o takim nicku.</p>';
      } catch (_) {}
    }, 300);
  };
  $('#finv').onchange = e => { try { localStorage.setItem('astra_invis', e.target.checked ? '1' : '0'); } catch (_) {} if (e.target.checked) stopPresence(); else startPresence(); toast(e.target.checked ? 'Jesteś niewidoczny.' : 'Znajomi widzą, że jesteś online.'); };
  root.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.fm) { frMode = d.fm; root.querySelectorAll('[data-fm]').forEach(x => x.classList.toggle('on', x == b)); return renderFriendList(); }
    if (d.add) return add(d.add);
    if (d.acc) return run(() => rpc('friend_respond', { p_id: d.acc, p_accept: true }), 'Dodano znajomego.');
    if (d.dec) return run(() => rpc('friend_respond', { p_id: d.dec, p_accept: false }));
    if (d.cancel) return run(() => rpc('friend_remove', { p_user: d.cancel }), 'Zaproszenie anulowane.');
    if (d.rm) { const f = fr.friends.find(x => x.id == d.rm); if (!confirm('Usunąć ' + (f ? f.username : 'gracza') + ' ze znajomych?')) return; return run(() => rpc('friend_remove', { p_user: d.rm }), 'Usunięto.'); }
    if (d.bl) { const f = [...fr.friends, ...fr.incoming.map(x => ({ id: x.user_id, username: x.username }))].find(x => x.id == d.bl); if (!confirm('Zablokować ' + (f ? f.username : 'gracza') + '? Zniknie z listy, nie zaprosi Cię i nie napisze na czacie (u Ciebie).')) return; return run(() => rpc('friend_block', { p_user: d.bl }), 'Zablokowano.'); }
    if (d.unbl) return run(() => rpc('friend_unblock', { p_user: d.unbl }), 'Odblokowano.');
    if (d.battle) { const f = fr.friends.find(x => x.id == d.battle); if (f) { b.disabled = true; await battleWith(f); b.disabled = false; } }
  };
}
async function friendsView() {
  const v = $('#view');
  v.innerHTML = '<div class="card"><p class="mut">Ładowanie…</p></div>';
  try { await friendsLoad(true); } catch (x) { v.innerHTML = '<div class="card"><p class="lose">' + esc(errMsg(x)) + '</p><p class="mut">Upewnij się, że uruchomiłeś migrację <code>011_friends_avatars.sql</code>.</p></div>'; return; }
  await loadAv(frNames()); if (tab === 'friends') renderFriends();
}
// Szybkie zaproszenie: tworzy prywatny pokój 1v1 (głosowanie nad trybem), wysyła zaproszenie i otwiera pokój.
async function battleWith(f) {
  if (!(await hasFunds(+($('#fq') && $('#fq').value) || 0))) return;
  let r;
  try { r = await rpc('create_game', { p_method: 'vote', p_max: 2, p_public: false, p_stake: Math.max(0, Math.floor(+($('#fq') && $('#fq').value) || 0)) }); }
  catch (x) { return toast(errMsg(x), 1); }
  try { await rpc('friend_invite', { p_user: f.id, p_code: r.room_code }); toast('Zaproszenie wysłane do ' + f.username + '.'); } catch (x) { toast(errMsg(x), 1); }
  await loadProf(); openGame(r.game_id);
}
// Pole „Zaproś znajomych” w poczekalni pokoju.
// Szkielet #invBox jest rysowany razem z pokojem (showGame), a ta funkcja tylko go wypełnia — nic nie znika po cichu, błędy są widoczne.
async function inviteBox(g, force) {
  const box = () => $('#invBox');
  if (g.status !== 'waiting' || !box() || box().dataset.st === 'busy') return;
  box().dataset.st = 'busy';
  const same = () => box() && curGame != null && String(curGame) === String(g.id);
  const head = '<h3>👥 Zaproś znajomych</h3>';
  try {
    try { await friendsLoad(!!force); }
    catch (x) {
      if (same()) {
        box().dataset.st = 'err';
        box().innerHTML = head + '<p class="lose">' + esc(errMsg(x)) + '</p><p class="mut">Upewnij się, że uruchomiłeś migrację <code>011_friends_avatars.sql</code>.</p><button class="btn ghost sm" id="invRetry" type="button">Spróbuj ponownie</button>';
        box().querySelector('#invRetry').onclick = () => { box().dataset.st = ''; box().innerHTML = head + '<p class="mut">Ładowanie znajomych…</p>'; inviteBox(g, true); };
      }
      return;
    }
    if (!same() || !fr) return;
    const inRoom = new Set(g.players.map(p => p.id));
    const list = fr.friends.filter(f => !inRoom.has(f.id)).sort(frSort).slice(0, 12);
    await loadAv(list.map(f => f.username));
    if (!same()) return;
    box().innerHTML = head + (list.length
      ? list.map(f => '<div class="row fr-row"><span class="fr-who"><span class="av xs">' + avH(f) + '</span>' + dotH(stOf(f.id)) + esc(f.username) + '</span><button class="btn sm" data-fi="' + f.id + '" type="button">Zaproś</button></div>').join('')
      : '<p class="mut">Brak znajomych do zaproszenia. Dodaj ich w zakładce „Znajomi”.</p>');
    box().dataset.st = 'done';
    box().querySelectorAll('[data-fi]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await rpc('friend_invite', { p_user: b.dataset.fi, p_code: g.code }); b.textContent = 'Wysłano ✓'; }
      catch (x) { toast(errMsg(x), 1); b.disabled = false; }
    });
  } finally { if (box() && box().dataset.st === 'busy') box().dataset.st = ''; }
}

window.addEventListener('beforeunload', e => { if (lastG && ch && lastG.status == 'active' && lastG.stake > 0) { e.preventDefault(); e.returnValue = ''; } });
let busy = false;
async function render() {
  if (busy) return; busy = true;
  try { if (!me) authView(); else if (!me.email_confirmed_at) verifyView(); else await main(); } finally { busy = false; }
}
async function boot() {
  if (!need()) return;
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') { me = s && s.user; return recovery(); }
    const u = s && s.user, k = (u ? u.id : '') + (u && u.email_confirmed_at ? 1 : 0);
    if (k === lastK) return; lastK = k; me = u || null; render();
  });
  const { data } = await sb.auth.getSession();
  const u = data.session && data.session.user;
  if (!lastK) { lastK = (u ? u.id : '') + (u && u.email_confirmed_at ? 1 : 0); me = u || null; render(); }
}
boot();
})();
