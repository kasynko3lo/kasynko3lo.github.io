// Wspólne funkcje. Klucz publiczny (anon) jest bezpieczny w przeglądarce; sekrety serwera tu NIE trafiają.
const C = window.APP_CONFIG || {};
const sb = (C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase) ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = (m, bad) => { const t = $('#toast'); if (!t) return; t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 3800); };
const ERR = {not_host:'Tylko dowódca pokoju może to zrobić.',kick_in_game:'Nie można wyrzucać graczy w trakcie gry.',cannot_kick_self:'Nie możesz wyrzucić samego siebie.',kicked_from_room:'Dowódca wyrzucił Cię z tego pokoju.',insufficient_funds:'Masz za mało żetonów.',not_allowed:'Zweryfikuj adres e-mail albo konto jest zablokowane.',room_not_found:'Nie znaleziono otwartego pokoju o tym kodzie.',own_room:'Nie możesz dołączyć do własnego pokoju.',too_many_rooms:'Masz zbyt wiele otwartych pokoi.',bad_stake:'Nieprawidłowa stawka (0–100000).',already_rolled:'Już rzuciłeś kośćmi.',forbidden:'Brak uprawnień.',not_active:'Ta gra nie jest już aktywna.',cannot_cancel:'Nie można anulować tej gry.',cannot_ban_self:'Nie możesz zablokować siebie.',cannot_ban_admin:'Nie można zablokować administratora.',reason_required:'Podaj powód (min. 3 znaki).',bad_amount:'Nieprawidłowa kwota.',protected_columns:'Tej zmiany nie wolno wykonać.',room_full:'Pokój jest pełny (max 4 graczy).',need_players:'Potrzeba co najmniej 2 graczy.',not_your_turn:'To nie Twoja kolej.',bad_mode:'Ten tryb jest niedostępny.',not_player:'Nie jesteś w tym pokoju.',cannot_start:'Nie możesz rozpocząć tej gry.',bad_score:'Nieprawidłowy wynik.',not_idle:'Gracze mają jeszcze czas (czekaj 2 minuty bez ruchu).',vip_required:'Ta funkcja jest dostępna tylko dla VIP.',bad_image:'Wybierz obraz PNG, JPG, WebP lub GIF.',image_too_big:'Plik jest za duży (max 2 MB).',bad_avatar:'Nieprawidłowy adres avatara.',user_not_found:'Nie znaleziono takiego gracza.',cannot_friend_self:'Nie możesz dodać samego siebie.',already_friends:'Jesteście już znajomymi.',request_exists:'Zaproszenie już wysłane.',too_many_requests:'Masz zbyt wiele oczekujących zaproszeń (max 30).',friend_limit:'Osiągnięto limit (100 znajomych / blokad).',request_not_found:'To zaproszenie już nie istnieje.',not_friends:'Możesz zapraszać tylko znajomych.',already_in_room:'Ten gracz jest już w pokoju.',invite_cooldown:'Poczekaj minutę przed kolejnym zaproszeniem tej osoby.',vip_bonus_claimed:'Dzienny bonus VIP został już odebrany. Przyjdź jutro.',no_user:'Nie znaleziono takiego użytkownika.',bad_name:'Nick: 3–16 znaków (litery, cyfry, _).',name_taken:'Ten nick jest już zajęty.',bad_role:'Nieprawidłowa rola.',cannot_change_self:'Nie możesz zmienić własnej roli.'};
const errMsg = e => { const m = (e && e.message) || ''; if (e && e.code === '23505') return 'Ten nick jest już zajęty.'; if (e && e.code === '23514') return 'Nieprawidłowe dane.'; if (e && e.code === '42501') return 'Brak uprawnień.'; if (e && e.code === 'PGRST202') return 'Brak funkcji w bazie. Uruchom najnowszą migrację SQL (012_admin_users.sql).'; return ERR[m] || m || 'Wystąpił błąd.'; };
const rpc = async (n, a) => { const { data, error } = await sb.rpc(n, a || {}); if (error) throw error; return data; };
const need = () => { if (sb) return true; $('#app').innerHTML = '<div class="card narrow"><h2>Brak konfiguracji Supabase</h2><p class="mut">Ustaw zmienne SUPABASE_URL i SUPABASE_ANON_KEY (patrz README) i wdróż stronę ponownie.</p></div>'; return false; };
const fdate = d => d ? new Date(d).toLocaleString('pl-PL') : '—';
// ---------- PRZERWA TECHNICZNA (ekran dla graczy) ----------
(() => {
  if (!sb) return;
  // panel admina nigdy nie jest blokowany, żeby dało się wyłączyć przerwę
  if (document.querySelector('script[data-page="admin"]')) return;

  let maint = false, isAdmin = false, ov = null;

  const css = document.createElement('style');
  css.textContent =
    '#maintOv{position:fixed;inset:0;z-index:100000;display:grid;place-content:center;gap:14px;text-align:center;padding:20px;background:#070d14;color:#fff;font-family:Figtree,system-ui,sans-serif;animation:maintIn .3s}' +
    '#maintOv .maint-logo{font-weight:800;font-size:34px}' +
    '#maintOv .maint-logo b{color:#00e701}' +
    '#maintOv i{display:block;height:3px;width:160px;margin:2px auto 6px;background:linear-gradient(90deg,#00e701,#8b5cf6);border-radius:3px;animation:maintBar 1s ease-in-out infinite}' +
    '#maintOv .maint-t{margin:0;font-weight:800;font-size:20px;letter-spacing:.02em}' +
    '#maintOv .maint-s{margin:0;font-size:13px;color:#9db0c4}' +
    '@keyframes maintIn{from{opacity:0}}' +
    '@keyframes maintBar{50%{transform:scaleX(.3)}}';
  document.head.appendChild(css);

  const apply = () => {
    const on = maint && !isAdmin;
    if (on && !ov) {
      ov = document.createElement('div');
      ov.id = 'maintOv';
      ov.setAttribute('role', 'alert');
      ov.innerHTML = '<div class="maint-logo">astra <b>casino</b></div><i></i><p class="maint-t">Przerwa techniczna</p><p class="maint-s">Wrócimy za chwilę.</p>';
      document.body.appendChild(ov);
      document.documentElement.style.overflow = 'hidden';
    } else if (!on && ov) {
      ov.remove(); ov = null;
      document.documentElement.style.overflow = '';
    }
  };

  const checkAdmin = async () => {
    try {
      const { data: s } = await sb.auth.getSession();
      const uid = s.session && s.session.user.id;
      if (!uid) { isAdmin = false; return; }
      const { data } = await sb.from('profiles').select('role').eq('id', uid).single();
      isAdmin = !!data && data.role === 'admin';
    } catch (_) { isAdmin = false; }
  };

  const load = async () => {
    try {
      const { data, error } = await sb.from('app_settings').select('value').eq('key', 'maintenance').single();
      if (error) return; // w razie błędu nie blokujemy graczy
      maint = !!data.value;
    } catch (_) { return; }
    if (maint) await checkAdmin();
    apply();
  };

  // zmiana na żywo: gracz zostaje wyrzucony od razu po kliknięciu ON
  sb.channel('maintenance-flag')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'app_settings', filter: 'key=eq.maintenance' },
      async p => {
        maint = !!(p.new && p.new.value);
        if (maint) await checkAdmin();
        apply();
      })
    .subscribe();

  // po zalogowaniu / wylogowaniu sprawdź, czy to admin (setTimeout, żeby nie blokować callbacku auth)
  sb.auth.onAuthStateChange(() => {
    if (!maint) return;
    setTimeout(async () => { await checkAdmin(); apply(); }, 0);
  });

  // zabezpieczenie, gdyby websocket padł
  setInterval(load, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

  load();
})();
