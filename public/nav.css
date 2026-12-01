/* ASTRA CASINO — wspólna nawigacja w stylu Stake (gry + bitwy).
   Pasek górny + sidebar (desktop) / szuflada + dolny pasek (telefon) + menu profilu. */

html.ai-nav{padding-top:env(safe-area-inset-top,0px);scroll-padding-top:calc(76px + env(safe-area-inset-top,0px))}
body.ai-nav{--ai-h:60px;--ai-w:244px;padding-top:var(--ai-h)!important}
body.ai-nav.ai-collapsed{--ai-w:72px}
body.ai-nav.ai-open{overflow:hidden}

/* ---------- pasek górny ---------- */
.ai-top{position:fixed;left:0;right:0;top:0;z-index:40;height:calc(var(--ai-h,60px) + env(safe-area-inset-top,0px));padding:env(safe-area-inset-top,0px) clamp(10px,2vw,20px) 0;display:flex;align-items:center;gap:12px;background:#1a2c38;box-shadow:0 2px 8px #0006;font-family:Figtree,system-ui,sans-serif}
.ai-ico{display:grid;place-content:center;gap:4px;width:40px;height:40px;padding:0;border:0;border-radius:8px;background:transparent;cursor:pointer}
.ai-ico:hover{background:#213743}
.ai-burger span{display:block;width:18px;height:2px;border-radius:2px;background:#b1bad3;transition:background .15s}
.ai-burger:hover span{background:#fff}
.ai-brand{display:inline-flex;align-items:center;font:800 22px Figtree,system-ui,sans-serif;font-style:italic;letter-spacing:.01em;text-transform:lowercase;color:#fff;text-decoration:none;white-space:nowrap}
.ai-brand i{color:#00e701;font-style:italic;margin-left:.06em}
.ai-brand:hover{filter:brightness(1.12)}
.ai-mid{flex:1;min-width:0;display:flex;justify-content:center}

/* saldo na środku, jak w Stake */
.ai-bal{display:flex;align-items:center;gap:9px;height:40px;padding:0 14px 0 8px;border-radius:8px;background:#0f212e;border:1px solid #2f4553;color:#fff;font:800 14px Figtree,system-ui,sans-serif;white-space:nowrap}
.ai-bal #bal{font-variant-numeric:tabular-nums;color:#fff}
.ai-bal small{font:700 11px Figtree,system-ui,sans-serif;color:#b1bad3;letter-spacing:.06em}
.ai-coin{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#00e701;color:#04210a;font:900 11px Figtree,system-ui,sans-serif}

/* profil */
.ai-profile{position:relative;flex:none}
.ai-me{display:flex;align-items:center;gap:6px;height:42px;padding:0 10px 0 4px;border-radius:999px;background:#0f212e;border:1px solid #2f4553;color:#b1bad3;cursor:pointer;transition:border-color .15s,box-shadow .15s}
.ai-me:hover,.ai-me[aria-expanded=true]{border-color:#00e701;box-shadow:0 0 0 3px #00e70118}
.ai-av{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#213743;font-size:18px;line-height:1;overflow:hidden;flex:none}
.ai-av img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.ai-caret{width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #b1bad3;transition:transform .15s}
.ai-me[aria-expanded=true] .ai-caret{transform:rotate(180deg)}

.ai-menu{position:absolute;right:0;top:calc(100% + 10px);width:264px;max-height:calc(100vh - 90px);overflow:auto;overscroll-behavior:contain;padding:8px;border-radius:12px;background:#1a2c38;border:1px solid #2f4553;box-shadow:0 18px 48px #000b;font-family:Figtree,system-ui,sans-serif;transform-origin:top right;animation:aiPop .16s ease both;z-index:5}
.ai-menu[hidden]{display:none}
@keyframes aiPop{from{opacity:0;transform:translateY(-6px) scale(.97)}to{opacity:1;transform:none}}
.ai-mhead{display:grid;gap:2px;padding:8px 10px 10px;margin-bottom:6px;border-bottom:1px solid #ffffff14}
.ai-mhead b{font-size:15px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ai-mhead small{font-size:10px;font-weight:800;color:#00e701;letter-spacing:.1em;text-transform:uppercase}
.ai-vip{justify-self:start;margin-top:4px;padding:2px 8px;border-radius:999px;background:#d6a74322;border:1px solid #d6a743;color:#f0c35a;font-size:10px;font-weight:900;letter-spacing:.06em}
.ai-vip[hidden]{display:none}
.ai-menu .lv,.ai-menu #lv{display:flex!important;flex-direction:column;gap:6px;min-width:0;margin:0 0 6px;padding:10px 12px;border-radius:8px;background:#0f212e;color:#b1bad3;font:800 12px Figtree,system-ui,sans-serif;cursor:default}
.ai-menu #lv:after{display:none!important}
.ai-menu .lv i{display:block;height:5px;border-radius:3px;background:#07141d;overflow:hidden}
.ai-menu .lv u{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#00e701,#7dffb0);transition:width .6s}
.ai-item{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:#e6eef3;text-align:left;text-decoration:none;font:700 14px Figtree,system-ui,sans-serif;cursor:pointer;transition:background .15s,color .15s}
.ai-item:hover{background:#213743;color:#fff}
.ai-item[hidden]{display:none}
.ai-item.gold{color:#f0c35a}
.ai-item.danger{color:#ff8fa1}
.ai-item.danger:hover{background:#ff5d7a18;color:#ffb3bf}
/* stare style #snd z index.html nie mogą zmieniać wyglądu przycisku w menu */
.ai-menu #snd{font-size:14px!important;padding:0 12px!important}
.ai-menu #snd:before{content:none!important}

/* ---------- sidebar ---------- */
.ai-side{position:fixed;left:0;top:calc(var(--ai-h,60px) + env(safe-area-inset-top,0px));bottom:0;width:var(--ai-w);z-index:39;display:flex;flex-direction:column;gap:4px;padding:16px 12px calc(14px + env(safe-area-inset-bottom,0px));background:linear-gradient(180deg,#10242f 0,#0b1a24 100%);border-right:1px solid #ffffff10;overflow-y:auto;overflow-x:hidden;font-family:Figtree,system-ui,sans-serif;transition:width .2s ease,transform .25s ease;scrollbar-width:thin;scrollbar-color:#2f4553 transparent}
.ai-side-head{display:none}
.ai-seg{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:4px;margin-bottom:6px;border-radius:14px;background:#07141d;box-shadow:inset 0 1px 4px #0008}
.ai-seg a{display:flex;align-items:center;justify-content:center;gap:8px;height:42px;border-radius:11px;color:#8fa3b5;font:800 13px Figtree,system-ui,sans-serif;text-decoration:none;transition:background .15s,color .15s,box-shadow .15s}
.ai-seg a svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ai-seg a:hover{color:#fff}
.ai-seg a.on{background:linear-gradient(180deg,#355063,#2a4150);color:#fff;box-shadow:0 3px 10px #0007,inset 0 1px 0 #ffffff14}
.ai-seg a.on svg{color:#00e701}
.ai-list{display:grid;gap:3px}
.ai-cap{display:flex;align-items:center;gap:10px;margin:16px 10px 6px;font-size:10.5px;font-weight:900;letter-spacing:.16em;color:#5d7589;text-transform:uppercase}
.ai-cap:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,#ffffff16,transparent)}
.ai-li{position:relative;display:flex;align-items:center;gap:13px;height:46px;padding:0 12px;border-radius:10px;color:#a9b8c6;font:700 14px Figtree,system-ui,sans-serif;text-decoration:none;white-space:nowrap;transition:background .15s,color .15s,transform .15s}
.ai-li svg{width:21px;height:21px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;color:#6f869a;transition:color .15s,transform .15s}
.ai-li:hover{background:#ffffff0b;color:#fff;transform:translateX(2px)}
.ai-li:hover svg{color:#cfe0ee;transform:scale(1.08)}
.ai-li.on{background:linear-gradient(90deg,#00e70124,#00e70108 70%,transparent);color:#fff}
.ai-li.on svg{color:#00e701;filter:drop-shadow(0 0 6px #00e70166)}
.ai-li.on:before{content:"";position:absolute;left:-12px;top:9px;bottom:9px;width:4px;border-radius:0 4px 4px 0;background:#00e701;box-shadow:0 0 12px #00e701aa}
.ai-badge{margin-left:auto;min-width:20px;padding:0 6px;border-radius:99px;background:#ed4163;color:#fff;font:900 11px/20px Figtree,system-ui,sans-serif;text-align:center}
.ai-badge[hidden]{display:none}
.ai-spacer{flex:1;min-height:12px}
.ai-promo{position:relative;overflow:hidden;display:grid;gap:4px;padding:15px 15px 14px;border-radius:14px;background:radial-gradient(130% 130% at 100% 0,#24803f 0,transparent 62%),linear-gradient(150deg,#14452c,#0c2a1c);border:1px solid #00e70044;box-shadow:0 8px 24px #0006}
.ai-promo:after{content:"✦";position:absolute;right:10px;top:-2px;font-size:54px;color:#00e70122;pointer-events:none}
.ai-promo b{font-size:15px;color:#fff;letter-spacing:.01em}
.ai-promo span{font-size:12px;line-height:1.45;color:#b9e8c6;font-weight:600}
.ai-promo small{margin-top:4px;font-size:10px;font-weight:900;letter-spacing:.12em;color:#00e701;text-transform:uppercase}
body.is-vip .ai-promo{display:none}
.ai-side-foot{margin-top:10px;padding:2px 10px 0;color:#4d6477;font-size:10.5px;font-weight:700;line-height:1.45}
.ai-scrim{display:none}
.ai-bottom{display:none}

body.ai-collapsed .ai-side .lb,body.ai-collapsed .ai-side .ai-promo,body.ai-collapsed .ai-side-foot{display:none}
body.ai-collapsed .ai-cap span{display:none}
body.ai-collapsed .ai-cap{margin:10px 6px 4px}
body.ai-collapsed .ai-seg{grid-template-columns:1fr}
body.ai-collapsed .ai-li{justify-content:center;padding:0}
body.ai-collapsed .ai-li:hover{transform:none}
body.ai-collapsed .ai-badge{position:absolute;top:6px;right:8px;min-width:16px;padding:0 4px;font-size:10px;line-height:16px}

/* ---------- desktop ---------- */
@media(min-width:1000px){
  body.ai-nav{padding-left:var(--ai-w);transition:padding-left .2s ease}
  .ai-brand{margin-left:2px}
}

/* ---------- telefon / tablet: szuflada + dolny pasek ---------- */
@media(max-width:999px){
  body.ai-nav{--ai-lift:0px;padding-bottom:calc(74px + var(--ai-lift) + env(safe-area-inset-bottom,0px))}
  body.ai-nav.ai-reserve{--ai-lift:54px}
  .ai-side{top:0;z-index:90;width:min(300px,86vw);padding-top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-104%);visibility:hidden;transition:transform .25s ease,visibility 0s .25s;box-shadow:12px 0 40px #000a}
  body.ai-open .ai-side{transform:none;visibility:visible;transition:transform .25s ease,visibility 0s}
  .ai-side-head{display:flex;align-items:center;justify-content:space-between;padding:0 4px 10px}
  .ai-side-head .ai-brand{font-size:21px}
  .ai-scrim{display:block;position:fixed;inset:0;z-index:89;background:#000b;opacity:0;pointer-events:none;transition:opacity .2s}
  body.ai-open .ai-scrim{opacity:1;pointer-events:auto}
  /* na telefonie szuflada zawsze pełna, bez trybu „zwiniętego” */
  body.ai-collapsed .ai-side .lb,body.ai-collapsed .ai-side .ai-promo,body.ai-collapsed .ai-side-foot{display:revert}
  body.ai-collapsed .ai-side .ai-cap span{display:revert}
  body.ai-collapsed .ai-side .ai-seg{grid-template-columns:1fr 1fr}
  body.ai-collapsed .ai-side .ai-li{justify-content:flex-start;padding:0 12px}
  body.ai-collapsed .ai-side .ai-badge{position:static;min-width:20px;padding:0 6px;font-size:11px;line-height:20px}
  body.is-vip.ai-collapsed .ai-side .ai-promo{display:none}
  .ai-burger{display:none}
  .ai-bottom{position:fixed;left:0;right:0;bottom:var(--ai-lift);z-index:40;display:grid;grid-template-columns:repeat(5,1fr);height:calc(62px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);background:#1a2c38;box-shadow:0 -2px 10px #0007;font-family:Figtree,system-ui,sans-serif}
  .ai-bottom a,.ai-bottom button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:0;border:0;background:transparent;color:#8fa3b5;font:700 11px Figtree,system-ui,sans-serif;text-decoration:none;cursor:pointer}
  .ai-bottom svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .ai-bottom .on{color:#fff}
  .ai-bottom .on svg{color:#00e701;filter:drop-shadow(0 0 7px #00e70199)}
  .ai-bottom .on:after{content:"";position:absolute;top:0;width:34px;height:3px;border-radius:0 0 3px 3px;background:#00e701}
  /* miejsce na plakietkę „Powered by Netlify”, żeby nie zasłaniała menu */
  body.ai-reserve .ai-bottom{height:62px;padding-bottom:0}
  body.ai-reserve .ai-bottom:before{content:"ASTRA CASINO · wirtualne PLN";position:absolute;left:0;right:0;top:100%;height:calc(var(--ai-lift) + env(safe-area-inset-bottom,0px));display:flex;align-items:flex-start;padding:10px 14px 0;background:#13232e;border-top:1px solid #ffffff0d;color:#557086;font:700 10px Figtree,system-ui,sans-serif;letter-spacing:.04em}
  /* komunikaty nad dolnym paskiem */
  body.ai-nav #toast{bottom:calc(84px + var(--ai-lift) + env(safe-area-inset-bottom,0px))}
}
@media(max-width:560px){
  .ai-top{gap:8px}
  .ai-brand{font-size:19px}
  .ai-bal{padding:0 10px 0 6px;gap:6px;font-size:13px}
  .ai-bal small{display:none}
  .ai-coin{width:22px;height:22px;font-size:10px}
  .ai-menu{position:fixed;right:10px;left:10px;width:auto;top:calc(var(--ai-h,60px) + env(safe-area-inset-top,0px) + 6px)}
}
@media(max-width:380px){.ai-brand{font-size:17px}.ai-bal{padding:0 8px 0 5px}}

/* index: przed zalogowaniem pokaż tylko ekran logowania */
body.ai-page-index:not(.authenticated) .ai-top,
body.ai-page-index:not(.authenticated) .ai-side,
body.ai-page-index:not(.authenticated) .ai-bottom,
body.ai-page-index:not(.authenticated) .ai-scrim{display:none!important}
body.ai-page-index:not(.authenticated){padding-left:0!important}

/* bitwy: wylogowanie jest teraz w menu profilu, zaproszenia nad paskiem */
body.page-duel #app>.bar,body.page-duel #app>nav.tabs{display:none!important}
body.page-duel #invBanner{z-index:45;top:calc(var(--ai-h,60px) + env(safe-area-inset-top,0px) + 10px)}

@media(prefers-reduced-motion:reduce){.ai-side,.ai-scrim,body.ai-nav{transition:none!important}.ai-menu{animation:none}}

/* logo strony (neonowe „A”) */
.brand-logo{display:inline-block;width:34px;height:34px;object-fit:contain;flex:none;margin-right:6px;filter:drop-shadow(0 0 8px #00ff4455);vertical-align:middle}
.ai-brand .brand-logo{width:36px;height:36px;margin-right:4px}
.ax-brand,.auth-brand{display:flex;align-items:center;gap:8px}
.ax-brand .brand-logo,.auth-brand .brand-logo{width:40px;height:40px;margin-right:0}
@media(max-width:380px){.ai-brand .brand-logo{width:30px;height:30px}}

/* =====================================================================
   POPRAWKI WYGLĄDU (styl Stake) — dolny pasek, nagłówek, przyciski hero
   ===================================================================== */

/* dolny pasek: szkło + wyraźny aktywny element (świeci tylko jedna pozycja) */
@media(max-width:999px){
  .ai-bottom{background-color:rgba(22,40,53,.94);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border-top:1px solid #ffffff14;box-shadow:0 -6px 24px #0008}
  .ai-bottom a,.ai-bottom button{gap:3px;font-size:10.5px;letter-spacing:.02em;-webkit-tap-highlight-color:transparent;transition:color .15s}
  .ai-bottom a:active,.ai-bottom button:active{transform:scale(.94)}
  .ai-bottom svg{transition:transform .18s ease,color .15s}
  .ai-bottom .on{color:#fff}
  .ai-bottom .on svg{transform:translateY(-1px) scale(1.08)}
  .ai-bottom .on:before{content:"";position:absolute;top:7px;width:52px;height:30px;border-radius:15px;background:#00e70120}
  .ai-bottom svg,.ai-bottom span{position:relative}
  .ai-bottom a:not(.on) svg,.ai-bottom button svg{color:#7f95a8}
  .ai-bottom .on:after{width:28px;height:3px;box-shadow:0 0 12px #00e701}
}

/* górny pasek: czystszy, z delikatną linią i cieniem */
.ai-top{background:linear-gradient(180deg,#1d3240,#182b37);border-bottom:1px solid #ffffff0f;box-shadow:0 4px 18px #0007}
.ai-bal{background:#0b1a24;border-color:#2a4252;box-shadow:inset 0 1px 0 #ffffff08}
.ai-coin{box-shadow:0 0 12px #00e70155}
.ai-me{background:#0b1a24;border-color:#2a4252}
@media(max-width:560px){
  .ai-top{padding-left:12px;padding-right:12px}
  .ai-mid{justify-content:flex-end}
  .ai-brand .brand-logo{width:32px;height:32px}
}

/* kasyno (telefon): przyciski w sekcji hero zgodne ze stylem strony */
body.ai-page-index .hero .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
body.ai-page-index .hero .ib{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 18px;border-radius:999px;background:#00e70112;border:1px solid #00e70166;color:#00e701;font:800 14px Figtree,system-ui,sans-serif}
body.ai-page-index .hero .btn.ghost{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;background:#00e701;border:1px solid #00e701;color:#04210a;font:900 14px Figtree,system-ui,sans-serif;box-shadow:0 6px 20px #00e70133;transition:transform .15s,filter .15s}
body.ai-page-index .hero .btn.ghost:hover{filter:brightness(1.08);transform:translateY(-1px)}
body.ai-page-index .hero .btn.ghost:active{transform:scale(.97)}

/* płynne przewijanie do rankingów (nie chowa się pod paskiem) */
html{scroll-behavior:smooth}
#rankings{scroll-margin-top:calc(var(--ai-h,60px) + 12px + env(safe-area-inset-top,0px))}

/* dół panelu: odbiór nagrody VIP (dla kont bez VIP-a widać kartę „VIP za 20 PLN” powyżej) */
.ai-claim{position:relative;overflow:hidden;display:grid;gap:3px;width:100%;margin-top:4px;padding:14px 15px;border:1px solid #d6a743;border-radius:14px;background:radial-gradient(120% 140% at 100% 0,#5a4513 0,transparent 62%),linear-gradient(150deg,#3a2c0c,#1f180a);text-align:left;cursor:pointer;font-family:Figtree,system-ui,sans-serif;box-shadow:0 8px 24px #0006,0 0 18px #d6a74326;transition:transform .15s,filter .15s}
.ai-claim[hidden]{display:none}
.ai-claim:hover{filter:brightness(1.12);transform:translateY(-1px)}
.ai-claim:active{transform:scale(.98)}
.ai-claim:disabled{opacity:.6;cursor:default}
.ai-claim b{font-size:15px;color:#ffd77d}
.ai-claim span{font-size:12px;font-weight:700;color:#e6c77a}
body.ai-collapsed .ai-claim{display:none}
@media(max-width:999px){body.ai-collapsed .ai-side .ai-claim:not([hidden]){display:grid}}


/* ---------- okno Osiągnięć (wspólne dla Kasyna i Bitew) ---------- */
body.ai-modal-open{overflow:hidden}
.ai-modal-bg{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:16px;background:#000c;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.ai-modal-bg[hidden]{display:none}
.ai-modal{width:100%;max-width:520px;max-height:calc(100vh - 32px);overflow:auto;overscroll-behavior:contain;padding:18px;border:1px solid #2f4553;border-radius:18px;background:linear-gradient(160deg,#1a2c38,#0f212e);box-shadow:0 24px 70px #000c;font-family:Figtree,system-ui,sans-serif;color:#e6eef3}
.ai-mh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.ai-mh h3{margin:0;font-size:19px;font-weight:900}
.ai-mh h3 small{margin-left:8px;font-size:12px;font-weight:800;color:#00e701;letter-spacing:.06em}
.ai-x{width:36px;height:36px;border:0;border-radius:8px;background:transparent;color:#b1bad3;font-size:18px;cursor:pointer}
.ai-x:hover{background:#213743;color:#fff}
.ai-ach-total{margin-bottom:12px}
.ai-ach-total .pr{height:8px}
.ai-ach-list{display:grid;gap:8px}
.ai-ach{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid #ffffff12;border-radius:12px;background:#0b1822;opacity:.78}
.ai-ach.done{opacity:1;border-color:#00e70155;background:linear-gradient(90deg,#00e70114,#0b1822 70%)}
.ai-ach .e{display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:12px;background:#142837;font-size:22px;filter:grayscale(1)}
.ai-ach.done .e{filter:none;background:#00e70124}
.ai-ach .tx{flex:1;min-width:0;display:grid;gap:3px}
.ai-ach .tx b{font-size:14px}
.ai-ach .tx small{font-size:12px;color:#8fa3b5;font-weight:600}
.ai-ach .tx em{font-style:normal;font-size:11px;font-weight:800;color:#8fa3b5}
.ai-ach .st{flex:none;font-size:15px;font-weight:900;color:#00e701}
.pr{height:6px;border-radius:99px;background:#07141d;overflow:hidden}
.pr i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#00b801,#00e701);transition:width .3s}
.ai-ach-cap{margin:16px 2px 8px;font-size:10.5px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:#6f869a}
@media(max-width:560px){.ai-modal-bg{align-items:flex-end;padding:0}.ai-modal{max-height:88vh;border-radius:18px 18px 0 0}}

/* karta VIP (dla kont bez VIP-a) */
.ai-promo .ai-price{display:block;margin:1px 0 4px;font:900 20px Figtree,system-ui,sans-serif;color:#00e701;letter-spacing:.01em}
.ai-promo .ai-perks{list-style:none;margin:2px 0 4px;padding:0;display:grid;gap:6px;position:relative;z-index:1}
.ai-promo .ai-perks li{position:relative;padding-left:22px;font-size:12px;line-height:1.35;font-weight:700;color:#d4f3dd}
.ai-promo .ai-perks li:before{content:"✓";position:absolute;left:0;top:0;width:15px;height:15px;border-radius:50%;background:#00e70026;color:#00e701;font-size:10px;line-height:15px;text-align:center;font-weight:900}

/* przycisk odbioru bonusu: tylko dla VIP-ów (!important, bo reguła dla telefonu w zwiniętym menu go nadpisuje) */
body:not(.is-vip) .ai-side .ai-claim{display:none!important}
.ai-claim{margin-top:8px}


/* ASTRA NAV — match the green/black application theme */
.ai-top{background:#0d1711f2;border-bottom:1px solid #00e70122;box-shadow:0 8px 28px #0006}
.ai-ico:hover{background:#00e70112}
.ai-brand i{color:#00e701}
.ai-bal{background:#101a13;border-color:#294331}
.ai-coin{background:#00e701;color:#061006}
.ai-me{background:#101a13;border-color:#294331}
.ai-me:hover,.ai-me[aria-expanded=true]{border-color:#00e701;box-shadow:0 0 0 3px #00e70118}
.ai-menu{background:#101a13;border-color:#294331;box-shadow:0 18px 48px #000b}
.ai-menu a:hover,.ai-menu button:hover{background:#00e70112}
.ai-side{background:#0d1711;border-color:#ffffff12}
.ai-side a[aria-current=page],.ai-side a.active{background:#00e70114;color:#aaffad;border-color:#00e70135}
.ai-drawer{background:#0d1711;border-color:#294331}
.ai-bottom{background:#0d1711ed;border-top:1px solid #ffffff14}
@media(max-width:760px){.ai-top{background:#0d1711f5}}
