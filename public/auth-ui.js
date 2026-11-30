// Wspólny ekran logowania dla wszystkich podstron (strona główna, Bitwy, panel admina)
// oraz natychmiastowe wylogowanie po zablokowaniu konta. Wymaga common.js (sb, esc, rpc, errMsg).
(() => {
const PAGE = ((document.querySelector('script[data-page]') || {}).dataset || {}).page || 'index';
const REDIRECT = location.origin + ({ index: '/', duel: '/duel.html', admin: '/admin.html' }[PAGE] || '/');
const NOTICE_KEY = 'astra_notice';
const BAN_MSG = 'Twoje konto zostało zablokowane. Skontaktuj się z administracją.';
// FILTR NIEDOZWOLONYCH NICKÓW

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

const getNotice = () => { try { return sessionStorage.getItem(NOTICE_KEY) || ''; } catch (_) { return ''; } };
const setNotice = m => { try { m ? sessionStorage.setItem(NOTICE_KEY, m) : sessionStorage.removeItem(NOTICE_KEY); } catch (_) {} };
const h = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = (m, bad) => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(say.t); say.t = setTimeout(() => t.className = '', 3800); } };

const CSS = `
#astraGate{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:22px;overflow:auto;background:radial-gradient(ellipse at 15% 15%,#123b20 0,transparent 45%),radial-gradient(ellipse at 90% 85%,#1a1450 0,transparent 40%),#070b09;font-family:Figtree,Manrope,system-ui,sans-serif;color:#f3f8f3}
#astraGate[hidden]{display:none}
#astraGate .ax-card{width:min(100%,460px);padding:30px;border:1px solid #31513a;border-radius:24px;background:linear-gradient(145deg,#132219f2,#0c120ef5);box-shadow:0 28px 100px #0009;backdrop-filter:blur(20px);animation:axIn .4s cubic-bezier(.2,.8,.2,1) both}
@keyframes axIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
#astraGate .ax-brand{font:800 22px Figtree,sans-serif;letter-spacing:.1em;margin-bottom:8px}#astraGate .ax-brand b{color:#00e701}
#astraGate .ax-sub{color:#9aa99d;margin:0 0 20px;line-height:1.45}
#astraGate .ax-tabs{display:flex;gap:8px;margin-bottom:18px}
#astraGate .ax-tabs button{flex:1;padding:10px 6px;border:1px solid #2b4030;border-radius:10px;background:#111b14;color:#c6d3c8;font:800 13px Figtree,sans-serif;cursor:pointer}
#astraGate .ax-tabs button.on{border-color:#00e701;color:#00e701;background:#102315}
#astraGate label{display:block;color:#b8c8bc;font-size:13px;font-weight:700;margin:12px 0}
#astraGate input{width:100%;box-sizing:border-box;margin-top:6px;padding:13px 14px;border:1px solid #2d4433;border-radius:11px;background:#080e0a;color:#f3f8f3;font:600 15px Figtree,sans-serif;outline:none}
#astraGate input:focus{border-color:#00e701;box-shadow:0 0 0 3px #00e70120}
#astraGate .ax-btn{width:100%;margin-top:12px;padding:13px;border:0;border-radius:11px;background:#00e701;color:#04210a;font:900 15px Figtree,sans-serif;cursor:pointer}
#astraGate .ax-btn:disabled{opacity:.6;cursor:wait}
#astraGate .ax-btn.ghost{background:transparent;border:1px solid #31513a;color:#c6d3c8}
#astraGate .ax-msg{min-height:20px;font-size:13px;margin:8px 0;color:#ff8795;line-height:1.4}
#astraGate .ax-msg.ok{color:#7dffb0}
#astraGate .ax-ban{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid #ff5d7a66;border-radius:12px;background:#3a111b;color:#ffb3bf;font-size:13px;font-weight:700;margin-bottom:14px}
#astraGate .ax-note{font-size:12px;color:#91a294;margin-top:16px}
@media (max-width:480px){#astraGate .ax-card{padding:22px}}`;

let gate = null, current = 'login', vT = null;
function ensure() {
  if (!document.getElementById('astraGateCss')) { const s = document.createElement('style'); s.id = 'astraGateCss'; s.textContent = CSS; document.head.appendChild(s); }
  if (!gate) { gate = document.createElement('div'); gate.id = 'astraGate'; gate.hidden = true; document.body.appendChild(gate); }
  return gate;
}
function open(inner) {
  clearInterval(vT);
  ensure().innerHTML = '<section class="ax-card"><div class="ax-brand"><img class="brand-logo" src="logo.png" alt="">ASTRA <b>CASINO</b></div>' + inner + '</section>';
  gate.hidden = false; document.documentElement.style.overflow = 'hidden';
  return gate;
}
function hide() {
  clearInterval(vT);
  if (!gate || gate.hidden) { setNotice(''); return; }
  gate.hidden = true; gate.innerHTML = ''; document.documentElement.style.overflow = ''; setNotice('');
}

function show(mode = 'login', message = '') {
  current = mode;
  const notice = message || getNotice(), titles = { login: 'Zaloguj się', register: 'Utwórz konto', forgot: 'Wyślij link' };
  const banned = notice === BAN_MSG;
  const g = open('<p class="ax-sub">Zaloguj się, aby korzystać z gier, wspólnego salda, znajomych i rankingów online.</p>' +
    (banned ? '<div class="ax-ban"><span>⛔</span><span>' + h(notice) + '</span></div>' : '') +
    '<div class="ax-tabs"><button data-m="login">Logowanie</button><button data-m="register">Rejestracja</button><button data-m="forgot">Reset hasła</button></div>' +
    '<form id="axForm" novalidate>' + (mode === 'register' ? '<label>Nick<input name="u" maxlength="16" autocomplete="username" placeholder="np. AstraPlayer"></label>' : '') +
    '<label>E-mail<input name="e" type="email" autocomplete="email" placeholder="adres@email.com"></label>' +
    (mode !== 'forgot' ? '<label>Hasło<input name="p" type="password" autocomplete="' + (mode === 'login' ? 'current' : 'new') + '-password" placeholder="Minimum 8 znaków"></label>' : '') +
    (mode === 'register' ? '<label>Powtórz hasło<input name="p2" type="password" autocomplete="new-password"></label>' : '') +
    '<div class="ax-msg" id="axMsg" role="alert">' + (banned ? '' : h(notice)) + '</div><button class="ax-btn" type="submit">' + titles[mode] + '</button></form>' +
    '<p class="ax-note">ASTRA Online · jedno konto, jeden wspólny portfel. Wirtualne PLN nie mają wartości pieniężnej.</p>');
  g.querySelectorAll('[data-m]').forEach(b => { b.classList.toggle('on', b.dataset.m === mode); b.onclick = () => show(b.dataset.m); });
  g.querySelector('#axForm').onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.target), e = String(f.get('e') || '').trim(), p = String(f.get('p') || ''), btn = ev.target.querySelector('button[type="submit"]'), msg = g.querySelector('#axMsg');
    btn.disabled = true; msg.className = 'ax-msg'; msg.textContent = '';
    try {
      if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error('Podaj poprawny adres e-mail.');
      if (mode === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email: e, password: p }); if (error) throw error;
        // sukces: stronę przerysuje onAuthStateChange; blokadę sprawdzi strona po wczytaniu profilu
      } else if (mode === 'register') {
        const u = String(f.get('u') || '').trim();
       if (!/^[A-Za-z0-9_]{3,16}$/.test(u))
  throw new Error('Nick musi mieć 3–16 znaków: litery, cyfry lub _.');

if (isBadNick(u))
  throw new Error('Ten nick zawiera niedozwolone słowa. Wybierz inną nazwę.');
        if (p.length < 8) throw new Error('Hasło musi mieć co najmniej 8 znaków.');
        if (p !== f.get('p2')) throw new Error('Hasła nie są takie same.');
        if (!(await rpc('username_available', { p_name: u }))) throw new Error('Ten nick jest już zajęty.');
        const { error } = await sb.auth.signUp({ email: e, password: p, options: { data: { username: u }, emailRedirectTo: REDIRECT } }); if (error) throw error;
        setNotice(''); show('login', 'Konto utworzone. Sprawdź pocztę i potwierdź adres e-mail.'); return;
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: REDIRECT }); if (error) throw error;
        setNotice(''); show('login', 'Jeśli konto istnieje, wysłaliśmy link do resetu hasła.'); return;
      }
    } catch (x) { msg.textContent = errMsg(x); }
    btn.disabled = false;
  };
  const first = g.querySelector('input'); if (first && !('ontouchstart' in window)) first.focus();
}

function verify(email) {
  clearInterval(vT);
  vT = setInterval(async () => { try { const { data } = await sb.auth.getUser(); if (data && data.user && data.user.email_confirmed_at) { clearInterval(vT); location.reload(); } } catch (_) {} }, 5000);
  const g = open('<h2 style="margin:0 0 8px">Potwierdź adres e-mail</h2><p class="ax-sub">Wysłaliśmy link weryfikacyjny na <b>' + h(email || '') + '</b>. Potwierdź adres, aby odblokować gry.</p><div class="ax-msg" id="axMsg"></div><button class="ax-btn" id="axResend" type="button">Wyślij link ponownie</button><button class="ax-btn ghost" id="axOut" type="button">Wyloguj</button>');
  g.querySelector('#axResend').onclick = async () => { const { error } = await sb.auth.resend({ type: 'signup', email }); const m = g.querySelector('#axMsg'); m.className = 'ax-msg' + (error ? '' : ' ok'); m.textContent = error ? errMsg(error) : 'Wysłaliśmy nowy link.'; };
  g.querySelector('#axOut').onclick = () => sb.auth.signOut();
}

function recovery(done) {
  const g = open('<h2 style="margin:0 0 8px">Ustaw nowe hasło</h2><form id="axRec"><label>Nowe hasło<input name="p" type="password" minlength="8" autocomplete="new-password"></label><div class="ax-msg" id="axMsg"></div><button class="ax-btn" type="submit">Zapisz hasło</button></form>');
  g.querySelector('#axRec').onsubmit = async ev => {
    ev.preventDefault(); const p = String(new FormData(ev.target).get('p') || ''), m = g.querySelector('#axMsg');
    if (p.length < 8) { m.textContent = 'Hasło musi mieć co najmniej 8 znaków.'; return; }
    const { error } = await sb.auth.updateUser({ password: p });
    if (error) { m.textContent = errMsg(error); return; }
    m.className = 'ax-msg ok'; m.textContent = 'Hasło zostało zmienione.'; setTimeout(() => { if (done) done(); }, 700);
  };
}

/* ───── Natychmiastowe wylogowanie po blokadzie ───── */
let banning = false, wCh = null, wT = null, wUid = null;
async function ban() {
  if (banning) return; banning = true;
  setNotice(BAN_MSG);
  try { await sb.auth.signOut(); } catch (_) {}
  show('login'); // nie czekamy na zdarzenie wylogowania, ekran logowania pojawia się od razu
  banning = false;
}
async function check() {
  if (!wUid) return;
  try { const { data } = await sb.from('profiles').select('banned').eq('id', wUid).maybeSingle(); if (data && data.banned) ban(); } catch (_) {}
}
function watch(uid) {
  if (!sb || !uid || wUid === uid) return;
  unwatch(); wUid = uid;
  try { wCh = sb.channel('ban-' + uid).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: 'id=eq.' + uid }, p => { if (p.new && p.new.banned) ban(); }).subscribe(); } catch (_) {}
  wT = setInterval(check, 15000);
}
function unwatch() { if (wCh) { try { sb.removeChannel(wCh); } catch (_) {} wCh = null; } clearInterval(wT); wUid = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
window.addEventListener('focus', check);

window.AstraAuth = { show, verify, recovery, hide, ban, watch, unwatch, check, BAN_MSG };
})();
