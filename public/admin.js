// ASTRA Casino – Panel administratora v3 (telefon + komputer).
// Ten plik tylko wyświetla dane i wywołuje funkcje bazy. O dostępie decyduje baza
// (RLS + funkcje admin_*). Ukrywanie przycisków NIE jest zabezpieczeniem.
// Samodzielny: style wstrzykiwane z JS, ograniczone do prefiksu .ax-
// Wymaga globalnych helperów: $, sb, need, rpc, esc, fdate, toast, errMsg, AstraAuth.
// Sekcja "Treści" (nowości + misje) jest wbudowana – admin-content.js NIE jest już potrzebny.
(() => {
'use strict';
const RTBASE = ((document.currentScript && document.currentScript.src) || '').replace(/[^\/]*$/, '');

/* ======================= KONFIGURACJA ======================= */
const CFG = { wallet: 'wallet_transactions' }; // opcjonalna globalna tabela transakcji (null = wyłącz)
const USER_LIMIT = 300;
const TZ = 'Europe/Warsaw';

let me = null, tab = 'dash', nav = 0, pendingQ = '', adminName = 'Admin';
const app = $('#app');
const qs = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtN = n => Number(n || 0).toLocaleString('pl-PL');
const STL = { new: 'NOWE', in_progress: 'W TRAKCIE', resolved: 'ROZWIĄZANE', rejected: 'ODRZUCONE' };
const WREASON = { signup_bonus: 'Bonus startowy', stake: 'Stawka', win: 'Wygrana', refund: 'Zwrot', bonus: 'Kasyno / bonus', admin_adjustment: 'Korekta admina' };
const MIGR = 'Brak nowych funkcji w bazie. Uruchom w Supabase plik supabase/migrations/012_admin_users.sql.';
const MIG16 = 'Brak funkcji w bazie. Uruchom w Supabase plik 016_admin_content.sql.';
const isMissingFn = x => !!x && (x.code === 'PGRST202' || /could not find the function/i.test(x.message || ''));
const dbErr = x => isMissingFn(x) ? MIGR : errMsg(x);
const cErr = x => isMissingFn(x) ? MIG16 : errMsg(x);
const parseInt0 = v => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); if (!/^[+-]?\d+$/.test(s)) return NaN; return parseInt(s, 10); };
const short = (v, n = 80) => { let s = v == null ? '—' : (typeof v === 'object' ? JSON.stringify(v) : String(v)); return s.length > n ? s.slice(0, n) + '…' : s; };
const dayKey = d => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
const ddmm = k => k.slice(8, 10) + '.' + k.slice(5, 7);

/* ======================= IKONY ======================= */
const IC = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  traffic: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .6 3.2 2.4 3.5 5.2"/>',
  games: '<path d="M14 4l6-1-1 6L9 19l-4-4z"/><path d="M5 15l-2 2 4 4 2-2"/>',
  rank: '<path d="M6 20V10M12 20V4M18 20v-7"/>',
  report: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  mod: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  econ: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  vip: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/>',
  shop: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  inv: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  badge: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 21l5-3 5 3-1.5-7"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  log: '<path d="M7 3h8l4 4v14H7z"/><path d="M10 12h6M10 16h6"/>',
  online: '<circle cx="12" cy="12" r="3"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-3v3M17 14h2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  content: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/>'
};
const ICON = n => '<svg class="ax-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>';

/* ======================= STYLE (zakres .ax-) ======================= */
function injectCss() {
  if (qs('#axStyle')) return;
  const st = document.createElement('style'); st.id = 'axStyle';
  st.textContent = `
body.ax-on{overflow:hidden}
body.ax-on .top{display:none}
body.ax-on #toast{z-index:100000}
.ax,.ax-modal-bg{--bg:#060a11;--p1:#0b1220;--p2:#0f192b;--p3:#15213a;--bd:rgba(148,163,184,.2);--bd2:rgba(148,163,184,.32);--tx:#f3f6fc;--mut:#a9b5cb;--ac:#22e57f;--ac2:#38bdf8;--ac-soft:rgba(34,229,127,.11);--dg:#ff5d73;--wr:#f5b942;--r:16px;--ease:cubic-bezier(.22,.8,.3,1);--px:clamp(14px,3vw,40px);color:var(--tx);font-family:inherit;font-size:15px;line-height:1.5;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
.ax *,.ax-modal-bg *{box-sizing:border-box}
.ax button,.ax input,.ax select,.ax textarea,.ax-modal-bg button,.ax-modal-bg input,.ax-modal-bg select,.ax-modal-bg textarea{font:inherit;color:inherit;touch-action:manipulation}
.ax :focus-visible,.ax-modal-bg :focus-visible{outline:2px solid var(--ac);outline-offset:2px}
.ax .mut,.ax-modal-bg .mut{color:var(--mut)}
.ax-i{width:18px;height:18px;flex:none}
@keyframes axIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes axPop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}
@keyframes axFade{from{opacity:0}to{opacity:1}}
@keyframes axSh{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes axSpin{to{transform:rotate(360deg)}}
@keyframes axPulse{0%,100%{box-shadow:0 0 0 0 rgba(34,229,127,.5)}50%{box-shadow:0 0 0 6px rgba(34,229,127,0)}}
@keyframes axDash{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes axGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes axGrowY{from{transform:scaleY(0)}to{transform:scaleY(1)}}
/* ---------- powłoka ---------- */
.ax{position:fixed;inset:0;z-index:20;display:flex;overflow:hidden;background:radial-gradient(1100px 480px at 72% -8%,rgba(34,229,127,.08),transparent 60%),var(--bg);animation:axFade .35s ease both}
@supports (height:100dvh){.ax{height:100dvh;bottom:auto}}
.ax>.ax-denied{align-self:flex-start}
.ax-side{width:264px;flex:none;height:100%;display:flex;flex-direction:column;background:#080d17;border-right:1px solid var(--bd);padding:16px 12px;z-index:40;transition:width .25s var(--ease),transform .28s var(--ease)}
.ax-brand{display:flex;align-items:center;gap:11px;padding:4px 8px 14px;border-bottom:1px solid var(--bd);margin-bottom:8px}
.ax-logo{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;font-weight:800;color:#04110a;background:linear-gradient(135deg,var(--ac),#17b7a0);box-shadow:0 0 18px rgba(34,229,127,.35);flex:none}
.ax-brand-t b{display:block;letter-spacing:.14em;font-size:15px}.ax-brand-t small{color:var(--mut);font-size:11px;letter-spacing:.08em}
.ax-nav{flex:1;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;overscroll-behavior:contain}
.ax-grp{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);padding:14px 10px 6px;white-space:nowrap}
.ax-nav button{display:flex;align-items:center;gap:11px;width:100%;padding:10px 12px;margin:1px 0;border:0;border-radius:11px;background:none;color:var(--mut);cursor:pointer;text-align:left;white-space:nowrap;position:relative;font-size:14.5px;transition:background .18s,color .18s,transform .18s}
.ax-nav button:hover{background:rgba(148,163,184,.08);color:var(--tx)}
.ax-nav button:active{transform:scale(.98)}
.ax-nav button.on{background:var(--ac-soft);color:var(--ac)}
.ax-nav button.on::before{content:"";position:absolute;left:-12px;top:8px;bottom:8px;width:3px;border-radius:3px;background:var(--ac);box-shadow:0 0 10px var(--ac)}
.ax-side-foot{display:flex;align-items:center;gap:8px;border-top:1px solid var(--bd);padding:12px 4px calc(2px + env(safe-area-inset-bottom,0px));margin-top:8px}
.ax-me{display:flex;align-items:center;gap:9px;min-width:0;flex:1}.ax-me>div{min-width:0}
.ax-me b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ax-me small{color:var(--mut);font-size:11px}
.ax-av{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--p3);border:1px solid var(--bd2);font-weight:700;flex:none}
.ax-collapsed .ax-side{width:74px}
.ax-collapsed .ax-nav button span,.ax-collapsed .ax-brand-t,.ax-collapsed .ax-me>div,.ax-collapsed .ax-grp{display:none}
.ax-collapsed .ax-nav button,.ax-collapsed .ax-brand{justify-content:center}
.ax-collapsed .ax-side-foot{flex-direction:column}
.ax-collapsed #axCollapse{transform:rotate(180deg)}
.ax-backdrop{display:none}
.ax-main{flex:1;min-width:0;height:100%;overflow-y:auto;overflow-x:hidden;padding:0 var(--px) 48px;scrollbar-width:thin;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.ax-top{position:sticky;top:0;z-index:25;margin:0 calc(var(--px) * -1) 22px;padding:16px var(--px) 14px;background:rgba(6,10,17,.9);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid transparent}
.ax-top-in{display:flex;align-items:center;gap:12px;flex-wrap:wrap;max-width:1480px;margin:0 auto}
.ax-title{flex:1;min-width:0}
.ax-title h1{margin:2px 0 0;font-size:clamp(21px,2.6vw,31px);font-weight:750;line-height:1.15;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ax-kicker{font-size:10.5px;letter-spacing:.16em;color:var(--ac);text-transform:uppercase;font-weight:700}
.ax-top-r{display:flex;align-items:center;gap:10px}
.ax-gsearch{display:flex;align-items:center;gap:8px;background:var(--p1);border:1px solid var(--bd);border-radius:11px;padding:0 12px;color:var(--mut);transition:border-color .2s}
.ax-gsearch:focus-within{border-color:var(--ac)}
.ax-gsearch input{background:none;border:0;outline:0;padding:9px 0;width:190px;min-width:0}
.ax-live{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:.1em;color:var(--ac);border:1px solid rgba(34,229,127,.25);background:var(--ac-soft);padding:7px 11px;border-radius:999px;white-space:nowrap}
.ax-live i{width:7px;height:7px;border-radius:50%;background:var(--ac);animation:axPulse 2s infinite}
.ax-only-m{display:none}
.ax-view{max-width:1480px;margin:0 auto;width:100%;min-width:0}
.ax-enter{animation:axIn .38s var(--ease) both}
.ax-bnav{display:none}
/* ---------- przyciski ---------- */
.ax-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid transparent;border-radius:11px;padding:10px 16px;min-height:42px;font-weight:600;cursor:pointer;color:#04110a;background:linear-gradient(135deg,var(--ac),#1fc9a0);transition:transform .15s,box-shadow .2s,filter .2s,background .2s;position:relative;overflow:hidden}
.ax-btn:hover:not(:disabled){box-shadow:0 6px 20px -6px rgba(34,229,127,.55);filter:brightness(1.06);transform:translateY(-1px)}
.ax-btn:active:not(:disabled){transform:scale(.97)}
.ax-btn:disabled{opacity:.5;cursor:not-allowed}
.ax-btn.busy{pointer-events:none}.ax-btn.busy::after{content:"";width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:axSpin .6s linear infinite}
.ax-btn.ghost{background:rgba(148,163,184,.07);color:var(--tx);border-color:var(--bd2)}
.ax-btn.ghost:hover:not(:disabled){background:rgba(148,163,184,.14);box-shadow:none}
.ax-btn.danger{background:linear-gradient(135deg,#ff5d73,#e23d62);color:#fff}
.ax-btn.danger:hover:not(:disabled){box-shadow:0 6px 20px -6px rgba(255,93,115,.6)}
.ax-btn.sm{padding:6px 12px;min-height:36px;font-size:13.5px}
.ax-ico-btn{width:40px;height:40px;border-radius:11px;border:1px solid var(--bd);background:rgba(148,163,184,.06);cursor:pointer;display:grid;place-items:center;transition:background .2s,transform .15s;flex:none;text-decoration:none;color:var(--tx)}
.ax-ico-btn:hover{background:rgba(148,163,184,.15)}.ax-ico-btn:active{transform:scale(.92)}
/* ---------- karty ---------- */
.ax-card{background:var(--p1);border:1px solid var(--bd);border-radius:var(--r);padding:20px;min-width:0}
.ax-card.hov{transition:border-color .2s}.ax-card.hov:hover{border-color:var(--bd2)}
.ax-card h3{margin:2px 0 0;font-size:17px}
.ax-ch{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
.ax-ch p{margin:3px 0 0;font-size:13px}
.ax-ci{color:var(--ac);opacity:.9}
.ax-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));margin-bottom:16px}
.ax-grid.g2{grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))}
.ax-grid.g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.ax-grid.ax-g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.ax-stat{position:relative;background:var(--p1);border:1px solid var(--bd);border-radius:var(--r);padding:18px 18px 16px;display:flex;flex-direction:column;gap:4px;min-width:0;overflow:hidden;animation:axPop .5s var(--ease) both;animation-delay:calc(var(--i,0) * 45ms);transition:transform .2s var(--ease),border-color .2s,box-shadow .2s;text-align:left;color:var(--tx)}
button.ax-stat{cursor:pointer}
.ax-stat:hover{transform:translateY(-3px);border-color:rgba(34,229,127,.35);box-shadow:0 14px 30px -18px rgba(34,229,127,.5)}
.ax-stat-top{display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:flex-start;gap:10px}
.ax-stat-ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:var(--ac);background:var(--ac-soft);border:1px solid rgba(34,229,127,.2);flex:none}
.ax-stat-l{color:#b4bfd3;font-size:13.5px}
.ax-stat strong{font-size:clamp(25px,3vw,33px);letter-spacing:-.02em;margin-top:6px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;line-height:1.15}
.ax-stat small{color:var(--mut);font-size:12.5px}
/* ---------- formularze ---------- */
.ax-toolbar{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:14px}
.ax-f{display:flex;flex-direction:column;gap:5px;font-size:13px;color:var(--mut);min-width:140px}
.ax-f.grow{flex:1;min-width:200px}
.ax-f input,.ax-f select,.ax-f textarea,.ax-modal input,.ax-modal select,.ax-modal textarea{background:var(--bg);border:1px solid var(--bd2);border-radius:11px;padding:10px 12px;min-height:44px;color:var(--tx);width:100%;transition:border-color .2s,box-shadow .2s}
.ax-f input:focus,.ax-f select:focus,.ax-f textarea:focus,.ax-modal input:focus,.ax-modal select:focus,.ax-modal textarea:focus{outline:0;border-color:var(--ac);box-shadow:0 0 0 3px rgba(34,229,127,.15)}
.ax textarea,.ax-modal textarea{min-height:90px;resize:vertical}
.ax-tools{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}
.ax-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.ax-chip{background:var(--p1);border:1px solid var(--bd);border-radius:999px;padding:6px 13px;font-size:13px;color:var(--mut)}.ax-chip b{color:var(--tx)}
.ax-chip-btn{background:rgba(148,163,184,.07);border:1px solid var(--bd2);border-radius:999px;padding:8px 14px;cursor:pointer;font-size:13px;transition:background .2s,transform .15s}
.ax-chip-btn:hover{background:var(--ac-soft);border-color:rgba(34,229,127,.4)}.ax-chip-btn:active{transform:scale(.95)}
.ax-seg{display:inline-flex;background:var(--p1);border:1px solid var(--bd);border-radius:12px;padding:3px;gap:2px;margin-bottom:16px;max-width:100%;overflow-x:auto}
.ax-seg button{border:0;background:none;color:var(--mut);padding:8px 16px;min-height:38px;border-radius:9px;cursor:pointer;white-space:nowrap;transition:background .2s}.ax-seg button.active{background:var(--ac-soft);color:var(--ac)}
.ax-form2{display:grid;gap:12px;grid-template-columns:1fr 1fr}.ax-form2 .full{grid-column:1/-1}
.ax-chk{display:flex;flex-direction:row;align-items:center;gap:9px;color:var(--tx);font-size:14.5px}
.ax-f input[type=checkbox],.ax-modal input[type=checkbox]{width:20px;height:20px;min-height:0;padding:0;accent-color:var(--ac);flex:none}

/* Wklej w admin.js, w funkcji injectCss(), wewnątrz st.textContent = `...`
   Miejsce: zaraz po linii, która zaczyna się od:
   .ax-f input[type=checkbox],.ax-modal input[type=checkbox]{width:20px;height:20px;...
   (nie dodawaj nic z backtickami ani ${ } w tym bloku) */
 
/* ---------- pola wyboru (checkbox): własny wygląd ---------- */
.ax input[type=checkbox],.ax-modal-bg input[type=checkbox]{-webkit-appearance:none;appearance:none;display:inline-grid;place-content:center;flex:none;width:22px;height:22px;min-height:0;margin:0;padding:0;border:1.5px solid var(--bd2);border-radius:7px;background:var(--bg);cursor:pointer;vertical-align:middle;transition:background .18s,border-color .18s,box-shadow .18s,transform .12s}
.ax input[type=checkbox]::after,.ax-modal-bg input[type=checkbox]::after{content:"";width:10px;height:5px;margin-top:-2px;border:solid #04110a;border-width:0 0 2.5px 2.5px;transform:rotate(-45deg) scale(0);transition:transform .16s var(--ease)}
.ax input[type=checkbox]:hover:not(:disabled),.ax-modal-bg input[type=checkbox]:hover:not(:disabled){border-color:rgba(34,229,127,.65)}
.ax input[type=checkbox]:checked,.ax-modal-bg input[type=checkbox]:checked{background:linear-gradient(135deg,var(--ac),#1fc9a0);border-color:transparent;box-shadow:0 0 12px -2px rgba(34,229,127,.55)}
.ax input[type=checkbox]:checked::after,.ax-modal-bg input[type=checkbox]:checked::after{transform:rotate(-45deg) scale(1)}
.ax input[type=checkbox]:active:not(:disabled),.ax-modal-bg input[type=checkbox]:active:not(:disabled){transform:scale(.88)}
.ax input[type=checkbox]:disabled,.ax-modal-bg input[type=checkbox]:disabled{opacity:.5;cursor:not-allowed}
.ax-chk{white-space:nowrap;cursor:pointer;user-select:none;-webkit-user-select:none}
.ax-modal label.ax-chk{flex-direction:row;align-items:center;gap:9px;color:var(--tx);font-size:14.5px}
.ax-toolbar>.ax-chk{padding:0 14px;border:1px solid var(--bd);border-radius:11px;background:rgba(148,163,184,.05);transition:border-color .2s,background .2s}
.ax-toolbar>.ax-chk:hover{border-color:var(--bd2)}
.ax-toolbar>.ax-chk:has(input:checked){border-color:rgba(34,229,127,.45);background:var(--ac-soft)}

/* ---------- tabele ---------- */
.ax-tw{overflow-x:auto;max-width:100%}
.ax-table{width:100%;border-collapse:collapse;font-size:14.5px}
.ax-table th{text-align:left;color:#b4bfd3;font-weight:600;font-size:12px;letter-spacing:.06em;text-transform:uppercase;padding:10px 12px;border-bottom:1px solid var(--bd);white-space:nowrap}
.ax-table td{padding:12px;border-bottom:1px solid rgba(148,163,184,.08);vertical-align:middle}
.ax-table tbody tr{transition:background .15s}.ax-table tbody tr:hover{background:rgba(148,163,184,.05)}
.ax-table tbody tr:last-child td{border-bottom:0}
.ax-sort{background:none;border:0;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:pointer;padding:0}.ax-sort:hover{color:var(--tx)}.ax-sort.on{color:var(--ac)}
.ax-act{display:flex;gap:6px;flex-wrap:wrap}
.ax-ucell{display:flex;align-items:center;gap:10px;min-width:0}.ax-ucell>div{min-width:0}.ax-ucell b{overflow-wrap:anywhere}.ax-ucell small{display:block;color:var(--mut);font-size:12px;overflow-wrap:anywhere}
.ax-uav{width:34px;height:34px;border-radius:10px;background:var(--p3);display:grid;place-items:center;font-size:18px;flex:none}.ax-uav.big{width:48px;height:48px;font-size:26px;border-radius:14px}
.ax-pager{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding-top:14px;font-size:13px}.ax-pager>div{display:flex;align-items:center;gap:10px}
.ax-badge{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.07em;padding:3px 8px;border-radius:999px;border:1px solid var(--bd2);color:var(--mut);white-space:nowrap}
.ax-badge.adm,.ax-badge.s-new{color:var(--ac2);border-color:rgba(56,189,248,.4);background:rgba(56,189,248,.1)}
.ax-badge.vip,.ax-badge.s-in_progress,.ax-badge.cfg{color:var(--wr);border-color:rgba(245,185,66,.4);background:rgba(245,185,66,.1)}
.ax-badge.ban,.ax-badge.s-rejected{color:var(--dg);border-color:rgba(255,93,115,.4);background:rgba(255,93,115,.1)}
.ax-badge.s-resolved,.ax-badge.ok{color:var(--ac);border-color:rgba(34,229,127,.4);background:var(--ac-soft)}
.win{color:var(--ac)}.lose{color:var(--dg)}
/* ---------- wykresy ---------- */
.ax-svg{width:100%;height:auto;display:block;overflow:visible}
.ax-svg text{fill:var(--mut);font-size:11px}
.ax-line{fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:0;animation:axDash 1.1s var(--ease) both}
.ax-area{animation:axFade 1.2s ease both}
.ax-dot{opacity:0;animation:axFade .3s ease 1s forwards}
.ax-hb{display:flex;flex-direction:column;gap:12px}
.ax-hb-row>div:first-child{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;margin-bottom:5px}
.ax-hb-t{height:8px;border-radius:99px;background:rgba(148,163,184,.1);overflow:hidden}
.ax-hb-t i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#17b7a0,var(--ac));transform-origin:left;animation:axGrow .8s var(--ease) both}
.ax-bars{display:flex;align-items:flex-end;gap:6px;height:190px;overflow-x:auto;padding-bottom:2px}
.ax-bcol{flex:1;min-width:28px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}
.ax-bcol .t{width:100%;flex:1;display:flex;align-items:flex-end;justify-content:center;gap:3px}
.ax-bcol .t i{flex:1;max-width:18px;border-radius:5px 5px 0 0;transform-origin:bottom;animation:axGrowY .7s var(--ease) both}
.ax-bcol .u{background:linear-gradient(0deg,#17b7a0,var(--ac))}.ax-bcol .n{background:linear-gradient(0deg,#1d6fa5,var(--ac2))}
.ax-bcol small{font-size:10px;color:var(--mut);white-space:nowrap}.ax-bcol b{font-size:11px}
.ax-legend{display:flex;gap:16px;font-size:12px;color:var(--mut);margin-bottom:10px;flex-wrap:wrap}.ax-legend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
/* ---------- listy ---------- */
.ax-list{display:flex;flex-direction:column}
.ax-li{display:flex;align-items:center;gap:11px;padding:11px 4px;border-bottom:1px solid rgba(148,163,184,.08);min-width:0}.ax-li:last-child{border-bottom:0}
.ax-li>div{min-width:0;flex:1}.ax-li b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ax-li small{color:var(--mut);font-size:12px}
.ax-li .r{flex:none;text-align:right;font-variant-numeric:tabular-nums;font-size:13.5px}
.ax-li.wrap b,.ax-li.wrap small{white-space:normal;overflow-wrap:anywhere}
.ax-rank{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;font-size:12px;font-weight:700;background:var(--p3);flex:none}.ax-rank.r1{background:rgba(245,185,66,.18);color:var(--wr)}.ax-rank.r2{background:rgba(203,213,225,.15)}.ax-rank.r3{background:rgba(205,127,50,.18);color:#d9925a}
.ax-quick{display:flex;flex-direction:column;gap:8px}
.ax-quick button{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;border:1px solid var(--bd);background:rgba(148,163,184,.04);cursor:pointer;text-align:left;color:var(--tx);transition:transform .18s var(--ease),border-color .2s,background .2s}
.ax-quick button:hover{transform:translateX(3px);border-color:rgba(34,229,127,.4);background:var(--ac-soft)}
.ax-quick span.t{flex:1;min-width:0}.ax-quick b{display:block;font-size:14px}.ax-quick small{color:var(--mut);font-size:12px}
/* ---------- stany ---------- */
.ax-warn,.ax-err,.ax-cfgbox{border-radius:12px;padding:12px 14px;font-size:13.5px;margin-bottom:14px;border:1px solid rgba(245,185,66,.35);background:rgba(245,185,66,.08);color:#f6d58c;overflow-wrap:anywhere}
.ax-err{border-color:rgba(255,93,115,.4);background:rgba(255,93,115,.1);color:#ffb3be}
.ax-cfgbox{border-style:dashed;color:var(--tx);background:rgba(245,185,66,.05)}.ax-cfgbox ul{margin:8px 0 0;padding-left:18px;color:var(--mut)}
.ax-cfgbox h4{margin:0 0 6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ax-skel{border-radius:12px;background:linear-gradient(90deg,rgba(148,163,184,.06) 25%,rgba(148,163,184,.14) 37%,rgba(148,163,184,.06) 63%);background-size:300% 100%;animation:axSh 1.3s linear infinite}
.ax-denied{max-width:460px;margin:60px auto;text-align:center}
.ax-empty{color:var(--mut);padding:18px 4px;text-align:center}
.ax-btns{display:flex;gap:8px;flex-wrap:wrap}.ax-btns.end{justify-content:flex-end}
.ax-off{opacity:.5}
/* ---------- modale ---------- */
.ax-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(3,6,12,.72);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:14px;animation:axFade .18s ease both}
.ax-modal-bg.out{opacity:0;transition:opacity .16s}
.ax-modal{background:linear-gradient(180deg,var(--p2),var(--p1));border:1px solid var(--bd2);border-radius:18px;padding:20px;width:min(560px,100%);max-height:calc(100vh - 28px);overflow:auto;overscroll-behavior:contain;box-shadow:0 30px 80px -20px #000;animation:axPop .28s var(--ease) both}
.ax-modal.ax-wide{width:min(820px,100%)}.ax-modal.ax-sm{width:min(420px,100%)}
.ax-modal h3{margin:0 0 8px;font-size:19px}
.ax-modal label{display:flex;flex-direction:column;gap:5px;font-size:13px;color:var(--mut);margin-bottom:10px}
.ax-modal label.ax-chk{margin:0}
.ax-mh{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}.ax-mh h3{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0}
.ax-mgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.ax-mstat{background:var(--bg);border:1px solid var(--bd);border-radius:12px;padding:11px;min-width:0}.ax-mstat span{display:block;color:var(--mut);font-size:11.5px;margin-bottom:3px}.ax-mstat b{font-size:15px;overflow-wrap:anywhere}
.ax-mtabs{display:flex;gap:4px;border-bottom:1px solid var(--bd);margin-bottom:14px;overflow-x:auto}
.ax-mtabs button{background:none;border:0;padding:11px 14px;color:var(--mut);cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}.ax-mtabs button.on{color:var(--ac);border-color:var(--ac)}
.ax-sec{border:1px solid var(--bd);border-radius:14px;padding:14px;margin-bottom:14px;background:rgba(148,163,184,.03);animation:axIn .3s var(--ease) both}
.ax-sec h4{margin:0 0 10px;font-size:14px}
.ax-row{display:flex;gap:10px;align-items:flex-end;margin-bottom:10px;flex-wrap:wrap}.ax-row label{flex:1;min-width:150px;margin:0}.ax-row .ax-btn{flex:none}
.ax-idv{cursor:pointer;font-family:monospace}
/* ---------- raporty ---------- */
.ax-ticket{margin-bottom:14px;animation:axIn .35s var(--ease) both}.ax-ticket[hidden]{display:none}
.ax-th{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px}
.ax-msg{background:var(--bg);border:1px solid var(--bd);border-radius:11px;padding:10px 12px;margin:6px 0;font-size:14px;overflow-wrap:anywhere;white-space:pre-wrap}
.ax-msg.adm{border-color:rgba(34,229,127,.3);background:var(--ac-soft)}
.ax-tact{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px}
/* ---------- tablet / mały laptop ---------- */
@media (max-width:1280px){.ax-grid.ax-g4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:901px) and (max-width:1180px){.ax-side{width:226px}.ax-gsearch input{width:130px}}
@media (min-width:1600px){.ax-side{width:288px}.ax-top-in,.ax-view{max-width:1680px}}
/* ---------- telefon i tablet pionowo ---------- */
@media (max-width:900px){
 .ax{font-size:15px}
 .ax-side{position:absolute;left:0;top:0;bottom:0;width:min(310px,86vw)!important;transform:translateX(-105%);border-radius:0 20px 20px 0;box-shadow:30px 0 60px -20px #000;z-index:60;padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))}
 .ax.open .ax-side{transform:none}
 .ax-backdrop{display:block;position:absolute;inset:0;background:rgba(3,6,12,.7);z-index:59;opacity:0;pointer-events:none;transition:opacity .25s}
 .ax.open .ax-backdrop{opacity:1;pointer-events:auto}
 .ax-collapsed .ax-nav button span,.ax-collapsed .ax-brand-t,.ax-collapsed .ax-me>div,.ax-collapsed .ax-grp{display:revert}
 .ax-collapsed .ax-nav button,.ax-collapsed .ax-brand{justify-content:flex-start}
 .ax-collapsed .ax-side-foot{flex-direction:row}
 #axCollapse{display:none}
 .ax-nav button{min-height:48px;font-size:15px}
 .ax-main{--px:12px;padding-bottom:calc(92px + env(safe-area-inset-bottom,0px))}
 .ax-top{margin-bottom:14px;padding:10px 12px;border-bottom-color:var(--bd)}
 .ax-top-in{flex-wrap:wrap;gap:10px}
 .ax-title h1{font-size:19px;margin:0}.ax-kicker{font-size:10px}
 .ax-live{display:none}
 .ax-only-m{display:grid}
 .ax-gsearch{display:none;order:9;flex:1 1 100%}.ax.search-open .ax-gsearch{display:flex}
 .ax-gsearch input{width:100%;font-size:16px;padding:12px 0}
 .ax-hide-m{display:none}
 .ax-bnav{display:flex;position:absolute;left:0;right:0;bottom:0;z-index:50;background:rgba(8,13,23,.96);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid var(--bd);padding:6px 6px calc(6px + env(safe-area-inset-bottom,0px));gap:2px}
 .ax-bnav button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:54px;background:none;border:0;color:var(--mut);padding:6px 2px;border-radius:12px;font-size:11px;cursor:pointer;min-width:0;overflow:hidden;transition:background .2s,color .2s}
 .ax-bnav button .ax-i{width:22px;height:22px}
 .ax-bnav button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .ax-bnav button.on{color:var(--ac);background:var(--ac-soft)}
 .ax-card{padding:16px;border-radius:14px}
 .ax-grid{gap:12px;margin-bottom:12px}
 .ax-grid,.ax-grid.ax-g4{grid-template-columns:repeat(2,minmax(0,1fr))}
 .ax-grid.g2,.ax-grid.g3{grid-template-columns:minmax(0,1fr)}
 .ax-stat{padding:14px}.ax-stat strong{font-size:clamp(20px,6vw,26px);margin-top:4px}.ax-stat-l{font-size:12.5px;line-height:1.25}.ax-stat small{font-size:11.5px;line-height:1.3}.ax-stat-ic{width:30px;height:30px}
 .ax-toolbar{gap:10px}.ax-toolbar .ax-f,.ax-toolbar .ax-f.grow{min-width:100%;flex:1 1 100%}
 .ax input,.ax select,.ax textarea,.ax-modal input,.ax-modal select,.ax-modal textarea{font-size:16px;min-height:46px}
 .ax input[type=checkbox],.ax-modal input[type=checkbox]{min-height:0}
 .ax-tools{margin-left:0;width:100%}.ax-tools .ax-btn{flex:1 1 0}
 .ax-btn{min-height:46px}.ax-btn.sm{min-height:42px;padding:8px 12px}
 .ax-chips{gap:6px}.ax-chip{font-size:12.5px;padding:5px 10px}
 .ax-seg{display:flex;width:100%}.ax-seg button{flex:1 0 auto;min-height:42px}
 .ax-pager{justify-content:center;flex-direction:column}
 .ax-row label{min-width:100%}.ax-row .ax-btn{flex:1 1 100%}
 .ax-form2{grid-template-columns:minmax(0,1fr)}
 .ax-bars{height:170px}
}
.ax-cards{display:flex;flex-direction:column;gap:10px;min-width:0}
.ax-rc{background:var(--p2);border:1px solid var(--bd);border-radius:14px;padding:12px 14px;min-width:0;overflow:hidden}
.ax-rc-h{padding-bottom:10px;margin-bottom:6px;border-bottom:1px solid var(--bd);min-width:0}
.ax-rl{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 0;min-width:0}
.ax-rl>span{color:var(--mut);font-size:12.5px;flex:none}
.ax-rl>div{min-width:0;text-align:right;overflow-wrap:anywhere}
.ax-rc .ax-act{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
.ax-rc .ax-act .ax-btn{width:100%;min-width:0}
.ax-rc .ax-act .ax-btn:first-child{grid-column:1/-1}
/* ---------- tabele jako karty ---------- */
@media (max-width:760px){
 .ax-tw{overflow:hidden;width:100%;max-width:100%}
 .ax-card{overflow:hidden}
 .ax-table thead{display:none}
 .ax-table,.ax-table tbody,.ax-table tr,.ax-table td{display:block;width:100%;max-width:100%;min-width:0}
 .ax-table tr{background:var(--p2);border:1px solid var(--bd);border-radius:14px;margin-bottom:10px;padding:6px 14px 10px;overflow:hidden}
 .ax-table td{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:8px 0;border:0;text-align:right;min-width:0;overflow-wrap:anywhere}
 .ax-table td>*{min-width:0;max-width:100%}
 .ax-table td::before{content:attr(data-l);color:var(--mut);font-size:12px;text-align:left;flex:none;max-width:42%}
 .ax-table td[data-l=""]::before{display:none}
 .ax-table td:first-child{display:block;text-align:left;padding:8px 0 12px;margin-bottom:4px;border-bottom:1px solid var(--bd)}
 .ax-table td:first-child::before{display:none}
 .ax-table td .ax-ucell{text-align:left}
 .ax-table td:has(.ax-act){display:block;padding-top:10px}
 .ax-table td:has(.ax-act)::before{display:none}
 .ax-act{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}
 .ax-act .ax-btn{width:100%;min-width:0;padding-left:8px;padding-right:8px}
 .ax-act .ax-btn:first-child{grid-column:1/-1}
 /* modale jako dolny arkusz */
 .ax-modal-bg{align-items:flex-end;padding:0}
 .ax-modal,.ax-modal.ax-wide{width:100%;max-height:92vh;border-radius:20px 20px 0 0;padding:16px 14px calc(18px + env(safe-area-inset-bottom,0px))}
 @supports (height:100dvh){.ax-modal,.ax-modal.ax-wide{max-height:92dvh}}
 .ax-modal::before{content:"";display:block;width:42px;height:4px;border-radius:4px;background:var(--bd2);margin:0 auto 12px}
 .ax-modal-bg.ax-confirm-bg{align-items:center;padding:14px}
 .ax-modal.ax-sm{border-radius:20px}.ax-modal.ax-sm::before{display:none}
 .ax-mh{position:sticky;top:-16px;z-index:2;background:var(--p2);padding:2px 0 10px}
 .ax-mgrid{grid-template-columns:repeat(2,minmax(0,1fr))}
 .ax-mtabs{margin:0 -14px 14px;padding:0 10px}
 .ax-btns .ax-btn{flex:1 1 auto}
 .ax-btns.end{flex-direction:column-reverse}.ax-btns.end .ax-btn{width:100%}
}
@media (max-width:380px){.ax-grid,.ax-grid.ax-g4{grid-template-columns:minmax(0,1fr)}}
@media (max-height:480px) and (orientation:landscape){.ax-bnav{display:none}.ax-main{padding-bottom:24px}}
@media (prefers-reduced-motion:reduce){.ax *,.ax-modal-bg *,.ax,.ax-modal-bg{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}.ax-skel{animation:none}}
`;
  document.head.appendChild(st);
}

/* ======================= POMOCNICY UI ======================= */
const skeleton = () => '<div class="ax-grid">' + [0, 1, 2, 3].map(() => '<div class="ax-skel" style="height:112px"></div>').join('') + '</div><div class="ax-grid g2"><div class="ax-skel" style="height:260px"></div><div class="ax-skel" style="height:260px"></div></div>';
const skelRows = n => Array.from({ length: n || 5 }, () => '<div class="ax-skel" style="height:44px;margin-bottom:8px"></div>').join('');
const errBox = m => '<div class="ax-err">' + esc(m) + '</div>';
const isPhone = () => !!(window.matchMedia && matchMedia('(max-width:760px)').matches);
const hLabel = h => String(h || '').replace(/<[^>]*>/g, '').replace(/ [↑↓]$/, '');
const table = (heads, rows, cls) => {
  if (isPhone()) {
    return '<div class="ax-cards">' + rows.map(r => {
      let head = '', acts = '', lines = '';
      r.c.forEach((c, i) => {
        if (i === 0) head = '<div class="ax-rc-h">' + c + '</div>';
        else if (String(c).indexOf('ax-act') !== -1) acts += c;
        else {
          const l = hLabel(heads[i]);
          lines += '<div class="ax-rl">' + (l ? '<span>' + esc(l) + '</span>' : '') + '<div>' + c + '</div></div>';
        }
      });
      return '<div class="ax-rc"' + (r.a ? ' ' + r.a : '') + '>' + head + lines + acts + '</div>';
    }).join('') + '</div>';
  }
  return '<div class="ax-tw"><table class="ax-table ' + (cls || '') + '"><thead><tr>' + heads.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr' + (r.a ? ' ' + r.a : '') + '>' + r.c.map((c, i) => '<td data-l="' + esc(hLabel(heads[i])) + '">' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
};
const pager = (total, page, per) => { const n = Math.max(1, Math.ceil(total / per)); return '<div class="ax-pager"><span class="mut">' + (total ? page * per + 1 : 0) + '–' + Math.min(total, (page + 1) * per) + ' z ' + fmtN(total) + '</span><div><button class="ax-btn ghost sm" data-pg="' + (page - 1) + '"' + (page <= 0 ? ' disabled' : '') + '>←</button><span>Strona ' + (page + 1) + ' / ' + n + '</span><button class="ax-btn ghost sm" data-pg="' + (page + 1) + '"' + (page >= n - 1 ? ' disabled' : '') + '>→</button></div></div>'; };
const wirePager = (root, cb) => qa('[data-pg]', root).forEach(b => b.onclick = () => cb(Number(b.dataset.pg)));
const statCard = (icon, label, val, sub, o) => { o = o || {}; const click = !!o.go; return '<' + (click ? 'button' : 'div') + ' class="ax-stat"' + (click ? ' data-go="' + o.go + '"' : '') + ' style="--i:' + (o.i || 0) + '"><div class="ax-stat-top"><span class="ax-stat-ic">' + ICON(icon) + '</span><span class="ax-stat-l">' + label + '</span></div><strong' + (val == null ? '>—' : ' data-count="' + (Number(val) || 0) + '"' + (o.suf ? ' data-suf="' + o.suf + '"' : '') + (o.dec ? ' data-dec="' + o.dec + '"' : '') + '>0') + '</strong><small>' + sub + '</small></' + (click ? 'button' : 'div') + '>'; };
function animateNums(root) {
  qa('[data-count]', root).forEach(el => {
    const to = Number(el.dataset.count) || 0, dec = Number(el.dataset.dec || 0), suf = el.dataset.suf || '';
    const f = n => n.toLocaleString('pl-PL', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
    if (reduced() || to === 0) { el.textContent = f(to); return; }
    const t0 = performance.now(), D = 900;
    const step = t => { const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = f(to * e); if (p < 1 && el.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function lineChart(id, data, color) {
  if (!data.length) return '<p class="ax-empty">Brak danych do wyświetlenia.</p>';
  const W = 640, H = 230, P = { l: 36, r: 12, t: 14, b: 28 };
  const max = Math.max(1, ...data.map(d => d.v));
  const x = i => P.l + (data.length === 1 ? (W - P.l - P.r) / 2 : i * (W - P.l - P.r) / (data.length - 1));
  const y = v => P.t + (H - P.t - P.b) * (1 - v / max);
  const pts = data.map((d, i) => [x(i), y(d.v)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (H - P.b) + ' L' + pts[0][0].toFixed(1) + ' ' + (H - P.b) + ' Z';
  let g = '';
  for (let i = 0; i <= 3; i++) { const val = max * i / 3, yy = y(val); g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="rgba(148,163,184,.12)"/><text x="' + (P.l - 6) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + (Math.round(val * 10) / 10).toLocaleString('pl-PL') + '</text>'; }
  const stp = Math.ceil(data.length / 7);
  const xl = data.map((d, i) => i % stp === 0 || i === data.length - 1 ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(d.l) + '</text>' : '').join('');
  const dots = pts.map((p, i) => '<circle class="ax-dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" fill="' + color + '"><title>' + esc(data[i].l) + ': ' + fmtN(data[i].v) + '</title></circle>').join('');
  return '<svg class="ax-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img"><defs><linearGradient id="axg' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".35"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' + g + xl +
    '<path class="ax-area" d="' + area + '" fill="url(#axg' + id + ')"/><path class="ax-line" pathLength="1" d="' + line + '" stroke="' + color + '"/>' + dots + '</svg>';
}
function hbars(items, fmt) {
  if (!items.length) return '<p class="ax-empty">Brak danych do wyświetlenia.</p>';
  const max = Math.max(1, ...items.map(x => Number(x[1]) || 0));
  return '<div class="ax-hb">' + items.map(([k, n], i) => '<div class="ax-hb-row"><div><span>' + esc(k) + '</span><b>' + (fmt ? fmt(n) : fmtN(n)) + '</b></div><div class="ax-hb-t"><i style="width:' + Math.max(3, Number(n) / max * 100) + '%;animation-delay:' + i * 60 + 'ms"></i></div></div>').join('') + '</div>';
}
const cardHead = (kick, title, icon, sub) => '<div class="ax-ch"><div><span class="ax-kicker">' + kick + '</span><h3>' + title + '</h3>' + (sub ? '<p class="mut">' + sub + '</p>' : '') + '</div>' + (icon ? '<span class="ax-ci">' + ICON(icon) + '</span>' : '') + '</div>';
const notReady = (title, text, needs, err) => '<div class="ax-cfgbox"><h4>' + ICON('lock') + esc(title) + ' <span class="ax-badge cfg">WYMAGA KONFIGURACJI</span></h4><div>' + esc(text) + '</div>' + (needs && needs.length ? '<ul>' + needs.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '') + (err ? '<div class="mut" style="margin-top:8px;font-size:12px">Odpowiedź bazy: ' + esc(err) + '</div>' : '') + '</div>';
function userCell(u) { return '<div class="ax-ucell"><span class="ax-uav">' + esc(u.avatar || '🦊') + '</span><div><b>' + esc(u.username) + '</b>' + (u.email ? '<small>' + esc(u.email) + (u.email_confirmed === false ? ' · niepotwierdzony' : '') + '</small>' : '') + '</div></div>'; }
const setRf = (btn, on) => { btn.disabled = on; btn.innerHTML = ICON('refresh') + '<span class="ax-hide-m">' + (on ? ' Odświeżanie…' : ' Odśwież') + '</span>'; };

/* ======================= MODALE ======================= */
function openModal(html, wide) {
  closeModal(true);
  const bg = document.createElement('div');
  bg.className = 'ax-modal-bg'; bg.id = 'axModal';
  bg.innerHTML = '<div class="ax-modal' + (wide ? ' ax-wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
  bg.addEventListener('mousedown', e => { if (e.target === bg) closeModal(); });
  document.body.appendChild(bg);
  return bg.firstElementChild;
}
function closeModal(now) {
  const m = qs('#axModal');
  if (m) { if (now || reduced()) m.remove(); else { m.removeAttribute('id'); m.classList.add('out'); setTimeout(() => m.remove(), 170); } }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !qs('.ax-confirm-bg')) closeModal(); });
function ask(title, msg, o) {
  o = o || {};
  return new Promise(res => {
    const bg = document.createElement('div');
    bg.className = 'ax-modal-bg ax-confirm-bg';
    bg.innerHTML = '<div class="ax-modal ax-sm" role="alertdialog" aria-modal="true"><h3>' + esc(title) + '</h3><p class="mut">' + esc(msg) + '</p><div class="ax-btns end"><button class="ax-btn ghost" data-r="0">Anuluj</button><button class="ax-btn ' + (o.danger ? 'danger' : '') + '" data-r="1">' + esc(o.ok || 'Potwierdź') + '</button></div></div>';
    document.body.appendChild(bg);
    const kd = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    const done = v => { document.removeEventListener('keydown', kd, true); bg.classList.add('out'); setTimeout(() => bg.remove(), 160); res(v); };
    document.addEventListener('keydown', kd, true);
    bg.addEventListener('mousedown', e => { if (e.target === bg) done(false); });
    qa('[data-r]', bg).forEach(b => b.onclick = () => done(b.dataset.r === '1'));
    qs('[data-r="0"]', bg).focus();
  });
}
async function busy(btn, fn) {
  if (btn) { btn.disabled = true; btn.classList.add('busy'); }
  try { return await fn(); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('busy'); } }
}

/* ======================= DANE ======================= */
async function fetchUsers(q) {
  try { return { rows: (await rpc('admin_find_users', { p_query: q, p_limit: USER_LIMIT })) || [], legacy: false }; }
  catch (x) {
    const clean = (q || '').replace(/[%_,()]/g, '');
    let r = sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
    if (clean) r = r.ilike('username', '%' + clean + '%');
    const { data, error } = await r;
    if (error) throw error;
    return { rows: data || [], legacy: true };
  }
}
async function probe(t) {
  if (!t) return { ok: false, err: 'Tabela wyłączona w CFG.' };
  const { data, error } = await sb.from(t).select('*').limit(100);
  if (error) return { ok: false, err: error.message || String(error.code || '') };
  return { ok: true, rows: data || [] };
}
function genericTable(rows) {
  if (!rows.length) return '<p class="ax-empty">Tabela jest pusta.</p>';
  const cols = Object.keys(rows[0]).slice(0, 8);
  return table(cols.map(esc), rows.map(r => ({ c: cols.map(c => esc(short(r[c]))) })));
}

/* ======================= DASHBOARD ======================= */
async function dash(v) {
  const [st, us, vis, lg, gm] = await Promise.allSettled([
    rpc('admin_stats'), fetchUsers(''), sb.rpc('admin_visit_stats', { p_days: 14 }),
    sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(7),
    sb.from('games').select('status').order('created_at', { ascending: false }).limit(500)
  ]);
  if (st.status === 'rejected') throw st.reason;
  const s = st.value || {};
  const U = us.status === 'fulfilled' ? us.value : null, rows = U ? U.rows : [];
  const now = Date.now();
  const reg7 = rows.filter(u => now - new Date(u.created_at) < 7 * 864e5).length;
  const reg1 = rows.filter(u => now - new Date(u.created_at) < 864e5).length;
  const totalBal = rows.reduce((a, u) => a + Number(u.balance || 0), 0);
  const vipN = rows.filter(u => u.vip).length;
  const DONE = ['finished', 'cancelled', 'canceled', 'completed', 'expired', 'abandoned'];
  const activeDuels = gm.status === 'fulfilled' && !gm.value.error ? (gm.value.data || []).filter(g => !DONE.includes(g.status)).length : null;
  const part = U && rows.length >= USER_LIMIT ? ' (z ' + USER_LIMIT + ' kont)' : '';
  const days = []; for (let i = 13; i >= 0; i--) days.push(dayKey(now - i * 864e5));
  const regMap = Object.fromEntries(days.map(k => [k, 0]));
  rows.forEach(u => { const k = dayKey(u.created_at); if (k in regMap) regMap[k]++; });
  const regData = days.map(k => ({ l: ddmm(k), v: regMap[k] }));
  const visRows = vis.status === 'fulfilled' && !vis.value.error ? (vis.value.data || []) : null;
  const actData = visRows ? visRows.map(r => ({ l: ddmm(dayKey(r.bucket)), v: Number(r.visitors) || 0 })) : [];
  const recent = [...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6);
  const top = [...rows].sort((a, b) => Number(b.games_played || 0) - Number(a.games_played || 0)).slice(0, 6);
  const logs = lg.status === 'fulfilled' && !lg.value.error ? (lg.value.data || []) : null;
  const types = Object.entries(s.by_type || {}).sort((a, b) => b[1] - a[1]);
  v.innerHTML =
    '<div class="ax-grid ax-g4">' +
      statCard('users', 'Użytkownicy', s.users, 'Konta w systemie', { go: 'users', i: 0 }) +
      statCard('online', 'Aktywni 24 h', s.active_users_24h, 'Zalogowani w ostatniej dobie', { go: 'users', i: 1 }) +
      statCard('plus', 'Nowe rejestracje (7 dni)', U ? reg7 : null, U ? ('Dziś: ' + fmtN(reg1) + part) : 'Dane niedostępne', { go: 'users', i: 2 }) +
      statCard('wallet', 'Łączne saldo graczy', U ? totalBal : null, 'PLN wirtualne' + part, { go: 'economy', i: 3, suf: ' PLN' }) +
      statCard('games', 'Rozegrane pojedynki', s.games, 'Łącznie', { go: 'duels', i: 4 }) +
      statCard('games', 'Aktywne pojedynki', activeDuels, 'Oczekujące i w toku (ost. 500)', { go: 'duels', i: 5 }) +
      statCard('vip', 'Użytkownicy VIP', U ? vipN : null, 'Konta z rangą VIP' + part, { go: 'vip', i: 6 }) +
      statCard('report', 'Otwarte zgłoszenia', s.open_reports, 'Wymagają uwagi', { go: 'reports', i: 7 }) +
    '</div>' +
    '<div class="ax-grid g2">' +
      '<section class="ax-card hov">' + cardHead('AKTYWNOŚĆ', 'Odwiedzający – 14 dni', 'traffic', 'Unikalni odwiedzający dziennie') + (visRows ? lineChart('a', actData, '#2de38e') : notReady('Ruch strony', 'Nie udało się pobrać statystyk ruchu.', null, vis.status === 'fulfilled' && vis.value.error ? vis.value.error.message : '')) + '</section>' +
      '<section class="ax-card hov">' + cardHead('WZROST', 'Rejestracje – 14 dni', 'users', 'Nowe konta dziennie') + (U ? lineChart('r', regData, '#38bdf8') : notReady('Rejestracje', 'Nie udało się pobrać listy użytkowników.')) + '</section>' +
    '</div>' +
    '<div class="ax-grid g3">' +
      '<section class="ax-card">' + cardHead('NOWI', 'Ostatnie rejestracje', 'plus') + (recent.length ? '<div class="ax-list">' + recent.map(u => '<div class="ax-li"><span class="ax-uav">' + esc(u.avatar || '🦊') + '</span><div><b>' + esc(u.username) + '</b><small>' + fdate(u.created_at) + '</small></div><span class="r">' + fmtN(u.balance) + '</span></div>').join('') + '</div>' : '<p class="ax-empty">Brak danych.</p>') + '</section>' +
      '<section class="ax-card">' + cardHead('RANKING', 'Najaktywniejsi gracze', 'rank') + (top.length ? '<div class="ax-list">' + top.map((u, i) => '<div class="ax-li"><span class="ax-rank r' + (i + 1) + '">' + (i + 1) + '</span><div><b>' + esc(u.username) + '</b><small>W/P: ' + fmtN(u.wins) + '/' + fmtN(u.losses) + '</small></div><span class="r">' + fmtN(u.games_played) + ' gier</span></div>').join('') + '</div>' : '<p class="ax-empty">Brak danych.</p>') + '</section>' +
      '<section class="ax-card">' + cardHead('AUDYT', 'Ostatnie działania adminów', 'log') + (logs ? (logs.length ? '<div class="ax-list">' + logs.map(l => '<div class="ax-li"><div><b>' + esc(l.action) + '</b><small>' + esc(l.target_type) + ' ' + esc(short(l.target_id, 12)) + ' · ' + fdate(l.created_at) + '</small></div></div>').join('') + '</div>' : '<p class="ax-empty">Dziennik jest pusty.</p>') : '<p class="ax-empty">Dziennik niedostępny.</p>') + '</section>' +
    '</div>' +
    '<div class="ax-grid g2">' +
      '<section class="ax-card">' + cardHead('ANALITYKA', 'Gry według typu', 'games') + hbars(types) + '</section>' +
      '<section class="ax-card">' + cardHead('SZYBKIE AKCJE', 'Centrum operacyjne', 'cog') + '<div class="ax-quick">' +
        [['report', 'Obsłuż zgłoszenia', 'Odpowiedz graczom i zmień statusy', 'reports'], ['users', 'Zarządzaj użytkownikami', 'Saldo, VIP, blokady, nicki i role', 'users'], ['content', 'Nowości i misje', 'Edytuj treści widoczne dla graczy', 'content'], ['econ', 'Ekonomia platformy', 'Salda, rozkład i bonus dla wszystkich', 'economy'], ['cog', 'Przerwa techniczna', 'Włącz lub wyłącz dostęp graczy', 'settings']].map(a => '<button data-go="' + a[3] + '"><span class="ax-stat-ic">' + ICON(a[0]) + '</span><span class="t"><b>' + a[1] + '</b><small>' + a[2] + '</small></span><span>→</span></button>').join('') +
      '</div></section>' +
    '</div>';
  animateNums(v);
}

/* ======================= RUCH STRONY ======================= */
async function traffic(v) {
  v.innerHTML =
    '<div class="ax-seg" id="seg"><button data-period="1">24 godz.</button><button data-period="7" class="active">7 dni</button><button data-period="30">30 dni</button><button data-period="90">90 dni</button></div>' +
    '<div class="ax-grid"><div id="tm" style="display:contents"></div></div>' +
    '<section class="ax-card" style="margin-bottom:16px"><div class="ax-ch"><div><span class="ax-kicker">STATYSTYKI</span><h3>Ruch w czasie</h3><p class="mut" id="vSub">Ostatnie 7 dni</p></div><span class="ax-ci">' + ICON('traffic') + '</span></div><div class="ax-legend"><span><i style="background:#2de38e"></i>Odwiedzający</span><span><i style="background:#38bdf8"></i>Wizyty / sesje</span></div><div id="vChart">' + skelRows(3) + '</div></section>' +
    '<section class="ax-card"><div class="ax-ch"><div><span class="ax-kicker">SZCZEGÓŁY</span><h3>Aktywność w poszczególnych okresach</h3></div></div><div id="vTable"></div></section>' +
    '<p class="mut" style="font-size:12px;margin-top:12px">Wizyta jest liczona maksymalnie raz na 30 minut na tej samej przeglądarce. Unikalny odwiedzający jest rozpoznawany za pomocą losowego identyfikatora zapisanego lokalnie w przeglądarce.</p>';
  let period = 7;
  const btns = qa('[data-period]', v);
  btns.forEach(b => b.onclick = () => { if (b.disabled || period === Number(b.dataset.period)) return; period = Number(b.dataset.period); load(); });
  async function load() {
    btns.forEach(b => { b.disabled = true; b.classList.toggle('active', Number(b.dataset.period) === period); });
    qs('#vChart', v).innerHTML = skelRows(3);
    const fmt = (d, o1, o2) => new Date(d).toLocaleString('pl-PL', { timeZone: TZ, ...(period === 1 ? o1 : o2) });
    try {
      const [a, b] = await Promise.all([sb.rpc('admin_visit_stats', { p_days: period }), sb.rpc('admin_visit_summary', { p_days: period })]);
      if (a.error) throw a.error; if (b.error) throw b.error;
      const rows = a.data || [], sum = (b.data || [])[0] || {};
      const total = Number(sum.total_visits || 0), uniq = Number(sum.unique_visitors || 0);
      const peak = rows.reduce((x, y) => Number(y.visitors) > Number(x.visitors) ? y : x, { visitors: 0, bucket: null });
      const peakTxt = peak.bucket ? esc(fmt(peak.bucket, { hour: '2-digit', minute: '2-digit' }, { day: '2-digit', month: '2-digit' })) : '—';
      qs('#tm', v).innerHTML =
        statCard('traffic', 'Wizyty / sesje', total, 'W wybranym okresie', { i: 0 }) + statCard('users', 'Unikalni odwiedzający', uniq, 'Rozpoznane przeglądarki', { i: 1 }) +
        statCard('rank', 'Najaktywniejszy okres', null, 'Najwięcej odwiedzających', { i: 2 }).replace('>—<', '>' + peakTxt + '<') +
        statCard('dash', 'Średnio na okres', rows.length ? uniq / rows.length : 0, 'Unikalni odwiedzający', { i: 3, dec: 1 });
      animateNums(v);
      qs('#vSub', v).textContent = period === 1 ? 'Ostatnie 24 godziny' : 'Ostatnie ' + period + ' dni';
      const max = Math.max(1, ...rows.map(r => Math.max(Number(r.visits), Number(r.visitors))));
      qs('#vChart', v).innerHTML = rows.length ? '<div class="ax-bars">' + rows.map((r, i) => {
        const vv = Number(r.visitors), n = Number(r.visits), lab = esc(fmt(r.bucket, { hour: '2-digit' }, { day: '2-digit', month: '2-digit' }));
        return '<div class="ax-bcol" title="' + lab + ': ' + vv + ' odwiedzających, ' + n + ' wizyt"><b>' + vv + '</b><div class="t"><i class="u" style="height:' + Math.max(vv ? 2 : 0, vv / max * 100) + '%;animation-delay:' + Math.min(i * 15, 500) + 'ms"></i><i class="n" style="height:' + Math.max(n ? 2 : 0, n / max * 100) + '%;animation-delay:' + Math.min(i * 15, 500) + 'ms"></i></div><small>' + lab + '</small></div>';
      }).join('') + '</div>' : '<p class="ax-empty">Brak danych w tym okresie.</p>';
      qs('#vTable', v).innerHTML = rows.length ? table(['Okres', 'Odwiedzający', 'Wizyty / sesje'], [...rows].reverse().map(r => ({ c: [esc(fmt(r.bucket, { hour: '2-digit', minute: '2-digit' }, { day: '2-digit', month: 'long' })), '<b>' + fmtN(r.visitors) + '</b>', fmtN(r.visits)] }))) : '';
    } catch (e) {
      qs('#vChart', v).innerHTML = '<div class="ax-err">Nie udało się pobrać statystyk: ' + esc(errMsg(e)) + '</div>'; qs('#vTable', v).innerHTML = ''; toast(errMsg(e), 1);
    } finally { btns.forEach(b => b.disabled = false); }
  }
  await load();
}

/* ======================= UŻYTKOWNICY ======================= */
async function users(v) {
  let rows = [], legacy = false, sk = 'created_at', dir = -1, pg = 0, per = 15, timer;
  const initQ = pendingQ; pendingQ = '';
  v.innerHTML =
    '<div class="ax-toolbar"><label class="ax-f grow">Szukaj (nick, e-mail, ID)<input id="q" placeholder="np. anna, @gmail.com…" autocomplete="off" value="' + esc(initQ) + '"></label>' +
    '<label class="ax-f">Filtr<select id="uf"><option value="all">Wszyscy</option><option value="vip">Tylko VIP</option><option value="banned">Zablokowani</option><option value="admin">Administratorzy</option><option value="unverified">Niezweryfikowani</option><option value="normal">Zwykli, aktywni</option></select></label>' +
    '<label class="ax-f" style="min-width:110px">Na stronę<select id="up"><option>15</option><option>30</option><option>50</option></select></label>' +
    '<div class="ax-tools"><button class="ax-btn ghost sm" id="bonusAll">🎁 Bonus dla wszystkich</button><button class="ax-btn ghost sm" id="csvBtn">⬇ CSV</button></div></div>' +
    '<div id="us" class="ax-chips"></div><div id="uw"></div><section class="ax-card"><div id="ul">' + skelRows(6) + '</div></section>';
  const cmp = (a, b) => {
    const x = a[sk], y = b[sk];
    if (sk === 'username' || sk === 'role') return String(x || '').localeCompare(String(y || ''), 'pl') * dir;
    if (/_at$/.test(sk)) return (new Date(x || 0) - new Date(y || 0)) * dir;
    return (Number(x || 0) - Number(y || 0)) * dir;
  };
  const visible = () => {
    const m = qs('#uf', v).value;
    return rows.filter(u => m === 'all' || (m === 'vip' && u.vip) || (m === 'banned' && u.banned) || (m === 'admin' && u.role === 'admin') || (m === 'unverified' && u.email_confirmed === false) || (m === 'normal' && !u.vip && !u.banned && u.role !== 'admin')).sort(cmp);
  };
  const load = async () => {
    try { const r = await fetchUsers(qs('#q', v).value.trim()); rows = r.rows; legacy = r.legacy; }
    catch (x) { toast(errMsg(x), 1); qs('#ul', v).innerHTML = errBox(errMsg(x)); return; }
    qs('#uw', v).innerHTML = legacy ? '<div class="ax-warn">⚠ ' + esc(MIGR) + ' Do tego czasu działa tylko część akcji (VIP, blokada, korekta salda).</div>' : '';
    draw();
  };
  const sh = (k, l) => '<button class="ax-sort' + (sk === k ? ' on' : '') + '" data-sort="' + k + '">' + l + (sk === k ? (dir > 0 ? ' ↑' : ' ↓') : '') + '</button>';
  const draw = () => {
    const all = visible(), pages = Math.max(1, Math.ceil(all.length / per)); if (pg >= pages) pg = pages - 1;
    const list = all.slice(pg * per, pg * per + per);
    qs('#us', v).innerHTML = [['Wyniki', all.length + ' / ' + rows.length], ['VIP', fmtN(rows.filter(u => u.vip).length)], ['Zablokowane', fmtN(rows.filter(u => u.banned).length)], ['Suma sald', fmtN(rows.reduce((s, u) => s + Number(u.balance || 0), 0)) + ' PLN']].map(c => '<span class="ax-chip">' + c[0] + ': <b>' + c[1] + '</b></span>').join('') + (rows.length >= USER_LIMIT ? '<span class="ax-chip">Limit listy: <b>' + USER_LIMIT + '</b> – użyj wyszukiwania</span>' : '');
    qs('#ul', v).innerHTML = list.length ?
      table([sh('username', 'Gracz'), sh('role', 'Rola'), sh('balance', 'Saldo'), sh('games_played', 'Gry'), sh('wins', 'W/P'), sh('last_sign_in_at', 'Ostatnie logowanie'), sh('created_at', 'Rejestracja'), 'Status', 'Akcje'],
        list.map(u => ({ a: 'data-user-row="' + esc(u.id) + '"', c: [userCell(u), u.role === 'admin' ? '<span class="ax-badge adm">ADMIN</span>' : 'user', '<b>' + fmtN(u.balance) + '</b>', fmtN(u.games_played), fmtN(u.wins) + '/' + fmtN(u.losses), legacy ? '—' : fdate(u.last_sign_in_at), fdate(u.created_at),
          (u.vip ? '<span class="ax-badge vip">✦ VIP</span> ' : '') + (u.banned ? '<span class="ax-badge ban">ZABLOKOWANY</span>' : '<span class="mut">aktywny</span>'),
          '<div class="ax-act"><button class="ax-btn sm" data-manage="' + esc(u.id) + '">Zarządzaj</button><button class="ax-btn ghost sm" data-quick-bal="' + esc(u.id) + '">± Saldo</button><button class="ax-btn ghost sm" data-vip="' + esc(u.id) + '" data-v="' + !u.vip + '">' + (u.vip ? 'Odbierz VIP' : 'Nadaj VIP') + '</button></div>'] }))) + pager(all.length, pg, per)
      : '<p class="ax-empty">Brak użytkowników spełniających kryteria.</p>';
    const find = id => rows.find(x => x.id === id);
    qa('[data-sort]', v).forEach(b => b.onclick = () => { if (sk === b.dataset.sort) dir = -dir; else { sk = b.dataset.sort; dir = sk === 'username' || sk === 'role' ? 1 : -1; } pg = 0; draw(); });
    qa('[data-manage]', v).forEach(b => b.onclick = () => manage(find(b.dataset.manage), load));
    qa('[data-quick-bal]', v).forEach(b => b.onclick = () => manage(find(b.dataset.quickBal), load, true));
    qa('[data-vip]', v).forEach(b => b.onclick = () => busy(b, async () => {
      try { await rpc('admin_set_vip', { p_user: b.dataset.vip, p_vip: b.dataset.v == 'true' }); toast('Zmieniono rangę VIP.'); await load(); }
      catch (x) { toast(dbErr(x), 1); }
    }));
    wirePager(qs('#ul', v), p => { pg = p; draw(); });
  };
  qs('#bonusAll', v).onclick = () => bonusAll(load);
  qs('#csvBtn', v).onclick = () => {
    const cell = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const head = ['nick', 'email', 'rola', 'vip', 'saldo', 'gry', 'wygrane', 'przegrane', 'zablokowany', 'konto_od', 'ostatnie_logowanie'];
    const lines = [head.join(',')].concat(visible().map(u => [u.username, u.email || '', u.role, u.vip ? 'tak' : 'nie', u.balance, u.games_played, u.wins, u.losses, u.banned ? 'tak' : 'nie', u.created_at, u.last_sign_in_at || ''].map(cell).join(',')));
    download('astra-uzytkownicy.csv', lines.join('\n'));
  };
  qs('#q', v).oninput = () => { clearTimeout(timer); timer = setTimeout(() => { pg = 0; load(); }, 300); };
  qs('#uf', v).onchange = () => { pg = 0; draw(); };
  qs('#up', v).onchange = e => { per = Number(e.target.value); pg = 0; draw(); };
  await load();
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function bonusAll(onDone) {
  const box = openModal('<div class="ax-mh"><h3>🎁 Bonus dla wszystkich</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div>' +
    '<p class="mut">Dodaje podaną kwotę każdemu niezablokowanemu graczowi (max 100 000 na osobę). Operacja trafia do dziennika.</p><div id="mErr" class="ax-err" hidden></div>' +
    '<label>Kwota na gracza<input id="bAmt" inputmode="numeric" placeholder="np. 500"></label><label>Powód<input id="bWhy" value="Bonus dla wszystkich" maxlength="200"></label>' +
    '<div class="ax-btns end"><button class="ax-btn ghost" id="bCancel">Anuluj</button><button class="ax-btn" id="bGo">Wyślij bonus</button></div>');
  qs('#mClose', box).onclick = qs('#bCancel', box).onclick = () => closeModal();
  qs('#bGo', box).onclick = async e => {
    const n = parseInt0(qs('#bAmt', box).value), why = qs('#bWhy', box).value.trim(), err = qs('#mErr', box), b = e.currentTarget;
    const bad = m => { err.textContent = m; err.hidden = false; };
    if (!Number.isFinite(n) || n < 1 || n > 100000) return bad('Kwota musi być liczbą od 1 do 100 000.');
    if (why.length < 3) return bad('Podaj powód (min. 3 znaki).');
    if (!await ask('Wysłać bonus?', 'Dodać ' + fmtN(n) + ' PLN każdemu niezablokowanemu graczowi? Tej operacji nie da się cofnąć jednym kliknięciem.', { ok: 'Wyślij bonus' })) return;
    await busy(b, async () => {
      try { const cnt = await rpc('admin_bonus_all', { p_amount: n, p_reason: why }); toast('Bonus ' + fmtN(n) + ' PLN dodany ' + fmtN(cnt) + ' graczom.'); closeModal(); if (onDone) onDone(); }
      catch (x) { bad(dbErr(x)); }
    });
  };
}

/* ======================= OKNO ZARZĄDZANIA GRACZEM ======================= */
const NEEDSQL = 'Brak tabel lub funkcji panelu w bazie. Uruchom w Supabase (SQL Editor) plik admin_panel_setup.sql.';
const sqlMissing = e => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|could not find the table|schema cache/i.test(e.message || ''));
const rpc2 = (n, a) => rpc(n, a).catch(x => { if (isMissingFn(x) || sqlMissing(x)) throw new Error(NEEDSQL); throw x; });
const needSqlBox = (title, err) => notReady(title, NEEDSQL, ['Wklej cały plik admin_panel_setup.sql w Supabase → SQL Editor → Run', 'Następnie odśwież panel'], err);
const KIND = { item: 'Przedmiot', avatar: 'Avatar', background: 'Tło profilu', title: 'Tytuł', badge: 'Odznaka', vip_item: 'Przedmiot VIP' };

async function manage(u0, onChange, focusBalance) {
  if (!u0) return;
  let u = u0, mt = 'over';
  let ext = { ok: false, mute: null, notes: [], err: '' };
  const fetchExt = async () => {
    const [m, n] = await Promise.all([sb.from('user_mutes').select('*').eq('user_id', u0.id).maybeSingle(), sb.from('admin_notes').select('*').eq('user_id', u0.id).order('created_at', { ascending: false }).limit(50)]);
    ext = { ok: !m.error && !n.error, mute: m.data && new Date(m.data.muted_until) > new Date() ? m.data : null, notes: n.data || [], err: ((m.error || n.error) || {}).message || '' };
  };
  const box = openModal('<div class="ax-skel" style="height:60px;margin-bottom:12px"></div>' + skelRows(4), true);
  const fetchDetails = async () => {
    try { u = await rpc('admin_user_details', { p_user: u0.id }); }
    catch (x) { if (isMissingFn(x)) { const { data } = await sb.from('profiles').select('*').eq('id', u0.id).single(); u = data || u; } else throw x; }
    await fetchExt();
  };
  const showErr = m => { const e = qs('#mErr', box); if (e) { e.textContent = m; e.hidden = !m; } };
  const act = async (btn, fn, okMsg) => {
    showErr('');
    await busy(btn, async () => {
      try { await fn(); toast(okMsg); await fetchDetails(); render(); if (onChange) onChange(); }
      catch (x) { const m = dbErr(x); showErr(m); toast(m, 1); }
    });
  };
  const render = () => {
    const self = me && u.id === me.id, isAdm = u.role === 'admin';
    let body = '';
    if (mt === 'over') {
      body =
        '<div class="ax-mgrid">' +
          '<div class="ax-mstat"><span>Saldo</span><b>' + fmtN(u.balance) + ' PLN</b></div>' +
          '<div class="ax-mstat"><span>Gry (W/P)</span><b>' + fmtN(u.games_played) + ' (' + fmtN(u.wins) + '/' + fmtN(u.losses) + ')</b></div>' +
          '<div class="ax-mstat"><span>Zysk w kasynie</span><b>' + fmtN(u.casino_profit) + '</b></div>' +
          '<div class="ax-mstat"><span>Konto od</span><b>' + fdate(u.created_at) + '</b></div>' +
          '<div class="ax-mstat"><span>Ostatnie logowanie</span><b>' + fdate(u.last_sign_in_at) + '</b></div>' +
          '<div class="ax-mstat"><span>ID</span><b class="ax-idv" title="Kliknij, aby skopiować" id="copyId">' + esc(String(u.id).slice(0, 8)) + '…</b></div></div>' +
        '<section class="ax-sec"><h4>💰 Saldo</h4>' +
          '<label>Powód (zapisywany w dzienniku)<input id="mReason" value="Korekta administratora" maxlength="200"></label>' +
          '<div class="ax-row"><label>Dodaj / odejmij (np. 500 lub -200)<input id="mDelta" inputmode="numeric" placeholder="500"></label><button class="ax-btn" id="mApply">Zastosuj</button></div>' +
          '<div class="ax-btns" style="margin-bottom:12px">' + [100, 500, 1000, 5000, -100, -500].map(n => '<button type="button" class="ax-chip-btn" data-d="' + n + '">' + (n > 0 ? '+' : '') + n + '</button>').join('') + '</div>' +
          '<div class="ax-row"><label>Ustaw dokładne saldo<input id="mSet" inputmode="numeric" placeholder="1000"></label><button class="ax-btn ghost" id="mSetBtn">Ustaw</button></div>' +
          '<div class="ax-btns"><button type="button" class="ax-chip-btn" data-s="1000">Wpisz 1000</button><button type="button" class="ax-btn danger sm" id="mReset">Resetuj saldo do 0</button></div></section>' +
        '<section class="ax-sec"><h4>⚙ Konto</h4><div class="ax-btns" style="margin-bottom:12px">' +
          '<button class="ax-btn ghost" id="mVip">' + (u.vip ? 'Odbierz VIP' : '✦ Nadaj VIP') + '</button>' +
          '<button class="ax-btn ghost" id="mRole"' + (self ? ' disabled title="Nie możesz zmienić własnej roli"' : '') + '>' + (isAdm ? 'Odbierz admina' : 'Nadaj admina') + '</button>' +
          '<button class="ax-btn ghost" id="mStats">Resetuj statystyki</button></div>' +
          '<div class="ax-row"><label>Zmień nick (3–16: litery, cyfry, _)<input id="mName" value="' + esc(u.username) + '" maxlength="16"></label><button class="ax-btn ghost" id="mNameBtn">Zmień</button></div></section>';
    } else if (mt === 'hist') {
      body =
        '<section class="ax-sec"><h4>🧾 Historia zmian salda</h4>' + (u.wallet ? (u.wallet.length ? table(['Data', 'Typ', 'Zmiana', 'Saldo po'], u.wallet.map(t => ({ c: [fdate(t.created_at), esc(WREASON[t.reason] || t.reason), '<span class="' + (t.amount >= 0 ? 'win' : 'lose') + '">' + (t.amount >= 0 ? '+' : '') + fmtN(t.amount) + '</span>', fmtN(t.balance_after)] }))) : '<p class="mut">Brak wpisów.</p>') : '<p class="mut">Historia salda niedostępna (brak migracji 012).</p>') + '</section>' +
        '<section class="ax-sec"><h4>🎰 Ostatnie rundy w kasynie</h4>' + (u.rounds && u.rounds.length ? table(['Data', 'Gra', 'Wynik', 'Zysk'], u.rounds.map(r => ({ c: [fdate(r.created_at), esc(r.game_type), r.won ? '<span class="win">wygrana</span>' : '<span class="lose">przegrana</span>', '<span class="' + (r.profit >= 0 ? 'win' : 'lose') + '">' + (r.profit >= 0 ? '+' : '') + fmtN(r.profit) + '</span>'] }))) : '<p class="mut">Brak rund do wyświetlenia.</p>') + '</section>';
    } else if (mt === 'mod') {
      const canMod = !isAdm && !self;
      body =
        '<section class="ax-sec"><h4>⛔ Blokada konta</h4>' + (u.banned && u.ban_reason ? '<div class="ax-warn">Powód blokady: ' + esc(u.ban_reason) + '</div>' : '') +
          (u.banned ? '<button class="ax-btn" id="mBan" data-v="false">Odblokuj konto</button>'
            : '<div class="ax-row"><label>Powód blokady (opcjonalnie)<input id="mBanWhy" maxlength="300" placeholder="np. oszustwo, wulgaryzmy"></label><button class="ax-btn danger" id="mBan" data-v="true"' + (canMod ? '' : ' disabled title="Nie można zablokować administratora"') + '>Zablokuj</button></div>') + '</section>' +
        '<section class="ax-sec"><h4>🔇 Wyciszenie</h4>' + (!ext.ok ? needSqlBox('Wyciszanie', ext.err) :
          ext.mute ? '<div class="ax-warn">Wyciszony do ' + fdate(ext.mute.muted_until) + (ext.mute.reason ? ' · ' + esc(ext.mute.reason) : '') + '</div><button class="ax-btn" id="mUnmute">Zdejmij wyciszenie</button>'
          : '<div class="ax-row"><label>Czas<select id="mMin"><option value="15">15 minut</option><option value="60">1 godzina</option><option value="1440" selected>24 godziny</option><option value="10080">7 dni</option><option value="43200">30 dni</option></select></label><label>Powód (opcjonalnie)<input id="mMuteWhy" maxlength="200"></label><button class="ax-btn" id="mMute"' + (canMod ? '' : ' disabled') + '>Wycisz</button></div>') + '</section>' +
        '<section class="ax-sec"><h4>📝 Notatki administracyjne</h4>' + (!ext.ok ? needSqlBox('Notatki', ext.err) :
          '<label>Nowa notatka (widoczna tylko dla adminów)<textarea id="mNote" maxlength="1000"></textarea></label><button class="ax-btn sm" id="mNoteAdd">Dodaj notatkę</button><div style="margin-top:12px">' +
          (ext.notes.length ? ext.notes.map(n => '<div class="ax-msg"><b>' + esc(n.author_name || 'Admin') + '</b> · <span class="mut">' + fdate(n.created_at) + '</span><br>' + esc(n.body) + '<div style="margin-top:8px"><button class="ax-btn ghost sm" data-nd="' + n.id + '">Usuń</button></div></div>').join('') : '<p class="mut">Brak notatek.</p>') + '</div>') + '</section>';
    } else {
      body = '<div id="mInv"></div>';
    }
    box.innerHTML =
      '<div class="ax-mh"><div class="ax-ucell"><span class="ax-uav big">' + esc(u.avatar || '🦊') + '</span><div><h3>' + esc(u.username) + (isAdm ? ' <span class="ax-badge adm">ADMIN</span>' : '') + (u.vip ? ' <span class="ax-badge vip">✦ VIP</span>' : '') + (u.banned ? ' <span class="ax-badge ban">ZABLOKOWANY</span>' : '') + '</h3>' +
        '<small>' + (u.email ? esc(u.email) + (u.email_confirmed === false ? ' (niepotwierdzony)' : '') : 'e-mail niedostępny (brak migracji 012)') + '</small></div></div><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div>' +
      '<div class="ax-mtabs">' + [['over', 'Przegląd'], ['hist', 'Historia'], ['mod', 'Moderacja'], ['items', 'Ekwipunek']].map(t => '<button data-mt="' + t[0] + '" class="' + (mt === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div id="mErr" class="ax-err" hidden></div>' + body;
    wire();
    if (mt === 'items') invPanel(qs('#mInv', box), u);
    if (focusBalance) { focusBalance = false; const d = qs('#mDelta', box); if (d) d.focus(); }
  };
  const wire = () => {
    qs('#mClose', box).onclick = () => closeModal();
    qa('[data-mt]', box).forEach(b => b.onclick = () => { mt = b.dataset.mt; render(); });
    const on = (id, fn) => { const el = qs(id, box); if (el) el.onclick = fn; };
    const reason = () => (qs('#mReason', box).value || '').trim();
    on('#mMute', e => { const mins = Number(qs('#mMin', box).value); act(e.currentTarget, () => rpc2('admin_mute_user', { p_user: u.id, p_minutes: mins, p_reason: (qs('#mMuteWhy', box).value || '').trim() || null }), 'Użytkownik wyciszony.'); });
    on('#mUnmute', e => act(e.currentTarget, () => rpc2('admin_mute_user', { p_user: u.id, p_minutes: 0, p_reason: null }), 'Wyciszenie zdjęte.'));
    on('#mNoteAdd', e => { const t = (qs('#mNote', box).value || '').trim(); if (!t) return showErr('Wpisz treść notatki.'); act(e.currentTarget, () => rpc2('admin_add_note', { p_user: u.id, p_body: t }), 'Notatka dodana.'); });
    qa('[data-nd]', box).forEach(b => b.onclick = async () => { if (!await ask('Usunąć notatkę?', 'Tej operacji nie można cofnąć.', { danger: true, ok: 'Usuń' })) return; act(b, () => rpc2('admin_delete_note', { p_id: +b.dataset.nd }), 'Notatka usunięta.'); });
    on('#copyId', () => { try { navigator.clipboard.writeText(u.id); toast('ID skopiowane.'); } catch (_) { toast(u.id); } });
    qa('[data-d]', box).forEach(c => c.onclick = () => { qs('#mDelta', box).value = c.dataset.d; qs('#mDelta', box).focus(); });
    qa('[data-s]', box).forEach(c => c.onclick = () => { qs('#mSet', box).value = c.dataset.s; qs('#mSet', box).focus(); });
    on('#mApply', e => {
      const n = parseInt0(qs('#mDelta', box).value);
      if (!Number.isFinite(n) || n === 0) return showErr('Wpisz kwotę jako liczbę całkowitą (np. 500 lub -200).');
      if (reason().length < 3) return showErr('Podaj powód (min. 3 znaki).');
      act(e.currentTarget, () => rpc('admin_adjust_balance', { p_user: u.id, p_amount: n, p_reason: reason() }), 'Saldo zmienione o ' + (n > 0 ? '+' : '') + fmtN(n) + '.');
    });
    on('#mSetBtn', async e => {
      const b = e.currentTarget, n = parseInt0(qs('#mSet', box).value);
      if (!Number.isFinite(n) || n < 0) return showErr('Wpisz docelowe saldo (liczba całkowita, min. 0).');
      if (reason().length < 3) return showErr('Podaj powód (min. 3 znaki).');
      if (!await ask('Ustawić saldo?', 'Ustawić saldo gracza ' + u.username + ' na ' + fmtN(n) + ' PLN?', { ok: 'Ustaw saldo' })) return;
      act(b, () => rpc('admin_set_balance', { p_user: u.id, p_balance: n, p_reason: reason() }), 'Saldo ustawione na ' + fmtN(n) + '.');
    });
    on('#mReset', async e => {
      const b = e.currentTarget;
      if (reason().length < 3) return showErr('Podaj powód (min. 3 znaki).');
      if (!await ask('Zresetować saldo?', 'Saldo gracza ' + u.username + ' zostanie ustawione na 0 PLN.', { danger: true, ok: 'Resetuj saldo' })) return;
      act(b, () => rpc('admin_set_balance', { p_user: u.id, p_balance: 0, p_reason: reason() }), 'Saldo wyzerowane.');
    });
    on('#mVip', e => act(e.currentTarget, () => rpc('admin_set_vip', { p_user: u.id, p_vip: !u.vip }), 'Zmieniono rangę VIP.'));
    on('#mRole', async e => {
      const b = e.currentTarget, to = u.role === 'admin' ? 'user' : 'admin';
      if (!await ask('Zmienić rolę?', (to === 'admin' ? 'Nadać uprawnienia administratora graczowi ' : 'Odebrać uprawnienia administratora graczowi ') + u.username + '?', { danger: true })) return;
      act(b, () => rpc('admin_set_role', { p_user: u.id, p_role: to }), 'Zmieniono rolę.');
    });
    on('#mStats', async e => {
      const b = e.currentTarget;
      if (!await ask('Wyzerować statystyki?', 'Statystyki (gry, wygrane, przegrane, zysk) gracza ' + u.username + ' zostaną wyzerowane. Saldo zostanie bez zmian.', { danger: true, ok: 'Wyzeruj' })) return;
      act(b, () => rpc('admin_reset_stats', { p_user: u.id }), 'Statystyki wyzerowane.');
    });
    on('#mNameBtn', e => {
      const nm = qs('#mName', box).value.trim();
      if (!/^[A-Za-z0-9_]{3,16}$/.test(nm)) return showErr('Nick: 3–16 znaków (litery, cyfry, _).');
      if (nm === u.username) return showErr('To już jest obecny nick.');
      act(e.currentTarget, () => rpc('admin_set_username', { p_user: u.id, p_name: nm }), 'Nick zmieniony.');
    });
    on('#mBan', async e => {
      const b = e.currentTarget, ban = b.dataset.v == 'true';
      if (!await ask(ban ? 'Zablokować konto?' : 'Odblokować konto?', 'Czy na pewno chcesz ' + (ban ? 'zablokować' : 'odblokować') + ' gracza ' + u.username + '?', { danger: ban })) return;
      const why = ban ? ((qs('#mBanWhy', box) || {}).value || '').trim() : null;
      act(b, () => rpc('admin_ban_user', { p_user: u.id, p_banned: ban, p_reason: why }).catch(x => {
        if (dbErr(x) === MIGR) return rpc('admin_set_banned', { p_user: u.id, p_banned: ban });
        throw x;
      }), ban ? 'Konto zablokowane.' : 'Konto odblokowane.');
    });
  };
  try { await fetchDetails(); render(); }
  catch (x) { box.innerHTML = errBox(dbErr(x)) + '<button class="ax-btn ghost" id="mClose">Zamknij</button>'; qs('#mClose', box).onclick = () => closeModal(); }
}

/* ======================= POJEDYNKI ======================= */
async function duels(v) {
  const { data, error } = await sb.from('games').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const ids = [...new Set(data.flatMap(g => [g.creator_id, g.winner_id, g.loser_id].filter(Boolean)))];
  const { data: ps } = ids.length ? await sb.from('profiles').select('id,username').in('id', ids) : { data: [] };
  const nm = Object.fromEntries((ps || []).map(p => [p.id, p.username]));
  const statuses = [...new Set(data.map(g => g.status))];
  const DONE = ['finished', 'cancelled', 'canceled', 'completed', 'expired', 'abandoned'];
  let pg = 0; const per = 15;
  const stake = data.reduce((a, g) => a + Number(g.stake || 0), 0);
  const types = Object.entries(data.reduce((m, g) => (m[g.game_type] = (m[g.game_type] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
  v.innerHTML =
    '<div class="ax-grid">' + statCard('games', 'Pojedynki (ost. 200)', data.length, 'Załadowane rekordy', { i: 0 }) + statCard('games', 'Aktywne / oczekujące', data.filter(g => !DONE.includes(g.status)).length, 'Wg statusu', { i: 1 }) + statCard('econ', 'Suma stawek', stake, 'PLN wirtualne', { i: 2, suf: ' PLN' }) + '</div>' +
    '<div class="ax-grid g2"><section class="ax-card"><div class="ax-toolbar"><label class="ax-f grow">Szukaj (kod, twórca, zwycięzca)<input id="gq" placeholder="Kod pokoju lub nick…"></label><label class="ax-f">Status<select id="gs"><option value="all">Wszystkie</option>' + statuses.map(s => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('') + '</select></label></div><div id="gl"></div></section>' +
    '<section class="ax-card">' + cardHead('ANALITYKA', 'Pojedynki według typu', 'games') + hbars(types) + '</section></div>';
  function closeGame(g) {
    const box = openModal('<div class="ax-mh"><h3>Zamknąć bitwę ' + esc(g.room_code) + '?</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div>' +
      '<p class="mut">' + esc(g.game_type) + ' · stawka ' + fmtN(g.stake) + ' PLN · ' + esc(nm[g.creator_id] || '—') + '</p>' +
      '<div class="ax-btns end"><button class="ax-btn ghost" data-ref="0">Zamknij bez zwrotu</button><button class="ax-btn" data-ref="1">Zamknij i zwróć stawkę</button></div>');
    qs('#mClose', box).onclick = () => closeModal();
    qa('[data-ref]', box).forEach(b => b.onclick = () => busy(b, async () => {
      try {
        const n = await rpc('admin_close_game', { p_id: String(g.id), p_refund: b.dataset.ref === '1' });
        toast('Bitwa zamknięta.' + (n ? ' Zwrócono stawkę (' + n + ').' : ''));
        closeModal(); await duels(v);
      } catch (x) { toast(isMissingFn(x) ? 'Uruchom w Supabase plik battles.sql.' : errMsg(x), 1); }
    }));
  }
  const draw = () => {
    const q = qs('#gq', v).value.trim().toLowerCase(), st = qs('#gs', v).value;
    const list = data.filter(g => (st === 'all' || g.status === st) && (!q || [g.room_code, nm[g.creator_id], nm[g.winner_id]].join(' ').toLowerCase().includes(q)));
    const pages = Math.max(1, Math.ceil(list.length / per)); if (pg >= pages) pg = pages - 1;
    qs('#gl', v).innerHTML = list.length ? table(['Kod', 'Typ', 'Status', 'Stawka', 'Twórca', 'Zwycięzca', 'Start', 'Koniec', 'Akcje'], list.slice(pg * per, pg * per + per).map(g => ({ c: [esc(g.room_code), esc(g.game_type), '<span class="ax-badge">' + esc(g.status) + '</span>', fmtN(g.stake), esc(nm[g.creator_id] || '—'), esc(nm[g.winner_id] || '—'), fdate(g.started_at), fdate(g.finished_at), g.status === 'waiting' ? '<div class="ax-act"><button class="ax-btn danger sm" data-close="' + esc(g.id) + '">Zamknij</button></div>' : ''] }))) + pager(list.length, pg, per) : '<p class="ax-empty">Brak pojedynków spełniających kryteria.</p>';
    wirePager(qs('#gl', v), p => { pg = p; draw(); });
    qa('[data-close]', v).forEach(b => b.onclick = () => closeGame(data.find(g => String(g.id) === b.dataset.close)));
  };
  qs('#gq', v).oninput = () => { pg = 0; draw(); }; qs('#gs', v).onchange = () => { pg = 0; draw(); };
  draw(); animateNums(v);
}

/* ======================= EKONOMIA ======================= */
async function economy(v) {
  const [U, W] = await Promise.all([fetchUsers(''), probe(CFG.wallet)]);
  const rows = U.rows, bal = rows.map(u => Number(u.balance || 0));
  const sum = bal.reduce((a, b) => a + b, 0), avg = rows.length ? sum / rows.length : 0;
  const sorted = [...bal].sort((a, b) => a - b), med = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const buckets = [['0 – 999', 0, 999], ['1 000 – 4 999', 1000, 4999], ['5 000 – 19 999', 5000, 19999], ['20 000 – 99 999', 20000, 99999], ['100 000+', 100000, Infinity]].map(b => [b[0], bal.filter(x => x >= b[1] && x <= b[2]).length]);
  const rich = [...rows].sort((a, b) => Number(b.balance) - Number(a.balance)).slice(0, 8);
  const part = rows.length >= USER_LIMIT ? ' (z ' + USER_LIMIT + ' kont)' : '';
  v.innerHTML =
    '<div class="ax-toolbar"><div class="ax-tools"><button class="ax-btn" id="eBonus">🎁 Bonus dla wszystkich</button></div></div>' +
    '<div class="ax-grid ax-g4">' + statCard('wallet', 'Łączna ilość PLN', sum, 'Wirtualna waluta' + part, { i: 0, suf: ' PLN' }) + statCard('econ', 'Średnie saldo', avg, 'Na konto', { i: 1, suf: ' PLN' }) + statCard('rank', 'Mediana salda', med, 'Typowy gracz', { i: 2, suf: ' PLN' }) + statCard('vip', 'Saldo kont VIP', rows.filter(u => u.vip).reduce((a, u) => a + Number(u.balance || 0), 0), 'Suma sald VIP', { i: 3, suf: ' PLN' }) + '</div>' +
    '<div class="ax-grid g2"><section class="ax-card">' + cardHead('ROZKŁAD', 'Rozkład sald graczy', 'econ') + hbars(buckets) + '</section>' +
    '<section class="ax-card">' + cardHead('TOP', 'Najbogatsi gracze', 'rank') + '<div class="ax-list">' + rich.map((u, i) => '<div class="ax-li"><span class="ax-rank r' + (i + 1) + '">' + (i + 1) + '</span><div><b>' + esc(u.username) + '</b><small>' + (u.vip ? 'VIP' : 'gracz') + '</small></div><span class="r"><b>' + fmtN(u.balance) + '</b> PLN</span></div>').join('') + '</div></section></div>' +
    '<section class="ax-card">' + cardHead('HISTORIA', 'Historia transakcji', 'log', 'Ostatnie 100 wpisów z tabeli „' + esc(CFG.wallet || '-') + '"') + (W.ok ? genericTable(W.rows) : notReady('Globalna historia transakcji', 'Nie udało się odczytać tabeli transakcji. Historia salda pojedynczego gracza jest dostępna w jego profilu (Użytkownicy → Zarządzaj → Historia).', ['Ustaw poprawną nazwę tabeli w CFG.wallet', 'Polityka RLS pozwalająca adminowi odczyt (SELECT)'], W.err)) + '</section>' +
    '<div class="ax-warn" style="margin-top:16px">ASTRA używa wyłącznie wirtualnej waluty platformy. Panel nie obsługuje prawdziwych wpłat ani wypłat.</div>';
  qs('#eBonus', v).onclick = () => bonusAll(() => economy(v));
  animateNums(v);
}

/* ======================= VIP ======================= */
async function vip(v) {
  let rows = []; let q = '';
  v.innerHTML = '<div id="vs" class="ax-chips"></div><div class="ax-grid g2"><section class="ax-card">' + cardHead('RANGA', 'Gracze VIP', 'vip') + '<div id="vl">' + skelRows(4) + '</div></section>' +
    '<section class="ax-card">' + cardHead('NADAJ', 'Nadaj VIP graczowi', 'plus') + '<label class="ax-f">Szukaj gracza (nick, e-mail, ID)<input id="vq" autocomplete="off" placeholder="Zacznij pisać…"></label><div id="vr" class="ax-list" style="margin-top:10px"></div></section></div>';
  const toggle = (id, on) => async b => busy(b, async () => { try { await rpc('admin_set_vip', { p_user: id, p_vip: on }); toast(on ? 'Nadano VIP.' : 'Odebrano VIP.'); await load(); } catch (x) { toast(dbErr(x), 1); } });
  const draw = () => {
    const vips = rows.filter(u => u.vip);
    qs('#vs', v).innerHTML = '<span class="ax-chip">VIP: <b>' + fmtN(vips.length) + '</b></span><span class="ax-chip">Konta: <b>' + fmtN(rows.length) + '</b></span><span class="ax-chip">Udział VIP: <b>' + (rows.length ? Math.round(vips.length / rows.length * 100) : 0) + '%</b></span>';
    qs('#vl', v).innerHTML = vips.length ? table(['Gracz', 'Saldo', 'Gry', 'Akcje'], vips.map(u => ({ c: [userCell(u), fmtN(u.balance), fmtN(u.games_played), '<div class="ax-act"><button class="ax-btn ghost sm" data-rm="' + esc(u.id) + '">Odbierz VIP</button></div>'] }))) : '<p class="ax-empty">Brak graczy z rangą VIP.</p>';
    qa('[data-rm]', v).forEach(b => b.onclick = async () => { if (await ask('Odebrać VIP?', 'Gracz straci rangę VIP.', { danger: true, ok: 'Odbierz' })) toggle(b.dataset.rm, false)(b); });
    const cand = rows.filter(u => !u.vip && (!q || (u.username + ' ' + (u.email || '') + ' ' + u.id).toLowerCase().includes(q))).slice(0, 8);
    qs('#vr', v).innerHTML = cand.length ? cand.map(u => '<div class="ax-li"><span class="ax-uav">' + esc(u.avatar || '🦊') + '</span><div><b>' + esc(u.username) + '</b><small>' + fmtN(u.balance) + ' PLN</small></div><button class="ax-btn sm" data-add="' + esc(u.id) + '">✦ Nadaj</button></div>').join('') : '<p class="ax-empty">Brak wyników.</p>';
    qa('[data-add]', v).forEach(b => b.onclick = () => toggle(b.dataset.add, true)(b));
  };
  const load = async () => { try { rows = (await fetchUsers('')).rows; } catch (x) { toast(errMsg(x), 1); return; } draw(); };
  qs('#vq', v).oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
  await load();
}

/* ======================= SKLEP / EKWIPUNEK / ODZNAKI ======================= */
async function catalogLoad() {
  const { data, error } = await sb.from('catalog_items').select('*').order('id', { ascending: false }).limit(500);
  if (error) throw error;
  return data || [];
}
const chk = (id, label, on) => '<label class="ax-chk"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + label + '</label>';

function itemForm(it, kinds, done) {
  const box = openModal('<div class="ax-mh"><h3>' + (it ? 'Edytuj element' : 'Dodaj element') + '</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div><div id="mErr" class="ax-err" hidden></div>' +
    '<label>Typ<select id="fK">' + kinds.map(k => '<option value="' + k + '"' + (it && it.kind === k ? ' selected' : '') + '>' + KIND[k] + '</option>').join('') + '</select></label>' +
    '<label>Nazwa<input id="fN" maxlength="60" value="' + esc(it ? it.name : '') + '"></label>' +
    '<div class="ax-row"><label>Emoji<input id="fE" maxlength="4" value="' + esc(it ? it.emoji : '🎁') + '"></label><label>Cena (PLN)<input id="fP" inputmode="numeric" value="' + (it ? Number(it.price) : 0) + '"></label></div>' +
    '<label>Opis<textarea id="fD" maxlength="200">' + esc(it ? it.description : '') + '</textarea></label>' +
    '<div class="ax-btns" style="margin-bottom:14px">' + chk('fV', 'Tylko dla VIP', it && it.vip_only) + chk('fS', 'W sprzedaży', it ? it.for_sale : true) + chk('fA', 'Aktywny', it ? it.active : true) + '</div>' +
    '<div class="ax-btns end"><button class="ax-btn ghost" id="fC">Anuluj</button><button class="ax-btn" id="fOk">Zapisz</button></div>');
  qs('#mClose', box).onclick = qs('#fC', box).onclick = () => closeModal();
  qs('#fOk', box).onclick = e => {
    const err = qs('#mErr', box), bad = m => { err.textContent = m; err.hidden = false; };
    const name = qs('#fN', box).value.trim(), price = parseInt0(qs('#fP', box).value);
    if (!name) return bad('Podaj nazwę.');
    if (!Number.isFinite(price) || price < 0) return bad('Cena musi być liczbą całkowitą ≥ 0.');
    busy(e.currentTarget, async () => {
      try {
        await rpc2('admin_item_save', { p_id: it ? it.id : null, p_kind: qs('#fK', box).value, p_name: name, p_emoji: qs('#fE', box).value.trim(), p_description: qs('#fD', box).value.trim(), p_price: price, p_vip_only: qs('#fV', box).checked, p_for_sale: qs('#fS', box).checked, p_active: qs('#fA', box).checked });
        toast('Zapisano.'); closeModal(); done();
      } catch (x) { bad(dbErr(x)); }
    });
  };
}

function crateForm(c, done) {
  const box = openModal('<div class="ax-mh"><h3>' + (c ? 'Edytuj skrzynkę' : 'Dodaj skrzynkę') + '</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div><div id="mErr" class="ax-err" hidden></div>' +
    '<label>Nazwa<input id="cN" maxlength="60" value="' + esc(c ? c.name : '') + '"></label>' +
    '<div class="ax-row"><label>Emoji<input id="cE" maxlength="4" value="' + esc(c ? c.emoji : '📦') + '"></label><label>Cena (PLN)<input id="cP" inputmode="numeric" value="' + (c ? Number(c.price) : 0) + '"></label></div>' +
    '<div class="ax-btns" style="margin-bottom:14px">' + chk('cA', 'Aktywna', c ? c.active : true) + '</div>' +
    '<div class="ax-btns end"><button class="ax-btn ghost" id="cC">Anuluj</button><button class="ax-btn" id="cOk">Zapisz</button></div>');
  qs('#mClose', box).onclick = qs('#cC', box).onclick = () => closeModal();
  qs('#cOk', box).onclick = e => {
    const err = qs('#mErr', box), bad = m => { err.textContent = m; err.hidden = false; };
    const name = qs('#cN', box).value.trim(), price = parseInt0(qs('#cP', box).value);
    if (!name) return bad('Podaj nazwę.');
    if (!Number.isFinite(price) || price < 0) return bad('Cena musi być liczbą całkowitą ≥ 0.');
    busy(e.currentTarget, async () => {
      try { await rpc2('admin_crate_save', { p_id: c ? c.id : null, p_name: name, p_emoji: qs('#cE', box).value.trim(), p_price: price, p_active: qs('#cA', box).checked }); toast('Zapisano.'); closeModal(); done(); }
      catch (x) { bad(dbErr(x)); }
    });
  };
}

async function itemsManager(v, o) {
  let items;
  try { items = await catalogLoad(); } catch (x) { v.innerHTML = needSqlBox(o.title, errMsg(x)); return; }
  let crates = null, rewards = [];
  if (o.crates) {
    const [c, r] = await Promise.all([sb.from('crates').select('*').order('id', { ascending: false }), sb.from('crate_rewards').select('*').order('id')]);
    if (!c.error && !r.error) { crates = c.data || []; rewards = r.data || []; }
  }
  const pool = items.filter(i => o.kinds.includes(i.kind));
  const reload = () => itemsManager(v, o);
  v.innerHTML =
    '<div class="ax-chips"><span class="ax-chip">Elementy: <b>' + pool.length + '</b></span><span class="ax-chip">Aktywne: <b>' + pool.filter(i => i.active).length + '</b></span><span class="ax-chip">Tylko VIP: <b>' + pool.filter(i => i.vip_only).length + '</b></span>' + (o.note ? '<span class="ax-chip">' + o.note + '</span>' : '') + '</div>' +
    '<div class="ax-toolbar"><label class="ax-f grow">⌕ Szukaj<input id="iq" placeholder="Nazwa lub opis…"></label><label class="ax-f">Typ<select id="ik"><option value="all">Wszystkie</option>' + o.kinds.map(k => '<option value="' + k + '">' + KIND[k] + '</option>').join('') + '</select></label><div class="ax-tools"><button class="ax-btn" id="iAdd">+ Dodaj</button></div></div>' +
    '<section class="ax-card" style="margin-bottom:16px"><div id="il"></div></section>' + (o.crates ? '<section class="ax-card" id="cs"></section>' : '');
  const draw = () => {
    const q = qs('#iq', v).value.trim().toLowerCase(), k = qs('#ik', v).value;
    const list = pool.filter(i => (k === 'all' || i.kind === k) && (!q || (i.name + ' ' + i.description).toLowerCase().includes(q)));
    qs('#il', v).innerHTML = list.length ? table(['Element', 'Typ', 'Cena', 'Flagi', 'Akcje'], list.map(i => ({ c: [
      '<div class="ax-ucell"><span class="ax-uav">' + esc(i.emoji) + '</span><div><b>' + esc(i.name) + '</b><small>' + esc(i.description || '') + '</small></div></div>', esc(KIND[i.kind] || i.kind), fmtN(i.price) + ' PLN',
      (i.vip_only ? '<span class="ax-badge vip">VIP</span> ' : '') + (i.for_sale ? '<span class="ax-badge ok">W SPRZEDAŻY</span> ' : '') + (i.active ? '' : '<span class="ax-badge ban">WYŁĄCZONY</span>'),
      '<div class="ax-act"><button class="ax-btn ghost sm" data-ie="' + i.id + '">Edytuj</button><button class="ax-btn danger sm" data-idl="' + i.id + '">Usuń</button></div>'] }))) : '<p class="ax-empty">Brak elementów. Dodaj pierwszy przyciskiem „+ Dodaj”.</p>';
    const find = id => items.find(i => String(i.id) === String(id));
    qa('[data-ie]', v).forEach(b => b.onclick = () => itemForm(find(b.dataset.ie), o.kinds, reload));
    qa('[data-idl]', v).forEach(b => b.onclick = async () => {
      const it = find(b.dataset.idl);
      if (!await ask('Usunąć element?', '„' + it.name + '” zniknie z katalogu i z ekwipunków graczy.', { danger: true, ok: 'Usuń' })) return;
      busy(b, async () => { try { await rpc2('admin_item_delete', { p_id: it.id }); toast('Usunięto.'); await reload(); } catch (x) { toast(dbErr(x), 1); } });
    });
  };
  qs('#iq', v).oninput = draw; qs('#ik', v).onchange = draw;
  qs('#iAdd', v).onclick = () => itemForm(null, o.kinds, reload);
  draw();

  const rewardsModal = crate => {
    const box = openModal('<div class="ax-skel" style="height:80px"></div>', true);
    const render = () => {
      const rs = rewards.filter(r => r.crate_id === crate.id), tw = rs.reduce((a, r) => a + r.weight, 0) || 1;
      const nameOf = r => { const it = items.find(i => i.id === r.item_id); return (it ? esc(it.emoji) + ' ' + esc(it.name) : '') + (r.pln_amount ? (it ? ' + ' : '') + fmtN(r.pln_amount) + ' PLN' : ''); };
      box.innerHTML = '<div class="ax-mh"><h3>' + esc(crate.emoji) + ' ' + esc(crate.name) + ' – nagrody</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div><div id="mErr" class="ax-err" hidden></div>' +
        (rs.length ? table(['Nagroda', 'Waga', 'Szansa', ''], rs.map(r => ({ c: [nameOf(r), fmtN(r.weight), (r.weight / tw * 100).toFixed(1) + '%', '<button class="ax-btn danger sm" data-rd="' + r.id + '">Usuń</button>'] }))) : '<p class="ax-empty">Ta skrzynka nie ma jeszcze nagród.</p>') +
        '<section class="ax-sec" style="margin-top:14px"><h4>Dodaj nagrodę</h4><label>Przedmiot (opcjonalnie)<select id="rI"><option value="">— brak (tylko PLN) —</option>' + items.map(i => '<option value="' + i.id + '">' + esc(i.emoji) + ' ' + esc(i.name) + '</option>').join('') + '</select></label>' +
        '<div class="ax-row"><label>PLN (opcjonalnie)<input id="rP" inputmode="numeric" value="0"></label><label>Waga (≥ 1)<input id="rW" inputmode="numeric" value="10"></label><button class="ax-btn" id="rAdd">Dodaj</button></div></section>';
      const err = m => { const e = qs('#mErr', box); e.textContent = m; e.hidden = !m; };
      const refetch = async () => { const rr = await sb.from('crate_rewards').select('*').order('id'); if (!rr.error) rewards = rr.data || []; render(); drawCrates(); };
      qs('#mClose', box).onclick = () => closeModal();
      qs('#rAdd', box).onclick = e => {
        const pln = parseInt0(qs('#rP', box).value), w = parseInt0(qs('#rW', box).value), it = qs('#rI', box).value;
        if (!Number.isFinite(w) || w < 1) return err('Waga musi być liczbą ≥ 1.');
        if (!Number.isFinite(pln) || pln < 0) return err('Kwota PLN musi być liczbą ≥ 0.');
        if (!it && pln <= 0) return err('Wybierz przedmiot lub podaj kwotę PLN.');
        busy(e.currentTarget, async () => { try { await rpc2('admin_reward_save', { p_id: null, p_crate_id: crate.id, p_item_id: it ? +it : null, p_pln: pln, p_weight: w }); toast('Nagroda dodana.'); await refetch(); } catch (x) { err(dbErr(x)); } });
      };
      qa('[data-rd]', box).forEach(b => b.onclick = async () => {
        if (!await ask('Usunąć nagrodę?', 'Nagroda zostanie usunięta ze skrzynki.', { danger: true, ok: 'Usuń' })) return;
        busy(b, async () => { try { await rpc2('admin_reward_delete', { p_id: +b.dataset.rd }); toast('Usunięto.'); await refetch(); } catch (x) { err(dbErr(x)); } });
      });
    };
    render();
  };
  function drawCrates() {
    const el = qs('#cs', v); if (!el) return;
    el.innerHTML = cardHead('SKRZYNKI', 'Skrzynki i nagrody', 'shop', 'Szansa nagrody = jej waga / suma wag skrzynki') + '<div class="ax-toolbar"><div class="ax-tools"><button class="ax-btn sm" id="cAdd">+ Skrzynka</button></div></div>' +
      (crates === null ? needSqlBox('Skrzynki') : crates.length ? table(['Skrzynka', 'Cena', 'Nagrody', 'Status', 'Akcje'], crates.map(c => ({ c: [
        '<div class="ax-ucell"><span class="ax-uav">' + esc(c.emoji) + '</span><b>' + esc(c.name) + '</b></div>', fmtN(c.price) + ' PLN', fmtN(rewards.filter(r => r.crate_id === c.id).length),
        c.active ? '<span class="ax-badge ok">AKTYWNA</span>' : '<span class="ax-badge ban">WYŁĄCZONA</span>',
        '<div class="ax-act"><button class="ax-btn sm" data-cr="' + c.id + '">Nagrody</button><button class="ax-btn ghost sm" data-ce="' + c.id + '">Edytuj</button><button class="ax-btn danger sm" data-cd="' + c.id + '">Usuń</button></div>'] }))) : '<p class="ax-empty">Brak skrzynek.</p>');
    const find = id => crates.find(c => String(c.id) === String(id));
    const add = qs('#cAdd', el); if (add) add.onclick = () => crateForm(null, reload);
    qa('[data-cr]', el).forEach(b => b.onclick = () => rewardsModal(find(b.dataset.cr)));
    qa('[data-ce]', el).forEach(b => b.onclick = () => crateForm(find(b.dataset.ce), reload));
    qa('[data-cd]', el).forEach(b => b.onclick = async () => {
      const c = find(b.dataset.cd);
      if (!await ask('Usunąć skrzynkę?', '„' + c.name + '” zostanie usunięta razem z nagrodami.', { danger: true, ok: 'Usuń' })) return;
      busy(b, async () => { try { await rpc2('admin_crate_delete', { p_id: c.id }); toast('Usunięto.'); await reload(); } catch (x) { toast(dbErr(x), 1); } });
    });
  }
  drawCrates();
}

/* ===== PODMIEŃ w admin.js: całą funkcję invPanel oraz całą funkcję inventory =====
   (obie są w sekcji "SKLEP / EKWIPUNEK / ODZNAKI"). Resztę zostaw bez zmian. */

const INVSQL = 'Brak funkcji ekwipunku w bazie. Uruchom w Supabase (SQL Editor) plik admin_inventory.sql.';
const SKIND = { frame: 'Ramka', bg: 'Tło', title: 'Tytuł' };
const SRAR = { common: 'ZWYKŁY', rare: 'RZADKI', epic: 'EPICKI', legendary: 'LEGENDARNY' };
const skind = k => SKIND[k] || k || '—';
const srar = r => SRAR[r] || String(r || '').toUpperCase();
const invErr = x => isMissingFn(x) ? INVSQL : errMsg(x);

async function invPanel(el, u) {
  el.innerHTML = skelRows(3);
  let catalog, owned, equipped;
  try {
    const [c, o] = await Promise.all([
      sb.from('shop_items').select('id,kind,name,emoji,rarity,sort').order('kind').order('sort'),
      rpc('admin_user_items', { p_user: u.id })
    ]);
    if (c.error) throw c.error;
    catalog = c.data || [];
    owned = new Set((o && o.items) || []);
    equipped = (o && o.equipped) || {};
  } catch (x) {
    el.innerHTML = notReady('Ekwipunek', isMissingFn(x) ? INVSQL : 'Nie udało się wczytać ekwipunku.', isMissingFn(x) ? ['Wklej plik admin_inventory.sql w Supabase → SQL Editor → Run', 'Następnie odśwież panel'] : null, isMissingFn(x) ? '' : errMsg(x));
    return;
  }
  const byId = Object.fromEntries(catalog.map(i => [i.id, i]));
  const isEq = id => Object.values(equipped).includes(id);
  const have = catalog.filter(i => owned.has(i.id));
  const orphans = [...owned].filter(id => !byId[id]);
  const rows = have.map(i => ({ id: i.id, emoji: i.emoji, name: i.name, kind: i.kind, rarity: i.rarity }))
    .concat(orphans.map(id => ({ id, emoji: '❔', name: id, kind: '', rarity: '' })));
  const missing = catalog.filter(i => !owned.has(i.id));
  const kinds = [...new Set(missing.map(i => i.kind))];

  el.innerHTML =
    '<section class="ax-sec"><h4>🎒 Ekwipunek: ' + esc(u.username) + ' <span class="ax-badge">Kolekcja ' + have.length + ' / ' + catalog.length + '</span></h4>' +
    (rows.length ? table(['Element', 'Typ', 'Rzadkość', 'Status', 'Akcje'], rows.map(r => ({ c: [
      esc(r.emoji || '') + ' <b>' + esc(r.name) + '</b>', esc(skind(r.kind)), '<span class="ax-badge">' + esc(srar(r.rarity)) + '</span>',
      isEq(r.id) ? '<span class="ax-badge ok">ZAŁOŻONY</span>' : '<span class="mut">w ekwipunku</span>',
      '<div class="ax-act"><button class="ax-btn danger sm" data-rv="' + esc(r.id) + '">Odbierz</button></div>'] }))) : '<p class="mut">Ekwipunek jest pusty.</p>') + '</section>' +
    '<section class="ax-sec"><h4>Nadaj przedmiot</h4>' + (missing.length ?
      '<div class="ax-row"><label>Przedmiot<select id="gI">' + kinds.map(k => '<optgroup label="' + esc(skind(k)) + '">' + missing.filter(i => i.kind === k).map(i => '<option value="' + esc(i.id) + '">' + esc(i.emoji || '') + ' ' + esc(i.name) + ' · ' + esc(srar(i.rarity)) + '</option>').join('') + '</optgroup>').join('') + '</select></label><button class="ax-btn" id="gGo">Nadaj</button></div>'
      : '<p class="mut">Gracz ma już wszystkie przedmioty ze sklepu.</p>') + '</section>';

  const go2 = qs('#gGo', el);
  if (go2) go2.onclick = e => busy(e.currentTarget, async () => {
    try { await rpc('admin_grant_shop_item', { p_user: u.id, p_item: qs('#gI', el).value }); toast('Nadano przedmiot.'); await invPanel(el, u); }
    catch (x) { toast(invErr(x), 1); }
  });
  qa('[data-rv]', el).forEach(b => b.onclick = async () => {
    const it = byId[b.dataset.rv];
    if (!await ask('Odebrać przedmiot?', '„' + (it ? it.name : b.dataset.rv) + '” zostanie zabrany graczowi ' + u.username + (isEq(b.dataset.rv) ? ' (jest teraz założony – zostanie zdjęty).' : '.'), { danger: true, ok: 'Odbierz' })) return;
    busy(b, async () => {
      try { await rpc('admin_revoke_shop_item', { p_user: u.id, p_item: b.dataset.rv }); toast('Odebrano.'); await invPanel(el, u); }
      catch (x) { toast(invErr(x), 1); }
    });
  });
}

async function inventory(v) {
  const p = await sb.from('shop_items').select('id', { count: 'exact', head: true });
  if (p.error) { v.innerHTML = notReady('Ekwipunek graczy', 'Nie udało się odczytać katalogu sklepu (shop_items).', null, p.error.message); return; }
  v.innerHTML = '<div class="ax-grid g2"><section class="ax-card">' + cardHead('GRACZ', 'Wybierz gracza', 'users') + '<label class="ax-f">Szukaj (nick, e-mail, ID)<input id="iu" autocomplete="off" placeholder="Zacznij pisać…"></label><div id="ir" class="ax-list" style="margin-top:10px"></div></section>' +
    '<div class="ax-card" id="ip"><p class="ax-empty">Wybierz gracza z listy, aby zobaczyć i zmienić jego ekwipunek.</p></div></div>';
  let timer, found = [];
  const search = async () => {
    try { found = (await fetchUsers(qs('#iu', v).value.trim())).rows.slice(0, 8); } catch (x) { toast(errMsg(x), 1); return; }
    qs('#ir', v).innerHTML = found.length ? found.map(u => '<button class="ax-li" style="background:none;border:0;border-bottom:1px solid rgba(148,163,184,.1);cursor:pointer;color:inherit;text-align:left;width:100%" data-pick="' + esc(u.id) + '"><span class="ax-uav">' + esc(u.avatar || '🦊') + '</span><div><b>' + esc(u.username) + '</b><small>' + fmtN(u.balance) + ' PLN</small></div><span>→</span></button>').join('') : '<p class="ax-empty">Brak wyników.</p>';
    qa('[data-pick]', v).forEach(b => b.onclick = () => { invPanel(qs('#ip', v), found.find(u => u.id === b.dataset.pick)); const ip = qs('#ip', v); if (ip && window.innerWidth <= 900) ip.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  };
  qs('#iu', v).oninput = () => { clearTimeout(timer); timer = setTimeout(search, 300); };
  await search();
}
const shop = v => itemsManager(v, { title: 'Sklep i skrzynki', kinds: ['item', 'avatar', 'background', 'vip_item'], crates: true, note: 'Sklep: ceny, avatary, tła, przedmioty VIP' });
const badges = v => itemsManager(v, { title: 'Odznaki i tytuły', kinds: ['badge', 'title'], note: 'Nadawanie: zakładka Ekwipunek lub profil gracza' });
/* ======================= RANKINGI ======================= */
async function rankings(v) {
  const { rows } = await fetchUsers('');
  const top = (arr, fmt) => '<div class="ax-list">' + (arr.length ? arr.slice(0, 10).map((u, i) => '<div class="ax-li"><span class="ax-rank r' + (i + 1) + '">' + (i + 1) + '</span><div><b>' + esc(u.username) + '</b></div><span class="r"><b>' + fmt(u) + '</b></span></div>').join('') : '<p class="ax-empty">Brak danych.</p>') + '</div>';
  const by = f => [...rows].sort((a, b) => f(b) - f(a));
  const wr = u => Number(u.games_played) >= 5 ? Number(u.wins) / Number(u.games_played) : -1;
  v.innerHTML = (rows.length >= USER_LIMIT ? '<div class="ax-warn">Rankingi liczone z pierwszych ' + USER_LIMIT + ' kont zwróconych przez bazę.</div>' : '') +
    '<div class="ax-grid g3">' +
    '<section class="ax-card">' + cardHead('SALDO', 'Najwyższe salda', 'wallet') + top(by(u => Number(u.balance || 0)), u => fmtN(u.balance) + ' PLN') + '</section>' +
    '<section class="ax-card">' + cardHead('GRY', 'Najwięcej rozegranych gier', 'games') + top(by(u => Number(u.games_played || 0)), u => fmtN(u.games_played)) + '</section>' +
    '<section class="ax-card">' + cardHead('WYGRANE', 'Najwięcej wygranych', 'rank') + top(by(u => Number(u.wins || 0)), u => fmtN(u.wins)) + '</section>' +
    '<section class="ax-card">' + cardHead('SKUTECZNOŚĆ', 'Współczynnik wygranych (min. 5 gier)', 'rank') + top(by(wr).filter(u => wr(u) >= 0), u => Math.round(wr(u) * 100) + '%') + '</section>' +
    '</div>';
}

/* ======================= ZGŁOSZENIA ======================= */
async function reports(v) {
  const { data, error } = await sb.from('reports').select('*,profiles(username),report_messages(*)').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  const open = data.filter(r => r.status === 'new' || r.status === 'in_progress').length;
  v.innerHTML = '<div class="ax-chips"><span class="ax-chip">Wszystkie: <b>' + data.length + '</b></span><span class="ax-chip">Otwarte: <b>' + open + '</b></span><span class="ax-chip">Rozwiązane: <b>' + data.filter(r => r.status === 'resolved').length + '</b></span></div>' +
    '<div class="ax-toolbar"><label class="ax-f grow">⌕ Szukaj zgłoszenia<input id="reportSearch" placeholder="Numer, nick lub tytuł…"></label><label class="ax-f">Filtr statusu<select id="reportFilter"><option value="all">Wszystkie statusy</option><option value="new">Nowe</option><option value="in_progress">W trakcie</option><option value="resolved">Rozwiązane</option><option value="rejected">Odrzucone</option></select></label><span class="ax-chip" id="reportCount"></span></div><div id="reportList">' +
    (data.length ? data.map(r => {
      const msgs = [...(r.report_messages || [])].sort((a, b) => a.id - b.id).map(m => '<div class="ax-msg ' + (m.is_admin ? 'adm' : '') + '"><b>' + (m.is_admin ? 'Admin' : 'Gracz') + ':</b> ' + esc(m.body) + '</div>').join('');
      const claim = r.status === 'new' ? '<button class="ax-btn sm" data-claim="' + r.id + '">Przejmij · W TRAKCIE</button>' : '';
      return '<article class="ax-card ax-ticket" data-ticket="' + r.id + '"><div class="ax-th"><div><span class="ax-badge s-' + esc(r.status) + '">' + esc(STL[r.status] || r.status) + '</span> <b>#' + r.id + ' ' + esc(r.title) + '</b><div class="mut" style="font-size:13px;margin-top:4px">' + esc(r.profiles && r.profiles.username) + ' · ' + esc(r.category) + ' · ' + esc(r.priority) + ' · ' + fdate(r.created_at) + '</div></div>' + claim + '</div>' +
        '<div class="ax-msg">' + esc(r.description) + '</div><div>' + msgs + '</div>' +
        '<label class="ax-f" style="margin-top:10px">Odpowiedź do gracza<textarea data-reply="' + r.id + '" placeholder="Napisz odpowiedź… (nie musisz zmieniać statusu osobno)" maxlength="2000"></textarea></label><div class="ax-btns" style="margin-top:8px"><button class="ax-btn sm" data-send="' + r.id + '">Wyślij odpowiedź</button></div>' +
        '<div class="ax-tact"><span class="mut">Zmień status:</span>' + Object.entries(STL).map(([k, l]) => '<button class="ax-btn ghost sm" data-status="' + r.id + '|' + k + '"' + (r.status === k ? ' disabled' : '') + '>' + l + '</button>').join('') + '<button class="ax-btn danger sm" data-delete="' + r.id + '" style="margin-left:auto">Usuń zgłoszenie</button></div>' +
        '</article>';
    }).join('') : '<div class="ax-card"><p class="ax-empty">Brak zgłoszeń.</p></div>') + '</div>';
  const filt = () => {
    const q = (qs('#reportSearch', v).value || '').trim().toLowerCase(), st = qs('#reportFilter', v).value || 'all'; let shown = 0;
    qa('[data-ticket]', v).forEach(card => {
      const row = data.find(r => String(r.id) === card.dataset.ticket);
      const hay = [row && row.id, row && row.title, row && row.description, row && row.profiles && row.profiles.username].join(' ').toLowerCase();
      const ok = (st === 'all' || (row && row.status === st)) && (!q || hay.includes(q)); card.hidden = !ok; if (ok) shown++;
    });
    qs('#reportCount', v).textContent = shown + ' / ' + data.length + ' zgłoszeń';
  };
  qs('#reportSearch', v).oninput = filt; qs('#reportFilter', v).onchange = filt; filt();
  const reload = () => reports(v);
  const run = (b, fn, ok) => busy(b, async () => { try { await fn(); toast(ok); await reload(); } catch (x) { toast(errMsg(x), 1); } });
  qa('[data-claim]', v).forEach(b => b.onclick = () => run(b, () => rpc('admin_set_report', { p_id: +b.dataset.claim, p_status: 'in_progress', p_reply: null }), 'Zgłoszenie przejęte. Status: W TRAKCIE.'));
  qa('[data-send]', v).forEach(b => b.onclick = () => {
    const id = +b.dataset.send, reply = qs('[data-reply="' + id + '"]', v).value.trim();
    if (!reply) return toast('Wpisz treść odpowiedzi.', 1);
    const t = data.find(x => x.id === id), next = t && t.status === 'new' ? 'in_progress' : (t ? t.status : 'in_progress');
    run(b, () => rpc('admin_set_report', { p_id: id, p_status: next, p_reply: reply }), 'Odpowiedź wysłana.');
  });
  qa('[data-status]', v).forEach(b => b.onclick = () => { const [id, st] = b.dataset.status.split('|'); run(b, () => rpc('admin_set_report', { p_id: +id, p_status: st, p_reply: null }), 'Status zgłoszenia zmieniony.'); });
  qa('[data-delete]', v).forEach(b => b.onclick = async () => {
    const id = +b.dataset.delete;
    if (!await ask('Usunąć zgłoszenie?', 'Zgłoszenie #' + id + ' zostanie usunięte wraz z całą rozmową.', { danger: true, ok: 'Usuń' })) return;
    run(b, () => rpc('admin_delete_report', { p_id: id }), 'Zgłoszenie usunięte.');
  });
}

/* ======================= MODERACJA ======================= */
async function moderation(v) {
  const [U, L, M, N] = await Promise.all([
    fetchUsers(''),
    sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(300),
    sb.from('user_mutes').select('*').order('created_at', { ascending: false }),
    sb.from('admin_notes').select('*').order('created_at', { ascending: false }).limit(30)
  ]);
  const nm = Object.fromEntries(U.rows.map(u => [u.id, u.username]));
  const who = id => esc(nm[id] || String(id).slice(0, 8) + '…');
  const banned = U.rows.filter(u => u.banned);
  const pen = L.error ? null : (L.data || []).filter(l => /ban|mute|warn|kick/i.test(l.action || '')).slice(0, 30);
  const mutes = M.error ? null : (M.data || []).filter(m => new Date(m.muted_until) > new Date());
  const notes = N.error ? null : (N.data || []);
  v.innerHTML =
    '<div class="ax-grid">' + statCard('mod', 'Zablokowani', banned.length, 'Aktywne blokady', { i: 0 }) + statCard('mod', 'Wyciszeni', mutes ? mutes.length : null, 'Aktywne wyciszenia', { i: 1 }) + statCard('log', 'Kary w dzienniku', pen ? pen.length : null, 'Ostatnie wpisy', { i: 2 }) + statCard('report', 'Notatki adminów', notes ? notes.length : null, 'Ostatnie 30', { i: 3 }) + '</div>' +
    '<section class="ax-card" style="margin-bottom:16px">' + cardHead('BLOKADY', 'Zbanowani użytkownicy', 'mod') + (banned.length ? table(['Gracz', 'Powód', 'Saldo', 'Akcje'], banned.map(u => ({ c: [userCell(u), esc(u.ban_reason || '—'), fmtN(u.balance), '<div class="ax-act"><button class="ax-btn sm" data-unban="' + esc(u.id) + '">Odblokuj</button><button class="ax-btn ghost sm" data-open="' + esc(u.id) + '">Profil</button></div>'] }))) : '<p class="ax-empty">Brak zablokowanych użytkowników.</p>') + '</section>' +
    '<section class="ax-card" style="margin-bottom:16px">' + cardHead('WYCISZENIA', 'Wyciszeni użytkownicy', 'mod') + (mutes ? (mutes.length ? table(['Gracz', 'Do kiedy', 'Powód', 'Akcje'], mutes.map(m => ({ c: [who(m.user_id), fdate(m.muted_until), esc(m.reason || '—'), '<div class="ax-act"><button class="ax-btn sm" data-unmute="' + esc(m.user_id) + '">Zdejmij</button></div>'] }))) : '<p class="ax-empty">Nikt nie jest wyciszony.</p>') : needSqlBox('Wyciszenia', M.error && M.error.message)) + '</section>' +
    '<section class="ax-card" style="margin-bottom:16px">' + cardHead('HISTORIA', 'Historia kar i działań moderatorów', 'log') + (pen ? (pen.length ? table(['Data', 'Akcja', 'Cel', 'Szczegóły'], pen.map(l => ({ c: [fdate(l.created_at), esc(l.action), esc(l.target_type) + ' ' + esc(short(l.target_id, 12)), '<small class="mut">' + esc(short(JSON.stringify(l.details), 120)) + '</small>'] }))) : '<p class="ax-empty">Brak wpisów kar.</p>') : '<p class="ax-empty">Dziennik niedostępny.</p>') + '</section>' +
    '<section class="ax-card">' + cardHead('NOTATKI', 'Ostatnie notatki administracyjne', 'report', 'Notatki dodasz w profilu gracza (Użytkownicy → Zarządzaj → Moderacja).') + (notes ? (notes.length ? '<div class="ax-list">' + notes.map(n => '<div class="ax-li wrap"><div><b>' + who(n.user_id) + ': ' + esc(short(n.body, 200)) + '</b><small>' + esc(n.author_name || 'Admin') + ' · ' + fdate(n.created_at) + '</small></div><button class="ax-btn ghost sm" data-nd="' + n.id + '">Usuń</button></div>').join('') + '</div>' : '<p class="ax-empty">Brak notatek.</p>') : needSqlBox('Notatki', N.error && N.error.message)) + '</section>';
  animateNums(v);
  qa('[data-unban]', v).forEach(b => b.onclick = async () => {
    if (!await ask('Odblokować konto?', 'Gracz odzyska dostęp do platformy.', { ok: 'Odblokuj' })) return;
    busy(b, async () => {
      try { await rpc('admin_ban_user', { p_user: b.dataset.unban, p_banned: false, p_reason: null }).catch(x => { if (isMissingFn(x)) return rpc('admin_set_banned', { p_user: b.dataset.unban, p_banned: false }); throw x; }); toast('Konto odblokowane.'); await moderation(v); }
      catch (x) { toast(dbErr(x), 1); }
    });
  });
  qa('[data-unmute]', v).forEach(b => b.onclick = () => busy(b, async () => { try { await rpc2('admin_mute_user', { p_user: b.dataset.unmute, p_minutes: 0, p_reason: null }); toast('Wyciszenie zdjęte.'); await moderation(v); } catch (x) { toast(dbErr(x), 1); } }));
  qa('[data-nd]', v).forEach(b => b.onclick = async () => {
    if (!await ask('Usunąć notatkę?', 'Tej operacji nie można cofnąć.', { danger: true, ok: 'Usuń' })) return;
    busy(b, async () => { try { await rpc2('admin_delete_note', { p_id: +b.dataset.nd }); toast('Notatka usunięta.'); await moderation(v); } catch (x) { toast(dbErr(x), 1); } });
  });
  qa('[data-open]', v).forEach(b => b.onclick = () => manage(U.rows.find(u => u.id === b.dataset.open), () => moderation(v)));
}

/* ======================= TREŚCI: NOWOŚCI + MISJE ======================= */
const EVENTS = [['play', 'Zagrane gry'], ['win', 'Wygrane gry'], ['battle_win', 'Wygrane w Bitwach']];
const MKIND = { daily: 'Dzienna', weekly: 'Tygodniowa' };
let cSub = 'news', editNews = null, editMis = null;
const toTop = () => { const m = qs('.ax-main'); if (m) m.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); };
function loadRetention() {
  return new Promise(res => {
    if (window.AstraRetention) return res(window.AstraRetention.preview ? window.AstraRetention : null);
    window.ASTRA_RT_PREVIEW_ONLY = true; // tylko podgląd, bez okien dla gracza
    const s = document.createElement('script'); s.src = RTBASE + 'retention.js';
    s.onload = () => res(window.AstraRetention && window.AstraRetention.preview ? window.AstraRetention : null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
  });
}
const noPreview = () => toast('Podgląd wymaga nowej wersji retention.js (wgraj ją i odśwież stronę).', 1);

async function content(v) {
  v.innerHTML = '<div class="ax-seg"><button data-cs="news">📰 Nowości</button><button data-cs="missions">🎯 Misje</button></div><div id="cbody">' + skelRows(4) + '</div>';
  qa('[data-cs]', v).forEach(b => { b.classList.toggle('active', b.dataset.cs === cSub); b.onclick = () => { cSub = b.dataset.cs; editNews = editMis = null; content(v); }; });
  const body = qs('#cbody', v);
  try { if (cSub === 'news') await drawNews(body, v); else await drawMissions(body, v); }
  catch (x) { body.innerHTML = errBox(cErr(x)); }
}

async function drawNews(body, v) {
  const { data, error } = await sb.from('news').select('*').order('id', { ascending: false }).limit(50);
  if (error) throw error;
  const ed = editNews;
  body.innerHTML =
    '<section class="ax-card" style="margin-bottom:16px">' + cardHead(ed ? 'EDYCJA #' + ed.id : 'NOWY WPIS', ed ? 'Edytuj nowość' : 'Dodaj nowość', 'content', 'Gracze zobaczą ją raz w oknie „Co nowego” po wejściu na stronę.') +
    '<div class="ax-form2"><label class="ax-f">Emoji<input id="cnEmoji" maxlength="4" value="' + esc(ed ? ed.emoji : '✨') + '"></label>' +
    '<label class="ax-f">Tytuł<input id="cnTitle" maxlength="80" value="' + esc(ed ? ed.title : '') + '" placeholder="np. Nowa gra: Plinko"></label>' +
    '<label class="ax-f full">Opis<textarea id="cnBody" maxlength="400" placeholder="Co się zmieniło?">' + esc(ed ? ed.body : '') + '</textarea></label></div>' +
    '<div class="ax-btns" style="margin-top:14px"><button class="ax-btn ghost" id="cnPrev">👁 Podgląd</button><button class="ax-btn" id="cnSave">' + (ed ? 'Zapisz zmiany' : 'Opublikuj') + '</button>' + (ed ? '<button class="ax-btn ghost" id="cnCancel">Anuluj edycję</button>' : '') + '</div></section>' +
    '<section class="ax-card">' + cardHead('ARCHIWUM', 'Opublikowane nowości', 'log') + (data.length ? '<div class="ax-list">' + data.map(n =>
      '<div class="ax-li wrap"><span class="ax-uav">' + esc(n.emoji) + '</span><div><b>' + esc(n.title) + '</b><small>' + esc(n.body) + '</small></div><div class="ax-btns" style="flex:none"><button class="ax-btn sm ghost" data-edit="' + n.id + '">Edytuj</button><button class="ax-btn sm danger" data-del="' + n.id + '">Usuń</button></div></div>').join('') + '</div>' : '<p class="ax-empty">Brak wpisów.</p>') + '</section>';
  const draft = () => ({ id: -1, emoji: qs('#cnEmoji', body).value.trim() || '✨', title: qs('#cnTitle', body).value.trim(), body: qs('#cnBody', body).value.trim() });
  qs('#cnPrev', body).onclick = async () => {
    const r = await loadRetention(); if (!r) return noPreview();
    const d = draft(); if (!d.title) d.title = 'Tytuł nowości';
    r.preview.news([d].concat(data.filter(n => !ed || n.id !== ed.id).slice(0, 2)));
  };
  qs('#cnSave', body).onclick = e => {
    const d = draft();
    if (d.title.length < 2) return toast('Podaj tytuł.', 1);
    busy(e.currentTarget, async () => {
      try {
        if (ed) await rpc('admin_news_update', { p_id: ed.id, p_emoji: d.emoji, p_title: d.title, p_body: d.body });
        else await rpc('admin_news_add', { p_emoji: d.emoji, p_title: d.title, p_body: d.body });
        toast(ed ? 'Zapisano zmiany.' : 'Nowość opublikowana.'); editNews = null; content(v);
      } catch (x) { toast(cErr(x), 1); }
    });
  };
  const cc = qs('#cnCancel', body); if (cc) cc.onclick = () => { editNews = null; content(v); };
  qa('[data-edit]', body).forEach(b => b.onclick = () => { editNews = data.find(n => String(n.id) === b.dataset.edit) || null; content(v); toTop(); });
  qa('[data-del]', body).forEach(b => b.onclick = async () => {
    if (!await ask('Usunąć wpis?', 'Nowość zniknie z archiwum.', { danger: true, ok: 'Usuń' })) return;
    busy(b, async () => { try { await rpc('admin_news_delete', { p_id: +b.dataset.del }); toast('Usunięto.'); if (editNews && String(editNews.id) === b.dataset.del) editNews = null; content(v); } catch (x) { toast(cErr(x), 1); } });
  });
}

async function drawMissions(body, v) {
  const { data, error } = await sb.from('missions').select('*').order('kind').order('sort');
  if (error) throw error;
  const m = editMis;
  let form = '';
  if (m) {
    const evs = EVENTS.slice(); if (m.event && !evs.some(x => x[0] === m.event)) evs.push([m.event, m.event]);
    form = '<section class="ax-card" style="margin-bottom:16px">' + cardHead(m.id ? 'EDYCJA MISJI' : 'NOWA MISJA', m.id ? 'Edytuj misję' : 'Dodaj misję', 'target') +
      '<div class="ax-form2"><label class="ax-f full">Nazwa<input id="cmTitle" maxlength="80" value="' + esc(m.title || '') + '" placeholder="np. Zagraj 5 gier"></label>' +
      '<label class="ax-f">Rodzaj<select id="cmKind">' + Object.entries(MKIND).map(([k, l]) => '<option value="' + k + '"' + ((m.kind || 'daily') === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      '<label class="ax-f">Co się liczy<select id="cmEvent">' + evs.map(x => '<option value="' + esc(x[0]) + '"' + ((m.event || 'play') === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('') + '</select></label>' +
      '<label class="ax-f">Cel (ile razy)<input id="cmTarget" inputmode="numeric" value="' + esc(m.target ?? 5) + '"></label>' +
      '<label class="ax-f">Nagroda (PLN*)<input id="cmReward" inputmode="numeric" value="' + esc(m.reward ?? 100) + '"></label>' +
      '<label class="ax-f">Kolejność<input id="cmSort" inputmode="numeric" value="' + esc(m.sort ?? 0) + '"></label>' +
      '<label class="ax-f ax-chk" style="align-self:end;min-height:44px"><input type="checkbox" id="cmActive"' + (m.active === false ? '' : ' checked') + '> Aktywna</label></div>' +
      '<div class="ax-btns" style="margin-top:14px"><button class="ax-btn ghost" id="cmPrev">👁 Podgląd</button><button class="ax-btn" id="cmSave">Zapisz</button>' + (m.id ? '<button class="ax-btn danger" id="cmDel">Usuń</button>' : '') + '<button class="ax-btn ghost" id="cmCancel">Anuluj</button></div></section>';
  }
  body.innerHTML = form +
    (m ? '' : '<div class="ax-btns" style="margin-bottom:14px"><button class="ax-btn" id="cmNew">＋ Nowa misja</button><button class="ax-btn ghost" id="cmPrevAll">👁 Podgląd wszystkich</button></div>') +
    '<section class="ax-card">' + cardHead('LISTA', 'Misje', 'target', '* PLN wirtualne – nagroda wypłacana po wykonaniu celu.') + (data.length ? table(['Misja', 'Rodzaj', 'Cel', 'Nagroda', 'Status', 'Akcje'], data.map(x => ({ c: [
      '<div class="' + (x.active ? '' : 'ax-off') + '"><b>' + esc(x.title) + '</b><br><small class="mut">' + esc(x.event) + '</small></div>', esc(MKIND[x.kind] || x.kind), fmtN(x.target), '+' + fmtN(x.reward) + ' PLN', x.active ? '<span class="ax-badge ok">AKTYWNA</span>' : '<span class="ax-badge ban">WYŁĄCZONA</span>',
      '<div class="ax-act"><button class="ax-btn ghost sm" data-edit="' + esc(x.id) + '">Edytuj</button></div>'] }))) : '<p class="ax-empty">Brak misji.</p>') + '</section>';
  qa('[data-edit]', body).forEach(b => b.onclick = () => { editMis = Object.assign({}, data.find(x => String(x.id) === b.dataset.edit)); content(v); toTop(); });
  const nw = qs('#cmNew', body); if (nw) nw.onclick = () => { editMis = {}; content(v); toTop(); };
  const pa = qs('#cmPrevAll', body); if (pa) pa.onclick = async () => { const r = await loadRetention(); if (!r) return noPreview(); r.preview.missions(data.filter(x => x.active)); };
  if (!m) return;
  const read = () => ({ id: m.id || null, kind: qs('#cmKind', body).value, title: qs('#cmTitle', body).value.trim(), event: qs('#cmEvent', body).value,
    target: parseInt0(qs('#cmTarget', body).value), reward: parseInt0(qs('#cmReward', body).value), sort: parseInt0(qs('#cmSort', body).value) || 0, active: qs('#cmActive', body).checked });
  const bad = f => !f.title || f.title.length < 2 ? 'Podaj nazwę misji.' : !(f.target >= 1) ? 'Cel musi być liczbą od 1.' : !(f.reward >= 0) ? 'Nagroda musi być liczbą 0 lub większą.' : '';
  qs('#cmPrev', body).onclick = async () => {
    const r = await loadRetention(); if (!r) return noPreview();
    const f = read(); if (!f.title) f.title = 'Nazwa misji'; if (!(f.target >= 1)) f.target = 1;
    const list = data.map(x => x.id === f.id ? f : x); if (!f.id) list.push(f);
    r.preview.missions(list.filter(x => x.active !== false));
  };
  qs('#cmSave', body).onclick = e => {
    const f = read(), err = bad(f); if (err) return toast(err, 1);
    busy(e.currentTarget, async () => {
      try { await rpc('admin_mission_save', { p_id: f.id, p_kind: f.kind, p_title: f.title, p_event: f.event, p_target: f.target, p_reward: f.reward, p_sort: f.sort, p_active: f.active }); toast('Misja zapisana.'); editMis = null; content(v); }
      catch (x) { toast(cErr(x), 1); }
    });
  };
  qs('#cmCancel', body).onclick = () => { editMis = null; content(v); };
  const del = qs('#cmDel', body);
  if (del) del.onclick = async () => {
    if (!await ask('Usunąć misję?', '„' + m.title + '” zniknie, razem z postępem graczy w tej misji.', { danger: true, ok: 'Usuń' })) return;
    busy(del, async () => { try { await rpc('admin_mission_delete', { p_id: m.id }); toast('Misja usunięta.'); editMis = null; content(v); } catch (x) { toast(cErr(x), 1); } });
  };
}

/* ======================= POWIADOMIENIA ======================= */
async function notify(v) {
  const P = await sb.from('notifications').select('*').order('id', { ascending: false }).limit(30);
  const notifs = P.error ? null : (P.data || []);
  v.innerHTML =
    '<section class="ax-card" style="margin-bottom:16px">' + cardHead('WIADOMOŚĆ', 'Powiadomienie dla graczy', 'bell', 'Puste pole nicku = do wszystkich graczy. Nowości edytujesz w zakładce „Treści”.') +
    (notifs === null ? needSqlBox('Powiadomienia', P.error && P.error.message) :
      '<div class="ax-form2"><label class="ax-f full">Nick gracza (opcjonalnie)<input id="pU" maxlength="16" placeholder="puste = wszyscy"></label><label class="ax-f full">Tytuł<input id="pT" maxlength="100"></label><label class="ax-f full">Treść<textarea id="pB" maxlength="500"></textarea></label></div><div class="ax-btns" style="margin-top:14px"><button class="ax-btn" id="pSend">Wyślij powiadomienie</button></div>') + '</section>' +
    (notifs ? '<section class="ax-card">' + cardHead('HISTORIA', 'Wysłane powiadomienia', 'log') + (notifs.length ? table(['Data', 'Odbiorca', 'Wiadomość', ''], notifs.map(n => ({ c: [fdate(n.created_at), n.user_id ? esc(String(n.user_id).slice(0, 8)) + '…' : '<span class="ax-badge ok">WSZYSCY</span>', '<b>' + esc(n.title) + '</b><br><small class="mut">' + esc(n.body) + '</small>', '<div class="ax-act"><button class="ax-btn danger sm" data-pd="' + n.id + '">Usuń</button></div>'] }))) : '<p class="ax-empty">Brak wysłanych powiadomień.</p>') + '</section>' : '');
  const send = qs('#pSend', v);
  if (send) send.onclick = e => {
    const nick = qs('#pU', v).value.trim(), title = qs('#pT', v).value.trim(), body = qs('#pB', v).value.trim();
    if (title.length < 2) return toast('Podaj tytuł powiadomienia.', 1);
    busy(e.currentTarget, async () => {
      try {
        let uid = null;
        if (nick) {
          const r = (await fetchUsers(nick)).rows.find(u => String(u.username).toLowerCase() === nick.toLowerCase());
          if (!r) return toast('Nie znaleziono gracza o nicku „' + nick + '”.', 1);
          uid = r.id;
        } else if (!await ask('Wysłać do wszystkich?', 'Powiadomienie zobaczą wszyscy gracze.', { ok: 'Wyślij' })) return;
        await rpc2('admin_notify', { p_user: uid, p_title: title, p_body: body });
        toast('Powiadomienie wysłane.'); await notify(v);
      } catch (x) { toast(dbErr(x), 1); }
    });
  };
  qa('[data-pd]', v).forEach(b => b.onclick = async () => {
    if (!await ask('Usunąć powiadomienie?', 'Zniknie także u graczy.', { danger: true, ok: 'Usuń' })) return;
    busy(b, async () => { try { await rpc2('admin_delete_notification', { p_id: +b.dataset.pd }); toast('Usunięto.'); await notify(v); } catch (x) { toast(dbErr(x), 1); } });
  });
}

/* ======================= USTAWIENIA PLATFORMY ======================= */
async function settings(v) {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', 'maintenance').single();
  if (error) throw error;
  let on = !!data.value;
  const draw = () => {
    v.innerHTML = '<div class="ax-grid g2"><section class="ax-card">' + cardHead('SYSTEM', 'Przerwa techniczna', 'cog') +
      '<p>Status: <span class="ax-badge ' + (on ? 'ban' : 'ok') + '">' + (on ? 'WŁĄCZONA' : 'WYŁĄCZONA') + '</span></p>' +
      '<p class="mut">Po włączeniu wszyscy gracze od razu zobaczą ekran ładowania z napisem „Przerwa techniczna” i nie wejdą do gry. Administratorzy nie są blokowani.</p>' +
      '<button class="ax-btn ' + (on ? '' : 'danger') + '" id="maintBtn">' + (on ? 'Wyłącz przerwę techniczną' : 'Włącz przerwę techniczną') + '</button></section>' +
      '<section class="ax-card">' + cardHead('INFORMACJE', 'Konfiguracja panelu', 'dash') + '<div class="ax-list">' +
        [['Zalogowany administrator', esc(adminName)], ['Autoryzacja', 'Supabase Auth + RLS + funkcje admin_*'], ['Dostęp do panelu', 'Weryfikowany po roli w profiles'], ['Sekrety w froncie', 'Brak – wyłącznie klucz publiczny']].map(r => '<div class="ax-li wrap"><div><small>' + r[0] + '</small><b>' + r[1] + '</b></div></div>').join('') + '</div></section></div>';
    qs('#maintBtn', v).onclick = async e => {
      const next = !on;
      if (next && !await ask('Włączyć przerwę techniczną?', 'Wszyscy gracze zostaną wyrzuceni na ekran ładowania.', { danger: true, ok: 'Włącz przerwę' })) return;
      await busy(e.currentTarget, async () => {
        try { await rpc('admin_set_maintenance', { p_on: next }); on = next; toast(on ? 'Przerwa techniczna WŁĄCZONA.' : 'Przerwa techniczna wyłączona.'); } catch (x) { toast(errMsg(x), 1); }
      });
      draw();
    };
  };
  draw();
}

/* ======================= LOGI ======================= */
async function logs(v) {
  const { data, error } = await sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  let pg = 0; const per = 20;
  v.innerHTML = '<div class="ax-toolbar"><label class="ax-f grow">⌕ Filtruj (akcja, cel, szczegóły)<input id="lq" placeholder="np. balance, ban…"></label><span class="ax-chip" id="lc"></span><div class="ax-tools"><button class="ax-btn ghost sm" id="lCsv">⬇ CSV</button></div></div><section class="ax-card"><div id="ll"></div></section>';
  const filtered = () => { const q = qs('#lq', v).value.trim().toLowerCase(); return data.filter(l => !q || [l.action, l.target_type, l.target_id, JSON.stringify(l.details)].join(' ').toLowerCase().includes(q)); };
  const draw = () => {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / per)); if (pg >= pages) pg = pages - 1;
    qs('#lc', v).textContent = list.length + ' / ' + data.length + ' wpisów';
    qs('#ll', v).innerHTML = list.length ? table(['Data', 'Akcja', 'Cel', 'Szczegóły'], list.slice(pg * per, pg * per + per).map(l => ({ c: [fdate(l.created_at), '<span class="ax-badge">' + esc(l.action) + '</span>', esc(l.target_type) + ' ' + esc(l.target_id), '<small class="mut" title="' + esc(JSON.stringify(l.details)) + '">' + esc(short(JSON.stringify(l.details), 140)) + '</small>'] }))) + pager(list.length, pg, per) : '<p class="ax-empty">Brak wpisów.</p>';
    wirePager(qs('#ll', v), p => { pg = p; draw(); });
  };
  qs('#lq', v).oninput = () => { pg = 0; draw(); };
  qs('#lCsv', v).onclick = () => {
    const cell = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    download('astra-logi.csv', ['data,akcja,typ,cel,szczegoly'].concat(filtered().map(l => [l.created_at, l.action, l.target_type, l.target_id, JSON.stringify(l.details)].map(cell).join(','))).join('\n'));
  };
  draw();
}

/* ======================= POŁĄCZENIA ======================= */
const GEO_DAYS = 7;
const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSet = (k, val) => { try { localStorage.setItem(k, val); } catch (_) { /* brak storage */ } };
const geoCache = (() => { try { return JSON.parse(lsGet('axGeo') || '{}') || {}; } catch (_) { return {}; } })();
const geoFresh = ip => geoCache[ip] && Date.now() - geoCache[ip].at < GEO_DAYS * 864e5 && (geoCache[ip].full || !lsGet('axGeoKey'));
let geoError = '';

// Miasto i dostawca: ipwho.is (bez klucza). Z kluczem ipapi.is dochodzi wykrywanie VPN / proxy / Tor.
async function geoLookup(ip) {
  if (!ip || geoFresh(ip)) return geoCache[ip];
  const key = lsGet('axGeoKey');
  try {
    const res = await fetch(key ? 'https://api.ipapi.is/?q=' + encodeURIComponent(ip) + '&key=' + encodeURIComponent(key) : 'https://ipwho.is/' + encodeURIComponent(ip));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    if (j.success === false || j.error) throw new Error(j.message || j.error);
    geoCache[ip] = key ? {
      at: Date.now(), full: true, city: j.location && j.location.city, region: j.location && j.location.state, tz: j.location && j.location.timezone,
      isp: (j.company && j.company.name) || (j.asn && j.asn.org),
      flags: [j.is_vpn && 'VPN', j.is_proxy && 'Proxy', j.is_tor && 'Tor', j.is_datacenter && 'Serwerownia'].filter(Boolean)
    } : {
      at: Date.now(), full: false, city: j.city, region: j.region, tz: j.timezone && j.timezone.id,
      isp: j.connection && (j.connection.isp || j.connection.org), flags: []
    };
  } catch (x) { geoError = String(x.message || x); }
  return geoCache[ip];
}
async function geoMany(ips) {
  geoError = '';
  const todo = [...new Set(ips.filter(ip => ip && !geoFresh(ip)))].slice(0, 30);
  for (let i = 0; i < todo.length && !geoError; i += 5) await Promise.all(todo.slice(i, i + 5).map(geoLookup));
  if (todo.length) lsSet('axGeo', JSON.stringify(geoCache));
  return todo.length;
}

async function connections(v) {
  const PER = 25;
  const fmtTime = d => d ? new Date(d).toLocaleString('pl-PL', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
  const seen = r => r.last_seen || r.created_at;
  const online = r => Date.now() - new Date(seen(r)) < 150e3;
  const dur = s => { s = Number(s) || 0; return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min'; };
  let names = null;
  try { names = new Intl.DisplayNames(['pl'], { type: 'region' }); } catch (_) {}
  function country(code) {
    if (!code || code === 'XX') return 'Nieznany';
    if (code === 'T1') return '🧅 Tor';
    if (!/^[A-Z]{2}$/.test(code)) return code;
    const flag = String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));
    let n = code; try { n = (names && names.of(code)) || code; } catch (_) {}
    return flag + ' ' + n;
  }
  function browser(ua) {
    ua = ua || '';
    if (/bot|crawl|spider|headless|curl|wget|python/i.test(ua)) return 'Bot / skrypt';
    const list = [['Edge', /Edg(?:e|A|iOS)?\/(\d+)/], ['Opera', /(?:OPR|Opera)\/(\d+)/], ['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]];
    for (const [n, re] of list) { const m = ua.match(re); if (m) return n + ' ' + m[1]; }
    return 'Inna';
  }
  function system(r) {
    const ua = r.user_agent || '', ver = r.os_version || '', m = re => (ua.match(re) || [])[1];
    if (/iPhone|iPad/.test(ua)) return (/iPad/.test(ua) ? 'iPad' : 'iPhone') + ' iOS ' + (m(/OS (\d+[_\d]*)/) || '').replace(/_/g, '.');
    if (/Android/.test(ua)) return 'Android ' + (ver.split('.')[0] || m(/Android (\d+)/) || '');
    if (/Windows/.test(ua)) return ver ? (parseInt(ver, 10) >= 13 ? 'Windows 11' : 'Windows 10 lub starszy') : 'Windows';
    if (/Mac OS X/.test(ua)) return 'macOS ' + ver;
    if (/Linux/.test(ua)) return 'Linux';
    return 'Inny';
  }
  const geo = r => geoCache[r.ip] || {};
  const place = r => [geo(r).city, geo(r).region].filter(Boolean).join(', ');
  // bez klucza nie ma pewnego wykrywania VPN, więc pokazujemy tylko podejrzenie
  const risk = r => {
    const g = geo(r);
    if (g.flags && g.flags.length) return '<span class="ax-badge adm">' + esc(g.flags.join(' · ')) + '</span>';
    if (g.tz && r.timezone && g.tz !== r.timezone) return '<span class="ax-badge">możliwy VPN</span>';
    return '';
  };

  v.innerHTML =
    '<div class="ax-grid ax-g4" id="kStats"></div>' +
    '<div class="ax-grid g2">' +
      '<section class="ax-card hov">' + cardHead('AKTYWNOŚĆ', 'Wejścia – ostatnie 24 godziny', 'traffic', 'Nowe wejścia w każdej godzinie') + '<div id="kChart">' + skelRows(3) + '</div></section>' +
      '<section class="ax-card hov">' + cardHead('SKĄD', 'Kraje', 'online', 'Liczba unikalnych adresów IP') + '<div id="kCountries"></div></section>' +
    '</div>' +
    '<div class="ax-grid g3">' +
      '<section class="ax-card hov">' + cardHead('SPRZĘT', 'Urządzenia', 'dash') + '<div id="kDevices"></div></section>' +
      '<section class="ax-card hov">' + cardHead('MIEJSCA', 'Miasta', 'target') + '<div id="kCities"></div></section>' +
      '<section class="ax-card hov">' + cardHead('ROZGRYWKA', 'Otwierane gry', 'games') + '<div id="kGames"></div></section>' +
    '</div>' +
    '<div id="kAlerts"></div>' +
    '<div class="ax-seg" id="kSeg">' + [['all', 'Wszyscy'], ['online', '🟢 Teraz online'], ['user', 'Zalogowani'], ['guest', 'Goście'], ['risk', 'VPN / podejrzane']].map((x, i) => '<button data-m="' + x[0] + '"' + (i ? '' : ' class="active"') + '>' + x[1] + '</button>').join('') + '</div>' +
    '<section class="ax-card">' + cardHead('DZIENNIK', 'Ostatnie połączenia', 'log', 'Kliknij „Szczegóły”, aby zobaczyć wszystkie dane') +
      '<div class="ax-toolbar"><label class="ax-f grow">Szukaj<input id="kq" autocomplete="off" placeholder="IP, nick, miasto, dostawca, gra…"></label>' +
      '<label class="ax-f">Kraj<select id="kc"><option value="">Wszystkie</option></select></label>' +
      '<label class="ax-chk" style="min-height:44px"><input type="checkbox" id="kGroup" checked> Jeden wiersz na IP</label>' +
      '<label class="ax-chk" style="min-height:44px"><input type="checkbox" id="kAuto"> Odświeżaj co 30 s</label>' +
      '<div class="ax-tools"><button class="ax-btn ghost sm" id="kKey">🛡 Klucz VPN</button><button class="ax-btn ghost sm" id="kCsv">⬇ CSV</button><button class="ax-btn danger sm" id="kClear">Wyczyść log</button></div></div>' +
      '<div id="kList">' + skelRows(5) + '</div></section>' +
    '<p class="mut" id="kNote" style="font-size:12px;margin-top:12px"></p>';

  const $v = s => v.querySelector(s);
  let rows = [], pg = 0, mode = 'all';

  const device = r => /iPad|Tablet/i.test(r.user_agent || '') ? 'Tablet' : /iPhone|Android|Mobi/i.test(r.user_agent || '') ? 'Telefon' : 'Komputer';
  const inMode = r => mode === 'all' || (mode === 'online' && online(r)) || (mode === 'user' && r.username) || (mode === 'guest' && !r.username) || (mode === 'risk' && (risk(r) || r.country === 'T1'));
  const filtered = () => {
    const q = $v('#kq').value.trim().toLowerCase(), c = $v('#kc').value;
    return rows.filter(r => inMode(r) && (!c || (r.country || '??') === c) &&
      (!q || [r.ip, r.username || 'gość', r.page, browser(r.user_agent), system(r), r.model, country(r.country), place(r), geo(r).isp, (r.games || []).map(x => x.g).join(' ')].join(' ').toLowerCase().includes(q)));
  };

  // jeden wiersz na adres IP: dane z ostatniego wejścia, czas i gry zsumowane
  function grouped(list) {
    const m = new Map();
    list.forEach(r => { const k = r.ip || 'id' + r.id; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); // lista jest od najnowszych
    return [...m.values()].map(g => Object.assign({}, g[0], {
      visits: g.length,
      username: [...new Set(g.map(x => x.username).filter(Boolean))].join(', ') || null,
      active_seconds: g.reduce((a, x) => a + (Number(x.active_seconds) || 0), 0),
      created_at: g.reduce((a, x) => new Date(x.created_at) < new Date(a) ? x.created_at : a, g[0].created_at),
      games: g.flatMap(x => x.games || []).sort((a, b) => new Date(a.t) - new Date(b.t))
    }));
  }
  const visible = () => $v('#kGroup').checked ? grouped(filtered()) : filtered();

  async function details(r) {
    await geoMany([r.ip]);
    const same = rows.filter(x => x.ip === r.ip);
    const accounts = list => [...new Set(list.map(x => x.username).filter(Boolean))].join(', ');
    const g = geo(r);
    const list = [
      ['Pierwsze wejście', fmtTime(r.created_at)], ['Ostatnia aktywność', fmtTime(seen(r))], ['Czas na stronie', dur(r.active_seconds)],
      ['Adres IP', r.ip], ['Kraj', country(r.country)], ['Miasto i region (przybliżone)', place(r)], ['Dostawca internetu', g.isp],
      ['VPN / proxy', g.full ? (g.flags.join(', ') || 'nie wykryto') : (g.tz && r.timezone && g.tz !== r.timezone ? 'możliwy (strefa czasowa nie pasuje do IP)' : 'brak klucza, nie sprawdzono')],
      ['Konto', r.username || 'gość'], ['ID konta', r.user_id], ['ID przeglądarki', r.visitor_id],
      ['Konta z tej przeglądarki', accounts(rows.filter(x => r.visitor_id && x.visitor_id === r.visitor_id))], ['Konta z tego IP', accounts(same)], ['Wpisy z tego IP', same.length],
      ['Strona', r.page], ['Skąd wszedł', r.referrer], ['System', system(r)], ['Przeglądarka', r.browser_version || browser(r.user_agent)], ['Model urządzenia', r.model],
      ['Rdzenie procesora', r.cores], ['Pamięć RAM (przybliżona, GB)', r.memory], ['Gęstość ekranu', r.dpr], ['Ekran dotykowy', r.touch ? 'tak' : 'nie'], ['Rozdzielczość', r.screen], ['Okno', r.viewport],
      ['Język', r.language], ['Języki (nagłówek)', r.accept_lang], ['Strefa czasowa', r.timezone], ['Typ łącza (szacowany)', r.network], ['User-Agent', r.user_agent]
    ];
    const li = (label, val) => '<div class="ax-li wrap"><div><small>' + esc(label) + '</small><b>' + esc(val || val === 0 ? String(val) : '—') + '</b></div></div>';
    const games = (r.games || []).slice().reverse();
    const box = openModal('<div class="ax-mh"><h3>Szczegóły połączenia</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div>' +
      '<h4>Otwierane gry</h4><div class="ax-list">' + (games.length ? games.map(x => li(fmtTime(x.t), x.g)).join('') : '<p class="ax-empty">Nie zapisano żadnej gry.</p>') + '</div>' +
      '<h4>Dane połączenia</h4><div class="ax-list">' + list.map(x => li(x[0], x[1])).join('') + '</div>' +
      '<div class="ax-btns end" style="margin-top:12px"><button class="ax-btn" id="kCopy">Kopiuj IP</button></div>', true);
    box.querySelector('#mClose').onclick = () => closeModal();
    box.querySelector('#kCopy').onclick = async () => {
      try { await navigator.clipboard.writeText(r.ip || ''); toast('IP skopiowane.'); } catch (_) { toast(r.ip || '—'); }
    };
  }

  function alerts() {
    const group = key => {
      const m = new Map();
      rows.forEach(r => { if (r[key] && r.username) { if (!m.has(r[key])) m.set(r[key], new Set()); m.get(r[key]).add(r.username); } });
      return [...m.values()].filter(s => s.size > 1).map(s => [...s].sort().join(', '));
    };
    const strong = [...new Set(group('visitor_id'))], weak = [...new Set(group('ip'))].filter(x => !strong.includes(x));
    const items = strong.map(x => ['Ta sama przeglądarka (mocny sygnał)', x]).concat(weak.map(x => ['To samo IP (może to być dom, szkoła lub sieć komórkowa)', x]));
    $v('#kAlerts').innerHTML = items.length ? '<section class="ax-card" style="margin-bottom:16px">' + cardHead('UWAGA', 'Możliwe multikonta', 'mod') +
      '<div class="ax-list">' + items.slice(0, 20).map(x => { const hot = x[0].startsWith('Ta sama'); return '<div class="ax-li wrap"><span class="ax-uav">' + (hot ? '🚨' : '👥') + '</span><div><b>' + esc(x[1]) + '</b><small>' + x[0] + '</small></div><span class="ax-badge ' + (hot ? 'ban' : 'cfg') + '">' + (hot ? 'MOCNY' : 'SŁABY') + '</span></div>'; }).join('') + '</div></section>' : '';
  }

  function draw() {
    const list = visible();
    const pages = Math.max(1, Math.ceil(list.length / PER)); if (pg >= pages) pg = pages - 1;
    const shown = list.slice(pg * PER, (pg + 1) * PER);
    const icon = { Telefon: '📱', Tablet: '📱', Komputer: '💻' };
    const two = (a, b) => '<div>' + a + '<br><small class="mut">' + b + '</small></div>';
    $v('#kList').innerHTML = list.length ? table(['Gracz', 'Status', 'Skąd', 'Adres IP', 'Na stronie', 'Akcje'],
      shown.map(r => ({ c: [
        '<div class="ax-ucell"><span class="ax-uav">' + icon[device(r)] + '</span><div><b>' + esc(r.username || 'Gość') + '</b><br><small class="mut">' + esc([system(r), browser(r.user_agent), r.model].filter(Boolean).join(' · ')) + '</small></div></div>',
        two(online(r) ? '<span class="ax-badge ok">ONLINE</span>' : '<span class="ax-badge">OFFLINE</span>', esc(fmtTime(seen(r)))),
        two(esc(country(r.country)), esc([geo(r).city, geo(r).isp].filter(Boolean).join(' · ') || '—')),
        two('<b>' + esc(r.ip || '—') + '</b>', (r.visits > 1 ? '<span class="ax-badge">WEJŚCIA: ' + r.visits + '</span> ' : '') + risk(r)),
        two(esc(dur(r.active_seconds)), esc(((r.games || []).slice(-1)[0] || {}).g || '')),
        '<div class="ax-act"><button class="ax-btn ghost sm" data-k="' + Number(r.id) + '">Szczegóły</button></div>'
      ] }))) + pager(list.length, pg, PER)
      : '<p class="ax-empty">Brak połączeń do wyświetlenia.</p>';
    v.querySelectorAll('[data-k]').forEach(b => b.onclick = () => details(list.find(r => String(r.id) === b.dataset.k)));
    wirePager($v('#kList'), p => { pg = p; draw(); enrich(); });
    $v('#kNote').textContent = 'Ostatnie 1000 wpisów, czas polski, kasowane po 30 dniach. 🟢 = aktywny teraz. Miasto i dostawca są przybliżone.' + (geoError ? ' Nie udało się sprawdzić części adresów: ' + geoError : '');
  }

  function charts() {
    const top = (pairs) => {
      const m = new Map();
      pairs.forEach(([k, id]) => { if (k) { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(id); } });
      return [...m].map(([k, set]) => [k, set.size]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    };
    const H = 36e5, start = Math.floor(Date.now() / H) * H - 23 * H;
    const hours = Array.from({ length: 24 }, (_, i) => ({ l: new Date(start + i * H).toLocaleTimeString('pl-PL', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }), v: 0 }));
    rows.forEach(r => { const i = Math.floor((new Date(r.created_at) - start) / H); if (i >= 0 && i < 24) hours[i].v++; });
    $v('#kChart').innerHTML = lineChart('kc24', hours, '#2de38e');
    $v('#kCountries').innerHTML = hbars(top(rows.map(r => [country(r.country), r.ip])));
    $v('#kDevices').innerHTML = hbars(top(rows.map(r => [device(r), r.visitor_id || r.ip])));
    $v('#kCities').innerHTML = hbars(top(rows.map(r => [geo(r).city, r.ip])));
    $v('#kGames').innerHTML = hbars(top(rows.flatMap(r => (r.games || []).map((x, i) => [x.g, r.id + ':' + i]))));
  }

  // dociąga miasto i dostawcę dla widocznej strony
  async function enrich() {
    const n = await geoMany(visible().slice(pg * PER, (pg + 1) * PER).map(r => r.ip));
    if (n && v.isConnected) { draw(); charts(); }
  }

  async function load() {
    try { rows = (await rpc('admin_connections', { p_limit: 1000 })) || []; }
    catch (x) {
      $v('#kList').innerHTML = notReady('Połączenia', 'Nie udało się pobrać logu. Uruchom w Supabase plik connections.sql.', null, errMsg(x));
      return;
    }
    const uniq = a => new Set(a.filter(Boolean)).size;
    $v('#kStats').innerHTML =
      statCard('online', 'Aktywni teraz', uniq(rows.filter(online).map(r => r.visitor_id || r.ip)), 'Przeglądarki z ostatnich 2,5 min', { i: 0 }) +
      statCard('traffic', 'Wejścia dzisiaj', rows.filter(r => dayKey(r.created_at) === dayKey(Date.now())).length, 'Z załadowanych wpisów', { i: 1 }) +
      statCard('users', 'Unikalne IP', uniq(rows.map(r => r.ip)), 'Z załadowanych wpisów', { i: 2 }) +
      statCard('rank', 'Kraje', uniq(rows.map(r => r.country)), 'Z załadowanych wpisów', { i: 3 });
    animateNums(v);
    const sel = $v('#kc'), cur = sel.value;
    sel.innerHTML = '<option value="">Wszystkie</option>' + [...new Set(rows.map(r => r.country || '??'))].sort()
      .map(c => '<option value="' + esc(c) + '">' + esc(country(c === '??' ? null : c)) + '</option>').join('');
    sel.value = cur; if (sel.selectedIndex < 0) sel.value = '';
    alerts(); charts(); draw(); enrich();
  }

  v.querySelectorAll('#kSeg button').forEach(b => b.onclick = () => {
    mode = b.dataset.m; pg = 0;
    v.querySelectorAll('#kSeg button').forEach(x => x.classList.toggle('active', x === b));
    draw(); enrich();
  });
  $v('#kq').oninput = () => { pg = 0; draw(); };
  $v('#kGroup').onchange = () => { pg = 0; draw(); enrich(); };
  $v('#kc').onchange = () => { pg = 0; draw(); enrich(); };
  $v('#kKey').onclick = () => {
    const box = openModal('<div class="ax-mh"><h3>🛡 Wykrywanie VPN</h3><button class="ax-ico-btn" id="mClose" aria-label="Zamknij">✕</button></div>' +
      '<p class="mut">Wklej darmowy klucz API z ipapi.is. Zostanie zapisany tylko w tej przeglądarce. Puste pole usuwa klucz.</p>' +
      '<label class="ax-f">Klucz<input id="kKeyIn" autocomplete="off"></label><div class="ax-btns end" style="margin-top:12px"><button class="ax-btn" id="kKeyOk">Zapisz</button></div>');
    box.querySelector('#kKeyIn').value = lsGet('axGeoKey') || '';
    box.querySelector('#mClose').onclick = () => closeModal();
    box.querySelector('#kKeyOk').onclick = () => { lsSet('axGeoKey', box.querySelector('#kKeyIn').value.trim()); closeModal(); toast('Zapisano.'); draw(); enrich(); };
  };
  $v('#kCsv').onclick = () => {
    const cell = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const cols = ['created_at', 'last_seen', 'active_seconds', 'ip', 'country', 'city', 'region', 'isp', 'vpn', 'username', 'user_id', 'visitor_id', 'page', 'games', 'referrer', 'model', 'os_version', 'browser_version', 'user_agent', 'language', 'accept_lang', 'timezone', 'screen', 'viewport', 'platform', 'touch', 'network', 'cores', 'memory', 'dpr'];
    const flat = r => Object.assign({}, r, { city: geo(r).city, region: geo(r).region, isp: geo(r).isp, vpn: (geo(r).flags || []).join(' '), games: (r.games || []).map(x => x.g).join(' > ') });
    download('astra-polaczenia.csv', [cols.join(',')].concat(filtered().map(flat).map(r => cols.map(c => cell(r[c])).join(','))).join('\n'));
  };
  $v('#kClear').onclick = async () => {
    if (!await ask('Wyczyścić cały log?', 'Wszystkie zapisane połączenia zostaną usunięte.', { danger: true, ok: 'Usuń' })) return;
    try { await rpc('admin_connections_clear'); toast('Log wyczyszczony.'); pg = 0; await load(); }
    catch (x) { toast(errMsg(x), 1); }
  };

  // auto-odświeżanie kończy się samo po zmianie zakładki
  const timer = setInterval(() => {
    if (!v.isConnected) return clearInterval(timer);
    if ($v('#kAuto').checked && !document.hidden) load();
  }, 30000);

  await load();
}

/* ======================= STRAŻNIK ======================= */
let guardSeen = null, guardTimer = 0;
function guardBadge(n) {
  qa('.ax-nav button[data-t="guard"] span').forEach(s => { s.textContent = 'Strażnik' + (n ? ' (' + n + ')' : ''); });
}
// sprawdza co 30 s, czy są nowe alerty, niezależnie od otwartej zakładki
async function guardPoll() {
  if (!qs('#ax') || document.hidden) return;
  try {
    const rows = (await rpc('admin_guard_list')) || [];
    const open = rows.filter(r => r.status === 'open').length;
    const top = rows.reduce((m, r) => Math.max(m, Number(r.id)), 0);
    const fresh = rows.filter(r => guardSeen !== null && Number(r.id) > guardSeen);
    guardBadge(open);
    if (guardSeen === null && open) toast('🛡 Strażnik: alerty do sprawdzenia: ' + open, 1);
    fresh.slice(0, 3).forEach(r => toast('🛡 ' + (r.kind === 'auto' ? 'Zresetowano konto: ' : 'Podejrzane: ') + (r.username || 'gracz') + '. ' + r.reason, 1));
    guardSeen = top;
  } catch (_) { /* brak guard.sql albo sieci: zakładka pokaże błąd */ }
}

/* ======================= STRAŻNIK v2 =======================
   JAK WKLEIĆ:
   1) W admin.js znajdź całą funkcję  async function guard(v) { ... }
      (od "async function guard(v) {" do jej zamykającej "}" tuż przed sekcją NAWIGACJA I POWŁOKA).
   2) USUŃ ją i w to miejsce wklej CAŁY ten plik.
   3) guardBadge i guardPoll zostają bez zmian (są wyżej).
   Style są wstrzykiwane same (prefiks .gx-), nic nie dopisujesz do injectCss.
   ============================================================ */

let gFilter = 'open', gSort = 'new', gQ = '';

const gAmount = r => {
  const m = String(r.reason || '').match(/([+-]?\d[\d\s]*)\s*PLN/);
  return m ? Math.abs(parseInt(m[1].replace(/\s/g, ''), 10)) || 0 : 0;
};
const gSev = r => { const a = gAmount(r); return r.kind === 'auto' || a >= 1e7 ? 'crit' : a >= 1e6 ? 'high' : a >= 1e5 ? 'mid' : 'low'; };
const G_SEV = { crit: ['KRYTYCZNY', 4], high: ['WYSOKI', 3], mid: ['ŚREDNI', 2], low: ['NISKI', 1] };
const G_ST = { open: ['cfg', 'DO SPRAWDZENIA'], dismissed: ['', 'W PORZĄDKU'], reset: ['ban', 'WYZEROWANE'], restored: ['ok', 'PRZYWRÓCONE'] };
const gCat = r => {
  const t = String(r.reason || '').toLowerCase();
  if (/wpłat/.test(t)) return 'Duża wpłata';
  if (/wygran|zysk/.test(t)) return 'Podejrzane wygrane';
  if (/stawk/.test(t)) return 'Nietypowe stawki';
  if (/saldo/.test(t)) return 'Skok salda';
  return 'Inne';
};
const gAgo = d => {
  const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'przed chwilą';
  if (s < 3600) return Math.floor(s / 60) + ' min temu';
  if (s < 86400) return Math.floor(s / 3600) + ' godz. temu';
  return Math.floor(s / 86400) + ' dn. temu';
};
const gShort = n => { n = Number(n) || 0; return n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString('pl-PL') + ' mln' : n >= 1e3 ? (Math.round(n / 100) / 10).toLocaleString('pl-PL') + ' tys.' : fmtN(n); };

function gxStyle() {
  if (qs('#gxStyle')) return;
  const s = document.createElement('style'); s.id = 'gxStyle';
  s.textContent = `
@keyframes gxRing{0%{box-shadow:0 0 0 0 rgba(var(--hc),.45)}100%{box-shadow:0 0 0 24px rgba(var(--hc),0)}}
@keyframes gxScan{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.gx-hero{--hc:34,229,127;position:relative;overflow:hidden;display:flex;align-items:center;gap:22px;flex-wrap:wrap;padding:26px;border-radius:20px;border:1px solid rgba(var(--hc),.35);margin-bottom:16px;background:radial-gradient(700px 220px at 0% 0%,rgba(var(--hc),.2),transparent 70%),var(--p1);animation:axPop .5s var(--ease) both}
.gx-hero.warn{--hc:245,185,66}.gx-hero.crit{--hc:255,93,115}
.gx-hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:linear-gradient(90deg,transparent,rgb(var(--hc)),transparent);animation:gxScan 3.2s linear infinite}
.gx-shield{position:relative;flex:none;width:86px;height:86px;border-radius:50%;display:grid;place-items:center;color:rgb(var(--hc));background:rgba(var(--hc),.12);border:1px solid rgba(var(--hc),.45);animation:gxRing 2.4s ease-out infinite}
.gx-hero.ok .gx-shield{animation-duration:4s}
.gx-shield .ax-i{width:40px;height:40px}
.gx-hero-t{flex:1;min-width:240px}
.gx-hero-t h2{margin:0 0 4px;font-size:clamp(20px,2.4vw,27px);letter-spacing:-.02em}
.gx-hero-t p{margin:0;color:var(--mut);font-size:14px}
.gx-pills{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.gx-pill{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;padding:5px 11px;border-radius:999px;background:rgba(148,163,184,.08);border:1px solid var(--bd)}
.gx-pill b{font-variant-numeric:tabular-nums}
.gx-hero-a{display:flex;gap:8px;flex-wrap:wrap}
.gx-split{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));margin-bottom:16px}
.gx-rep{display:flex;align-items:center;gap:11px;padding:10px 4px;border-bottom:1px solid rgba(148,163,184,.08)}
.gx-rep:last-child{border-bottom:0}
.gx-rep>div{flex:1;min-width:0}.gx-rep b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gx-rep small{color:var(--mut);font-size:12px}
.gx-cnt{min-width:30px;height:30px;border-radius:9px;display:grid;place-items:center;font-weight:700;background:rgba(255,93,115,.14);color:var(--dg)}
.gx-a{--sc:56,189,248;position:relative;display:flex;background:var(--p2);border:1px solid var(--bd);border-radius:16px;overflow:hidden;margin-bottom:12px;animation:axIn .35s var(--ease) both;transition:border-color .2s,transform .2s}
.gx-a:hover{border-color:var(--bd2);transform:translateY(-2px)}
.gx-a.sev-crit{--sc:255,93,115}.gx-a.sev-high{--sc:255,138,76}.gx-a.sev-mid{--sc:245,185,66}
.gx-a-bar{width:5px;flex:none;background:rgb(var(--sc));box-shadow:0 0 16px rgba(var(--sc),.6)}
.gx-a.done{opacity:.82}.gx-a.done .gx-a-bar{background:var(--bd2);box-shadow:none}
.gx-a-in{flex:1;min-width:0;padding:16px 18px}
.gx-a-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.gx-a-who{flex:1;min-width:180px;display:flex;align-items:center;gap:11px}
.gx-a-who b{font-size:16px}
.gx-a-who small{display:block;color:var(--mut);font-size:12px}
.gx-sev{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:700;letter-spacing:.06em;color:rgb(var(--sc))}
.gx-sev span{display:inline-flex;gap:3px}
.gx-sev i{width:16px;height:5px;border-radius:3px;background:var(--bd2)}
.gx-sev i.on{background:rgb(var(--sc))}
.gx-amt{font-size:clamp(22px,3vw,28px);font-weight:750;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:rgb(var(--sc));margin:12px 0 2px}
.gx-amt small{font-size:13px;font-weight:500;color:var(--mut);margin-left:6px}
.gx-reason{margin:4px 0 12px;font-size:14px;overflow-wrap:anywhere}
.gx-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:12px}
.gx-a-act{display:flex;gap:8px;flex-wrap:wrap}
.gx-more{display:flex;justify-content:center;margin-top:6px}
@media (max-width:760px){.gx-a-act .ax-btn{flex:1 1 calc(50% - 8px)}.gx-hero{padding:18px}.gx-hero-a{width:100%}.gx-hero-a .ax-btn{flex:1}}
`;
  document.head.appendChild(s);
}

async function guard(v) {
  gxStyle();
  let rows;
  try { rows = (await rpc('admin_guard_list')) || []; }
  catch (x) { v.innerHTML = notReady('Strażnik', 'Nie udało się pobrać alertów. Uruchom w Supabase plik guard.sql.', null, errMsg(x)); return; }

  const now = Date.now();
  const open = rows.filter(r => r.status === 'open');
  const auto = rows.filter(r => r.kind === 'auto');
  const done = rows.filter(r => r.status !== 'open');
  const critOpen = open.filter(r => gSev(r) === 'crit').length;
  const today = rows.filter(r => dayKey(r.created_at) === dayKey(now)).length;
  const okN = rows.filter(r => r.status === 'dismissed').length;
  const fp = done.length ? Math.round(okN / done.length * 100) : null;
  const sumOpen = open.reduce((a, r) => a + gAmount(r), 0);
  const level = !open.length ? 'ok' : critOpen ? 'crit' : 'warn';
  const head = {
    ok: ['Wszystko spokojnie', 'Strażnik nie widzi nic podejrzanego. Nie ma alertów czekających na decyzję.'],
    warn: ['Są alerty do sprawdzenia', 'Strażnik nie jest pewny. Nic nie zostało zmienione, decyzja należy do Ciebie.'],
    crit: ['Wykryto poważne podejrzenie', 'Co najmniej jeden alert ma krytyczną wagę. Sprawdź go jak najszybciej.']
  }[level];
  guardBadge(open.length);

  // wykres 14 dni
  const days = []; for (let i = 13; i >= 0; i--) days.push(dayKey(now - i * 864e5));
  const dm = Object.fromEntries(days.map(k => [k, 0]));
  rows.forEach(r => { const k = dayKey(r.created_at); if (k in dm) dm[k]++; });
  const chart = days.map(k => ({ l: ddmm(k), v: dm[k] }));

  // kategorie, ważność, powtarzający się gracze
  const count = (arr, f) => Object.entries(arr.reduce((m, r) => { const k = f(r); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const cats = count(rows, gCat);
  const sevs = count(rows, r => G_SEV[gSev(r)][0]);
  const per = {};
  rows.forEach(r => { const k = r.username || 'gracz'; (per[k] = per[k] || { n: 0, amt: 0, open: 0, uid: r.user_id }); per[k].n++; per[k].amt += gAmount(r); if (r.status === 'open') per[k].open++; });
  const rep = Object.entries(per).sort((a, b) => b[1].n - a[1].n || b[1].amt - a[1].amt).slice(0, 6);

  v.innerHTML =
    '<section class="gx-hero ' + level + '"><div class="gx-shield">' + ICON('lock') + '</div>' +
      '<div class="gx-hero-t"><h2>' + head[0] + '</h2><p>' + head[1] + '</p><div class="gx-pills">' +
        '<span class="gx-pill">Do sprawdzenia: <b>' + fmtN(open.length) + '</b></span>' +
        '<span class="gx-pill">Krytyczne: <b>' + fmtN(critOpen) + '</b></span>' +
        '<span class="gx-pill">Kwota w podejrzeniu: <b>' + gShort(sumOpen) + ' PLN</b></span>' +
        '<span class="gx-pill">Sprawdzono: <b>' + new Date().toLocaleTimeString('pl-PL', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</b></span>' +
      '</div></div>' +
      '<div class="gx-hero-a">' + (open.length ? '<button class="ax-btn" id="gxAllOk">✓ Wszystko w porządku (' + open.length + ')</button>' : '') + '<button class="ax-btn ghost" id="gxCsv">⬇ CSV</button></div></section>' +

    '<div class="ax-grid">' +
      statCard('report', 'Do sprawdzenia', open.length, 'Czekają na decyzję', { i: 0 }) +
      statCard('mod', 'Krytyczne', critOpen, 'Otwarte, najwyższa waga', { i: 1 }) +
      statCard('traffic', 'Dzisiaj', today, 'Nowe alerty od północy', { i: 2 }) +
      statCard('lock', 'Zerowania automatyczne', auto.length, 'Strażnik zadziałał sam', { i: 3 }) +
      statCard('econ', 'Kwota w podejrzeniu', sumOpen, 'Suma otwartych alertów', { i: 4, suf: ' PLN' }) +
      statCard('rank', 'Fałszywe alarmy', fp, done.length ? 'Z ' + done.length + ' rozpatrzonych' : 'Brak rozpatrzonych', { i: 5, suf: '%' }) +
    '</div>' +

    '<div class="gx-split">' +
      '<section class="ax-card hov">' + cardHead('AKTYWNOŚĆ', 'Alerty – 14 dni', 'traffic', 'Ile alertów dziennie') + lineChart('gx', chart, '#f5b942') + '</section>' +
      '<section class="ax-card hov">' + cardHead('RODZAJE', 'Co najczęściej wzbudza alarm', 'target') + hbars(cats) + '<div style="height:14px"></div>' + cardHead('WAGA', 'Rozkład ważności', 'mod') + hbars(sevs) + '</section>' +
    '</div>' +

    '<div class="gx-split">' +
      '<section class="ax-card">' + cardHead('GRACZE', 'Powtarzające się alerty', 'users', 'Kto pojawia się najczęściej') +
        (rep.length ? rep.map(([n, d], i) => '<div class="gx-rep"><span class="ax-rank r' + (i + 1) + '">' + (i + 1) + '</span><div><b>' + esc(n) + '</b><small>' + (d.amt ? gShort(d.amt) + ' PLN łącznie' : 'bez kwoty') + (d.open ? ' · ' + d.open + ' otwartych' : '') + '</small></div><span class="gx-cnt">' + d.n + '</span><button class="ax-btn ghost sm" data-prof="' + esc(n) + '" data-uid="' + esc(d.uid || '') + '">Profil</button></div>').join('') : '<p class="ax-empty">Brak danych.</p>') + '</section>' +
      '<section class="ax-card">' + cardHead('SKUTECZNOŚĆ', 'Jak rozpatrywane są alerty', 'rank') +
        hbars([['W porządku (fałszywy alarm)', okN], ['Wyzerowane', rows.filter(r => r.status === 'reset').length], ['Przywrócone', rows.filter(r => r.status === 'restored').length], ['Czeka na decyzję', open.length]]) + '</section>' +
    '</div>' +

    '<section class="ax-card">' + cardHead('ALERTY', 'Lista alertów', 'log', 'Kolor paska oznacza wagę. Zerowanie można cofnąć.') +
      '<div class="ax-seg" id="gxSeg">' + [['open', 'Do sprawdzenia', open.length], ['all', 'Wszystkie', rows.length], ['auto', 'Automatyczne', auto.length], ['done', 'Rozpatrzone', done.length]].map(x => '<button data-f="' + x[0] + '"' + (gFilter === x[0] ? ' class="active"' : '') + '>' + x[1] + ' (' + x[2] + ')</button>').join('') + '</div>' +
      '<div class="ax-toolbar"><label class="ax-f grow">Szukaj<input id="gxQ" autocomplete="off" placeholder="Nick, powód, numer alertu…" value="' + esc(gQ) + '"></label>' +
      '<label class="ax-f">Sortuj<select id="gxSort"><option value="new">Najnowsze</option><option value="old">Najstarsze</option><option value="amt">Największa kwota</option><option value="sev">Najwyższa waga</option></select></label><span class="ax-chip" id="gxCount"></span></div>' +
      '<div id="gxFeed"></div></section>';
  animateNums(v);
  qs('#gxSort', v).value = gSort;

  let lim = 12;
  const filtered = () => {
    const q = gQ.trim().toLowerCase();
    let l = rows.filter(r => gFilter === 'all' || (gFilter === 'open' && r.status === 'open') || (gFilter === 'auto' && r.kind === 'auto') || (gFilter === 'done' && r.status !== 'open'));
    if (q) l = l.filter(r => [r.id, r.username, r.reason].join(' ').toLowerCase().includes(q));
    const t = r => new Date(r.created_at).getTime();
    l.sort(gSort === 'old' ? (a, b) => t(a) - t(b) : gSort === 'amt' ? (a, b) => gAmount(b) - gAmount(a) : gSort === 'sev' ? (a, b) => G_SEV[gSev(b)][1] - G_SEV[gSev(a)][1] || t(b) - t(a) : (a, b) => t(b) - t(a));
    return l;
  };
  const btn = (r, a, label, cls) => '<button class="ax-btn sm ' + cls + '" data-g="' + Number(r.id) + '" data-a="' + a + '">' + label + '</button>';
  const card = r => {
    const sv = gSev(r), amt = gAmount(r), isOpen = r.status === 'open', st = G_ST[r.status] || ['', String(r.status).toUpperCase()];
    return '<article class="gx-a sev-' + sv + (isOpen ? '' : ' done') + '"><div class="gx-a-bar"></div><div class="gx-a-in">' +
      '<div class="gx-a-top"><div class="gx-a-who"><span class="ax-uav">' + (r.kind === 'auto' ? '🚨' : '⚠️') + '</span><div><b>' + esc(r.username || 'gracz') + '</b> <span class="ax-badge ' + st[0] + '">' + st[1] + '</span>' +
        (r.kind === 'auto' ? ' <span class="ax-badge ban">AUTO</span>' : '') + '<small>' + esc(gAgo(r.created_at)) + ' · ' + esc(fdate(r.created_at)) + ' · alert #' + Number(r.id) + '</small></div></div>' +
        '<span class="gx-sev">' + G_SEV[sv][0] + '<span>' + [1, 2, 3, 4].map(i => '<i' + (i <= G_SEV[sv][1] ? ' class="on"' : '') + '></i>').join('') + '</span></span></div>' +
      (amt ? '<div class="gx-amt">' + fmtN(amt) + ' PLN<small>kwota z alertu</small></div>' : '') +
      '<p class="gx-reason">' + esc(r.reason) + '</p>' +
      '<div class="gx-facts"><div class="ax-mstat"><span>Rodzaj</span><b>' + esc(gCat(r)) + '</b></div><div class="ax-mstat"><span>Saldo teraz</span><b>' + fmtN(r.balance) + ' PLN</b></div>' +
        (r.old_balance != null ? '<div class="ax-mstat"><span>Przed zerowaniem</span><b>' + fmtN(r.old_balance) + ' PLN</b></div>' : '') + '</div>' +
      '<div class="gx-a-act">' + (isOpen ? btn(r, 'dismiss', '✓ W porządku', 'ghost') + btn(r, 'reset', 'Wyzeruj konto', 'danger') : r.status === 'reset' ? btn(r, 'restore', '↺ Przywróć saldo', '') : '') +
        '<button class="ax-btn ghost sm" data-prof="' + esc(r.username || '') + '" data-uid="' + esc(r.user_id || '') + '">Profil gracza</button></div>' +
      '</div></article>';
  };
  const drawFeed = () => {
    const l = filtered();
    qs('#gxCount', v).textContent = l.length + ' / ' + rows.length + ' alertów';
    qs('#gxFeed', v).innerHTML = l.length ? l.slice(0, lim).map(card).join('') + (l.length > lim ? '<div class="gx-more"><button class="ax-btn ghost" id="gxMore">Pokaż więcej (' + (l.length - lim) + ')</button></div>' : '')
      : '<p class="ax-empty">' + (gFilter === 'open' ? 'Brak alertów do sprawdzenia. Strażnik nie widzi nic podejrzanego.' : 'Brak alertów spełniających kryteria.') + '</p>';
    const more = qs('#gxMore', v); if (more) more.onclick = () => { lim += 12; drawFeed(); };
  };

  const openProfile = async b => {
    const uid = b.dataset.uid, name = b.dataset.prof;
    await busy(b, async () => {
      try {
        const found = (await fetchUsers(uid || name)).rows;
        const u = found.find(x => uid && x.id === uid) || found.find(x => String(x.username).toLowerCase() === String(name).toLowerCase());
        if (!u) return toast('Nie znaleziono konta gracza.', 1);
        manage(u, () => guard(v));
      } catch (x) { toast(errMsg(x), 1); }
    });
  };
  const doAction = async b => {
    const a = b.dataset.a;
    if (a !== 'dismiss' && !await ask(a === 'reset' ? 'Wyzerować konto?' : 'Przywrócić saldo?', a === 'reset' ? 'Saldo spadnie do 0, a gracz dostanie powiadomienie z powodem.' : 'Dawne saldo zostanie dodane do obecnego.', { danger: a === 'reset', ok: a === 'reset' ? 'Wyzeruj' : 'Przywróć' })) return;
    busy(b, async () => { try { await rpc('admin_guard_action', { p_id: Number(b.dataset.g), p_action: a }); toast('Zapisano.'); await guard(v); } catch (x) { toast(errMsg(x), 1); } });
  };
  v.onclick = e => {
    const p = e.target.closest('[data-prof]'); if (p && v.contains(p)) return openProfile(p);
    const g = e.target.closest('[data-g]'); if (g && v.contains(g)) return doAction(g);
  };

  qa('#gxSeg button', v).forEach(b => b.onclick = () => { gFilter = b.dataset.f; lim = 12; qa('#gxSeg button', v).forEach(x => x.classList.toggle('active', x === b)); drawFeed(); });
  qs('#gxQ', v).oninput = e => { gQ = e.target.value; lim = 12; drawFeed(); };
  qs('#gxSort', v).onchange = e => { gSort = e.target.value; drawFeed(); };

  const allOk = qs('#gxAllOk', v);
  if (allOk) allOk.onclick = async () => {
    if (!await ask('Oznaczyć wszystkie jako w porządku?', 'Wszystkie alerty czekające na decyzję (' + open.length + ') zostaną uznane za fałszywe alarmy. Konta nie zostaną zmienione.', { ok: 'Oznacz wszystkie' })) return;
    busy(allOk, async () => {
      let n = 0;
      try { for (const r of open) { await rpc('admin_guard_action', { p_id: Number(r.id), p_action: 'dismiss' }); n++; } toast('Rozpatrzono alerty: ' + n + '.'); }
      catch (x) { toast(errMsg(x), 1); }
      await guard(v);
    });
  };
  qs('#gxCsv', v).onclick = () => {
    const cell = x => { let s = String(x ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    download('astra-straznik.csv', ['id,data,gracz,status,rodzaj,waga,kwota,saldo,saldo_przed,powod'].concat(filtered().map(r => [r.id, r.created_at, r.username, r.status, gCat(r), G_SEV[gSev(r)][0], gAmount(r), r.balance, r.old_balance, r.reason].map(cell).join(','))).join('\n'));
  };
  drawFeed();
}

/* ======================= NAWIGACJA I POWŁOKA ======================= */
const NAV = [
  ['Przegląd', [['dash', 'dash', 'Dashboard'], ['traffic', 'traffic', 'Ruch strony'], ['connections', 'online', 'Połączenia'], ['guard', 'lock', 'Strażnik']]],
  ['Społeczność', [['users', 'users', 'Użytkownicy'], ['duels', 'games', 'Pojedynki'], ['rankings', 'rank', 'Rankingi'], ['reports', 'report', 'Raporty'], ['moderation', 'mod', 'Moderacja']]],
  ['Ekonomia', [['economy', 'econ', 'Ekonomia'], ['vip', 'vip', 'VIP'], ['shop', 'shop', 'Sklep'], ['inventory', 'inv', 'Ekwipunek'], ['badges', 'badge', 'Odznaki']]],
  ['Treści i system', [['content', 'content', 'Nowości i misje'], ['notify', 'bell', 'Powiadomienia'], ['settings', 'cog', 'Ustawienia platformy'], ['logs', 'log', 'Logi administratorów']]]
];
const PAGES = {
  dash: ['Dashboard', 'PRZEGLĄD', dash], traffic: ['Ruch strony', 'PRZEGLĄD', traffic], connections: ['Połączenia', 'PRZEGLĄD', connections], guard: ['Strażnik', 'PRZEGLĄD', guard], users: ['Użytkownicy', 'SPOŁECZNOŚĆ', users], duels: ['Pojedynki', 'SPOŁECZNOŚĆ', duels],
  rankings: ['Rankingi', 'SPOŁECZNOŚĆ', rankings], reports: ['Raporty', 'SPOŁECZNOŚĆ', reports], moderation: ['Moderacja', 'SPOŁECZNOŚĆ', moderation],
  economy: ['Ekonomia', 'EKONOMIA', economy], vip: ['VIP', 'EKONOMIA', vip], shop: ['Sklep', 'EKONOMIA', shop], inventory: ['Ekwipunek', 'EKONOMIA', inventory], badges: ['Odznaki', 'EKONOMIA', badges],
  content: ['Nowości i misje', 'TREŚCI I SYSTEM', content], notify: ['Powiadomienia', 'TREŚCI I SYSTEM', notify], settings: ['Ustawienia platformy', 'TREŚCI I SYSTEM', settings], logs: ['Logi administratorów', 'TREŚCI I SYSTEM', logs]
};
const store = { get() { try { return localStorage.getItem('axCollapsed') === '1'; } catch (_) { return false; } }, set(b) { try { localStorage.setItem('axCollapsed', b ? '1' : '0'); } catch (_) { /* brak storage */ } } };

function shell() {
  document.body.classList.add('ax-on');
  app.innerHTML =
    '<div class="ax' + (store.get() ? ' ax-collapsed' : '') + '" id="ax">' +
      '<aside class="ax-side" id="axSide"><div class="ax-brand"><span class="ax-logo">A</span><div class="ax-brand-t"><b>ASTRA</b><small>CONTROL CENTER</small></div></div>' +
      '<nav class="ax-nav" aria-label="Nawigacja administratora">' + NAV.map(g => '<div class="ax-grp">' + g[0] + '</div>' + g[1].map(i => '<button data-t="' + i[0] + '" title="' + i[2] + '">' + ICON(i[1]) + '<span>' + i[2] + '</span></button>').join('')).join('') + '</nav>' +
      '<div class="ax-side-foot"><div class="ax-me"><span class="ax-av">' + esc((adminName || 'A').charAt(0).toUpperCase()) + '</span><div><b>' + esc(adminName) + '</b><small>Administrator</small></div></div>' +
        '<a class="ax-ico-btn" href="duel.html" title="Wróć do gry" aria-label="Wróć do gry">' + ICON('back') + '</a>' +
        '<button class="ax-ico-btn" id="axOut" title="Wyloguj" aria-label="Wyloguj">' + ICON('out') + '</button>' +
        '<button class="ax-ico-btn" id="axCollapse" title="Zwiń / rozwiń menu" aria-label="Zwiń menu">«</button></div></aside>' +
      '<div class="ax-backdrop" id="axBack"></div>' +
      '<div class="ax-main" id="axMain"><header class="ax-top"><div class="ax-top-in"><button class="ax-ico-btn ax-only-m" id="axBurger" aria-label="Otwórz menu">' + ICON('menu') + '</button><div class="ax-title"><span class="ax-kicker" id="axCrumb"></span><h1 id="axTitle"></h1></div>' +
      '<label class="ax-gsearch">' + ICON('search') + '<input id="axGS" placeholder="Szukaj gracza (Enter)" autocomplete="off" enterkeyhint="search"></label>' +
      '<div class="ax-top-r"><button class="ax-ico-btn ax-only-m" id="axSearchBtn" aria-label="Szukaj gracza">' + ICON('search') + '</button><span class="ax-live"><i></i> SYSTEM ONLINE</span><button class="ax-btn ghost sm" id="axRefresh"></button></div></div></header>' +
      '<main id="view" class="ax-view"></main></div>' +
      '<nav class="ax-bnav" id="axBnav" aria-label="Szybka nawigacja">' + [['dash', 'dash', 'Start'], ['users', 'users', 'Gracze'], ['reports', 'report', 'Raporty'], ['economy', 'econ', 'Ekonomia']].map(i => '<button data-t="' + i[0] + '">' + ICON(i[1]) + '<span>' + i[2] + '</span></button>').join('') + '<button id="axMore">' + ICON('menu') + '<span>Więcej</span></button></nav></div>';
  const root = qs('#ax');
  setRf(qs('#axRefresh', root), false);
  qa('.ax-nav button', root).forEach(b => b.onclick = () => go(b.dataset.t));
  qs('#axCollapse', root).onclick = () => { const c = root.classList.toggle('ax-collapsed'); store.set(c); };
  qs('#axBurger', root).onclick = () => root.classList.add('open');
  qs('#axBack', root).onclick = () => root.classList.remove('open');
  qa('#axBnav [data-t]', root).forEach(b => b.onclick = () => go(b.dataset.t));
  qs('#axMore', root).onclick = () => root.classList.add('open');
  qs('#axOut', root).onclick = async () => { if (await ask('Wylogować?', 'Zostaniesz wylogowany z panelu.', { ok: 'Wyloguj' })) sb.auth.signOut(); };
  qs('#axRefresh', root).onclick = () => go(tab);
  const gs = qs('#axGS', root);
  qs('#axSearchBtn', root).onclick = () => { root.classList.toggle('search-open'); if (root.classList.contains('search-open')) gs.focus(); };
  gs.onkeydown = e => { if (e.key === 'Enter') { pendingQ = gs.value.trim(); gs.value = ''; root.classList.remove('search-open'); go('users'); } };
  document.addEventListener('keydown', e => { if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') && window.innerWidth > 900) { e.preventDefault(); gs.focus(); } });
  root.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && root.contains(g)) go(g.dataset.go); });
}

function go(t) {
  if (!PAGES[t]) t = 'dash';
  tab = t;
  const root = qs('#ax'); if (!root) return;
  root.classList.remove('open');
  qa('.ax-nav button', root).forEach(b => b.classList.toggle('on', b.dataset.t === t));
  qa('#axBnav [data-t]', root).forEach(b => b.classList.toggle('on', b.dataset.t === t));
  const mn = qs('.ax-main', root); if (mn) mn.scrollTop = 0;
  qs('#axTitle', root).textContent = PAGES[t][0]; qs('#axCrumb', root).textContent = PAGES[t][1];
  closeModal(true);
  const old = qs('#view', root), v = document.createElement('main');
  v.id = 'view'; v.className = 'ax-view ax-enter'; v.innerHTML = skeleton();
  old.replaceWith(v);
  const my = ++nav, rf = qs('#axRefresh', root);
  setRf(rf, true);
  Promise.resolve().then(() => PAGES[t][2](v))
    .catch(x => { if (my === nav) { v.innerHTML = errBox(dbErr(x)); toast(dbErr(x), 1); } })
    .finally(() => { if (my === nav) setRf(rf, false); });
}

async function boot() {
  if (!need()) return;
  injectCss();
  const { data } = await sb.auth.getSession();
  me = data.session && data.session.user;
  sb.auth.onAuthStateChange((ev) => {
    if (ev === 'SIGNED_IN' && !me) location.reload();
    if (ev === 'SIGNED_OUT') { me = null; document.body.classList.remove('ax-on'); AstraAuth.unwatch(); app.innerHTML = ''; AstraAuth.show('login'); }
  });
  if (!me) { app.innerHTML = ''; AstraAuth.show('login'); return; }
  const { data: p } = await sb.from('profiles').select('role,banned,username').eq('id', me.id).single();
  if (p && p.banned) { AstraAuth.ban(); return; }
  AstraAuth.watch(me.id);
  if (!p || p.role !== 'admin' || p.banned) {
    document.body.classList.add('ax-on');
    app.innerHTML = '<div class="ax"><div class="ax-card ax-denied"><h2>Brak dostępu</h2><p class="mut">To konto nie ma uprawnień administratora.</p><a class="ax-btn" href="duel.html">← Wróć do gry</a></div></div>';
    return;
  }
  adminName = p.username || 'Admin';
  shell();
  go(tab);
  guardPoll();
  clearInterval(guardTimer);
  guardTimer = setInterval(guardPoll, 30000);
}
try { matchMedia('(max-width:760px)').addEventListener('change', () => { if (qs('#ax')) go(tab); }); } catch (_) {}
boot();
})();
