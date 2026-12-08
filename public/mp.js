/* =====================================================================
   ASTRA LIVE · klient gier multiplayer: Crash, Ruletka Live, Jackpot Royale, Giełda, Rosyjska ruletka, Pękająca kra, Snake Arena
   Cała logika wyniku, losowanie i salda są po stronie bazy (mp_live.sql, mp_stocks.sql, mp_russian.sql, mp_floe.sql, mp_snake.sql).
   Ten plik tylko wyświetla stan serwera i wysyła zakłady.
   API: AstraMP.mount(containerEl, ctx), AstraMP.unmount(), AstraMP.register(def)
   ===================================================================== */
(() => {
'use strict';

{const s=document.createElement('style');s.textContent=`
.mp-tile.g-stocks{--g:#ffd76a44;--gb:#ffd76aaa}
.mp-stage.stock{aspect-ratio:16/10;min-height:340px;background:radial-gradient(120% 90% at 50% 100%,#0e3a2a55,transparent 70%),linear-gradient(180deg,#08131c,#050c13)}
@media(max-width:600px){.mp-stage.stock{aspect-ratio:4/3;min-height:300px}}
.mp-tape{position:absolute;left:0;right:0;top:0;height:30px;overflow:hidden;z-index:4;background:#000a;border-bottom:1px solid #ffffff1a;pointer-events:none;display:flex;align-items:center}
.mp-tape-in{display:flex;gap:28px;white-space:nowrap;padding-left:16px;animation:mpTape 38s linear infinite;font:800 12px ui-monospace,Menlo,Consolas,monospace;will-change:transform}
.mp-tape-in .up{color:#00e701}.mp-tape-in .dn{color:#ed4163}
@keyframes mpTape{to{transform:translateX(-25%)}}
.mp-prog{position:absolute;left:0;right:0;top:30px;height:3px;background:#ffffff14;z-index:4;pointer-events:none}
.mp-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5dffa0,#ffd76a);box-shadow:0 0 10px #5dffa0aa;transition:width .25s linear}
.mp-stage.stock .mp-ring{top:56%}
.mp-msgs{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);z-index:9;display:grid;gap:10px;justify-items:center;pointer-events:none;width:max-content;max-width:92%}
.mp-msg{--c:#8fe8ff;min-width:200px;max-width:100%;padding:12px 24px;border-radius:18px;text-align:center;background:#0a1826f2;border:2px solid var(--c);
  box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 16%,transparent),0 0 40px color-mix(in srgb,var(--c) 50%,transparent);animation:mpMsg 2.5s cubic-bezier(.2,.9,.3,1.1) forwards}
.mp-msg.up{--c:#00e701}.mp-msg.dn{--c:#ed4163}.mp-msg.be{--c:#8fe8ff}.mp-msg.buy{--c:#5dffa0}.mp-msg.sell{--c:#ffd76a}
.mp-msg b{display:block;font-size:clamp(15px,3.6vw,20px);font-weight:900;letter-spacing:.06em;color:var(--c);text-shadow:0 0 16px var(--c)}
.mp-msg small{display:block;margin-top:3px;font:800 13px ui-monospace,Menlo,Consolas,monospace;color:#e6f1ff}
@keyframes mpMsg{0%{opacity:0;transform:scale(.6) translateY(14px)}12%{opacity:1;transform:scale(1.06)}20%{transform:scale(1)}82%{opacity:1}100%{opacity:0;transform:scale(.97) translateY(-14px)}}
.mp-trade{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:2px 0 4px}
.mp-trade button{position:relative;overflow:hidden;display:grid;justify-items:center;gap:2px;padding:14px 8px 12px;border:0;border-radius:18px;cursor:pointer;font-family:inherit;color:#fff;
  transition:transform .12s,box-shadow .12s,filter .2s,opacity .2s}
.mp-trade button .ic{font-size:20px;line-height:1}
.mp-trade button b{font-size:17px;font-weight:900;letter-spacing:.05em}
.mp-trade button small{font-size:11px;font-weight:800;opacity:.85}
.mp-trade button:before{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,#ffffff55 50%,transparent 65%);transform:translateX(-130%);animation:mpSweep 2.6s ease-in-out infinite}
.mp-trade .mp-buy{color:#032210;background:linear-gradient(180deg,#8dffae,#12b347 55%,#0b8a34);box-shadow:0 6px 0 #0a5e24,0 14px 28px -8px #00e70099,inset 0 2px 0 #ffffff77}
.mp-trade .mp-sell{background:linear-gradient(180deg,#ff9fae,#e2344f 55%,#b81f3a);box-shadow:0 6px 0 #7a0f22,0 14px 28px -8px #ed416399,inset 0 2px 0 #ffffff66}
.mp-trade .mp-sell.profit{color:#2c1d00;background:linear-gradient(180deg,#fff0a8,#f0ad2e 55%,#c98512);box-shadow:0 6px 0 #8a5a08,0 0 36px #ffd76acc,inset 0 2px 0 #ffffff88}
.mp-trade button:not(:disabled):hover{filter:brightness(1.08);transform:translateY(-2px)}
.mp-trade button:not(:disabled):active{transform:translateY(5px);box-shadow:0 1px 0 #0008,inset 0 2px 0 #ffffff44}
.mp-trade button:disabled{opacity:.38;cursor:not-allowed;filter:grayscale(.7);box-shadow:0 4px 0 #0006}
.mp-trade button:disabled:before{display:none}
@media(prefers-reduced-motion:reduce){.mp-tape-in,.mp-trade button:before{animation:none}}
.mp-trade.top{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:20;margin:10px 0 0;padding:8px;border-radius:22px;background:#07111ccc;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid #ffffff1f}
@media(max-width:600px){
.mp-stage.stock{aspect-ratio:auto;height:min(50vh,290px);min-height:230px}
.mp-trade.top{gap:8px;padding:6px;margin-top:8px}
.mp-trade.top button{padding:10px 6px 8px;border-radius:14px}
.mp-trade.top button .ic{display:none}
.mp-trade.top button b{font-size:16px}
.mp-main{min-width:0}
.mp-dock{margin:12px 0 0;display:grid;gap:14px}
.mp-dock .mp-cta{width:100%;margin:0 0 6px}
.mp-dock.in .mp-cta{display:none}
.mp-dock:not(.in) .mp-trade{display:none}
.mp-dock .mp-trade{margin:0;gap:12px}
.mp-stage.stock{aspect-ratio:auto;width:100%;min-width:0;height:min(40vh,270px);min-height:220px}
.mp-trade button .ic{display:none}
.mp-trade button{padding:10px 6px 8px;border-radius:14px}
}
`;document.head.appendChild(s);}

/* Pękająca kra: style */
{const s=document.createElement('style');s.textContent=`
.mp-tile.g-floe{--g:#5cc8ff44;--gb:#8fe8ffaa}
.mp-stage.fl{position:relative;aspect-ratio:4/3;min-height:340px;overflow:hidden;touch-action:manipulation;background:linear-gradient(180deg,#0a2a44,#041423)}
@media(max-width:600px){.mp-stage.fl{aspect-ratio:1/1;min-height:340px}}
.mp-stage.fl canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.fl-hud{position:absolute;left:10px;right:10px;top:8px;z-index:4;display:flex;justify-content:space-between;gap:8px;pointer-events:none}
.fl-hud>div{min-width:76px;padding:4px 12px;border-radius:12px;background:#02101cb8;border:1px solid #8fe8ff44;text-align:center}
.fl-hud small{display:block;font:800 9px Figtree,system-ui,sans-serif;letter-spacing:.2em;color:#8fd3f0}
.fl-hud b{font:900 17px Figtree,system-ui,sans-serif;color:#fff;font-variant-numeric:tabular-nums}
.fl-bar{position:absolute;left:10px;right:10px;bottom:10px;margin:0 auto;z-index:5;max-width:520px;height:38px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:99px;overflow:hidden;background:#02101ccc;border:2px solid #8fe8ff55;pointer-events:none;transition:border-color .2s,box-shadow .2s}
.fl-bar i{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left;transform:scaleX(var(--p,0));background:linear-gradient(90deg,#1c6fa3,#5cc8ff);opacity:.55}
.fl-bar span{position:relative;display:block;max-width:100%;line-height:1.2;text-align:center;padding:0 14px;box-sizing:border-box;color:#e6f6ff;font:800 14px Figtree,system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fl-layer{position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden}
.fl-tok{position:absolute;left:0;top:0;will-change:transform}
.fl-tok .av{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#16384f;border:3px solid var(--c,#fff);box-sizing:border-box;box-shadow:0 3px 8px #0009;color:#fff;font:900 14px Figtree,system-ui,sans-serif}
.fl-tok .av>*{max-width:100%;max-height:100%}
.fl-tok.me .av{border-color:#ffd76a;box-shadow:0 0 0 2px #ffd76a66,0 0 16px #ffd76acc}
.fl-nm{position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:2px;max-width:92px;padding:1px 7px;border-radius:99px;background:#02101ccc;color:#fff;font:800 10px Figtree,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:1px solid #ffffff33}
.fl-tok.me .fl-nm{color:#ffd76a;border-color:#ffd76a88}
.fl-crown{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);font-size:18px;line-height:1;display:none;filter:drop-shadow(0 2px 4px #000a)}
.fl-tok.win .fl-crown{display:block}
.fl-tok.drown .av,.fl-tok.drown .fl-nm{animation:flDrown 1.2s ease-in forwards}
@keyframes flDrown{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(0,40%) scale(.3)}}
.fl-tok.drown .fl-nm{animation-name:flDrownN}
@keyframes flDrownN{0%{opacity:1}100%{opacity:0}}
.fl-bar.go{border-color:#5dffa0;box-shadow:0 0 20px #5dffa066}
.fl-bar.go i{background:linear-gradient(90deg,#0e8a52,#5dffa0)}
.fl-bar.warn{border-color:#ffd76a;box-shadow:0 0 20px #ffd76a66}
.fl-bar.warn i{background:linear-gradient(90deg,#b8791a,#ffd76a)}
.fl-bar.dead{border-color:#ff5a72;box-shadow:0 0 22px #ff5a7288}
.fl-bar.dead i{background:#ff5a72}
.fl-bar.win{border-color:#ffd76a;box-shadow:0 0 26px #ffd76aaa}
.fl-bar.win i{background:linear-gradient(90deg,#b8791a,#ffd76a)}
.fl-bar.win span{color:#ffe9a8}
`;document.head.appendChild(s);}

/* Rosyjska ruletka: style */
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

/* Snake Arena: style (v2) */
{const s=document.createElement('style');s.textContent='.mp-tile.g-snake{--g:#5dffa044;--gb:#5dffa0aa}';document.head.appendChild(s);}
/* Snake gra się w osobnym Shadow DOM: style strony nie mają do niej dostępu */
const SNCSS=`
:host{display:block;font-family:Figtree,system-ui,sans-serif;color:#e6f1ff}
*,*:before,*:after{box-sizing:border-box}
button,input{font-family:inherit}
@keyframes snIn{from{opacity:0}}
@keyframes snFloat{50%{transform:translateY(-6px)}}
.mut{color:#8aa0b6;font-size:13px}
.mp-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8}
.sn-cta{width:100%;padding:15px 20px;border:0;border-radius:16px;font:900 17px Figtree,system-ui,sans-serif;color:#05220f;cursor:pointer;background:linear-gradient(180deg,#8dffae,#12b347 55%,#0b8a34);box-shadow:0 6px 0 #0a5e24,0 14px 28px -8px #00e70099,inset 0 2px 0 #ffffff77;transition:transform .1s,box-shadow .1s}
.sn-cta:active{transform:translateY(5px);box-shadow:0 1px 0 #0a5e24}
.sn-cta:disabled{opacity:.5;cursor:not-allowed}
.sn-quick{display:flex;gap:6px}
.sn-quick button{flex:1;padding:9px 0;border-radius:10px;border:1px solid #2d4d6b;background:#0d1d2d;color:#cfe3f5;font:800 12px Figtree,system-ui,sans-serif;cursor:pointer}
.sn-quick button:active{background:#16304a}
.sn-stage:before,.sn-stage:after{content:none!important}
.sn-stage{position:relative;border:1px solid #ffffff14;aspect-ratio:auto;height:min(78vh,720px);min-height:460px;cursor:crosshair;background:#04080f;touch-action:none;overflow:hidden;border-radius:22px;-webkit-user-select:none;user-select:none}
.sn-stage canvas#cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.sn-glass{background:linear-gradient(160deg,#0d1a2bd9,#06101bcc);border:1px solid #ffffff1f;box-shadow:0 10px 30px -10px #000}
.sn-vig{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;border-radius:inherit;box-shadow:inset 0 0 90px 12px #ff3b5cb8;transition:opacity .15s}
.sn-hud{position:absolute;left:12px;top:12px;z-index:3;pointer-events:none;display:grid;gap:8px}
.sn-money{padding:10px 16px;border-radius:18px}
.sn-money small{display:block;font:800 10px Figtree,system-ui,sans-serif;letter-spacing:.16em;color:#8aa0b6}
.sn-money b{display:inline-block;font:900 30px/1.1 Figtree,system-ui,sans-serif;color:#ffd76a;font-variant-numeric:tabular-nums;text-shadow:0 0 18px #ffd76a77;transition:transform .15s}
.sn-money b.bump{animation:snBump .28s}
@keyframes snBump{40%{transform:scale(1.18);color:#fff}}
.sn-money em{font-style:normal;font-size:13px;font-weight:800;margin-left:8px}
.sn-money em.up{color:#5dffa0}.sn-money em.dn{color:#ff8a9c}
.sn-rank:empty{display:none}
.sn-rank{padding:6px 14px;border-radius:99px;font:800 12px Figtree,system-ui,sans-serif;color:#cfe3f5;width:max-content}
.sn-lb{position:absolute;right:12px;top:12px;z-index:3;pointer-events:none;min-width:158px;max-width:46vw;padding:10px 12px;border-radius:18px;font-size:12px}
.sn-lb h4{margin:0 0 6px;font:800 10px Figtree,system-ui,sans-serif;letter-spacing:.16em;color:#8aa0b6}
.sn-lb div{display:flex;justify-content:space-between;gap:10px;padding:3px 6px;margin:0 -6px;border-radius:8px;font-weight:700;color:#dfe8f5;transition:background .3s}
.sn-lb div span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sn-lb div.me{color:#5dffa0;background:#5dffa01c}.sn-lb div b{color:#ffd76a;font-variant-numeric:tabular-nums}
.sn-map{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;z-index:3;width:96px;height:96px;border-radius:50%;pointer-events:none;background:#06101bb3;border:1px solid #ffffff2a;box-shadow:0 0 24px #000a,inset 0 0 18px #5dffa012}
.sn-warn{position:absolute;left:50%;top:76px;transform:translateX(-50%);z-index:4;pointer-events:none;padding:7px 18px;border-radius:99px;background:#3a0a14ee;border:2px solid #ff3b5c;color:#ffb3c0;font:900 13px Figtree,system-ui,sans-serif;letter-spacing:.1em;opacity:0;transition:opacity .2s;animation:snBlink .5s infinite alternate}
.sn-warn.on{opacity:1}
@keyframes snBlink{to{box-shadow:0 0 26px #ff3b5ccc}}
.sn-ctl{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:flex-end;padding:0 16px 18px;pointer-events:none}
.sn-ctl button{pointer-events:auto;border:0;font:900 15px Figtree,system-ui,sans-serif;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none;transition:transform .1s,box-shadow .1s,filter .2s}
#bBoost{position:relative;width:88px;height:88px;border-radius:50%;font-size:36px;color:#3a2400;background:radial-gradient(circle at 35% 30%,#fff2b8,#ffc93c 55%,#e0900a);box-shadow:0 7px 0 #8a5a08,0 14px 30px #000b,0 0 0 4px #ffffff22}
#bBoost:after{content:"";position:absolute;inset:-8px;border-radius:50%;border:3px solid #ffd76a;opacity:0;transform:scale(.8)}
#bBoost.on{transform:translateY(5px);box-shadow:0 2px 0 #8a5a08,0 0 40px #ffc93ccc}
#bBoost.on:after{opacity:.9;transform:scale(1.15);transition:.25s}
#bOut{position:relative;overflow:hidden;padding:15px 22px;border-radius:20px;color:#06210f;background:linear-gradient(180deg,#b6ff9b,#3fcf55);box-shadow:0 6px 0 #1f7a33,0 12px 26px #000a}
#bOut:before{content:"";position:absolute;left:0;top:0;bottom:0;width:calc(var(--p,0)*100%);background:#ffffff66;transition:width .1s linear}
#bOut.arm{background:linear-gradient(180deg,#ffd0d8,#ed4163);color:#2a0209;box-shadow:0 6px 0 #8a1226,0 12px 26px #000a}
#bOut:active{transform:translateY(4px)}
.sn-lobby,.sn-over{position:absolute;inset:0;z-index:6;display:grid;place-items:center;padding:14px;background:radial-gradient(circle at 50% 40%,#0b1a2b99,#02060bdd);animation:snIn .4s both;overflow:auto}
.sn-lobby[hidden],.sn-over[hidden],.sn-hud[hidden],.sn-lb[hidden],.sn-map[hidden],.sn-ctl[hidden]{display:none}
.sn-card{width:min(420px,100%);display:grid;gap:12px;padding:24px 20px 20px;border-radius:26px;text-align:center;background:linear-gradient(150deg,#18304a,#0b1623);border:1px solid #ffffff2a;box-shadow:0 40px 80px -20px #000,0 0 0 1px #5dffa022,inset 0 1px 0 #ffffff22;animation:snCard .6s cubic-bezier(.2,1.2,.3,1) both}
@keyframes snCard{from{opacity:0;transform:translateY(30px) scale(.92)}}
.sn-card h3{margin:0;font:900 30px Figtree,system-ui,sans-serif;background:linear-gradient(90deg,#5dffa0,#8fe8ff,#ffd76a);-webkit-background-clip:text;background-clip:text;color:transparent;background-size:200%;animation:snShine 4s linear infinite}
@keyframes snShine{to{background-position:200%}}
.sn-card p{margin:0;color:#b1bad3;font-size:13.5px;line-height:1.55}
.sn-card label{display:grid;gap:6px;text-align:left;font-size:12px;font-weight:700;color:#b1bad3}
.sn-card input{width:100%;padding:13px 14px;border-radius:14px;border:1px solid #2d4d6b;background:#09141f;color:#fff;font-size:18px;font-weight:800;transition:border-color .2s,box-shadow .2s}
.sn-card input:focus{outline:0;border-color:#5dffa0;box-shadow:0 0 0 3px #5dffa033}
.sn-ico{font-size:54px;line-height:1;filter:drop-shadow(0 8px 14px #5dffa055);animation:snFloat 3.6s ease-in-out infinite}
.sn-note{color:#8aa0b6;font-size:12px;line-height:1.5}
.sn-keys{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}
.sn-keys span{padding:5px 10px;border-radius:99px;background:#ffffff12;color:#cfe3f5;font:800 11px Figtree,system-ui,sans-serif}
.sn-card.dead h3{background:none;color:#ed4163}.sn-card.out h3{background:none;color:#5dffa0}
.sn-card b.g{color:#ffd76a}
.sn-big{font:900 44px Figtree,system-ui,sans-serif;color:#ffd76a;text-shadow:0 0 24px #ffd76a66;font-variant-numeric:tabular-nums}
.sn-card.dead .sn-big{color:#ff8a9c;text-shadow:0 0 24px #ed416366}
@media(max-width:600px){.sn-stage{height:calc(100vh - 270px);height:calc(100svh - 270px);min-height:380px;border-radius:18px}.sn-lb{min-width:124px;font-size:11px}.sn-money b{font-size:24px}.sn-map{width:76px;height:76px}#bBoost{width:80px;height:80px}.sn-warn{top:96px}}
@media(prefers-reduced-motion:reduce){.sn-ico,.sn-card,.sn-card h3,.sn-warn{animation:none}}
`;

/* Stół ruletki jak na stronie głównej (styl wstrzykiwany z JS, żeby nie zależeć od cache CSS) */
{const s=document.createElement('style');s.textContent=`
.mp .mp-felt{container-type:inline-size;padding:10px 10px 16px;background:#0b6b3a;border:5px solid #6b3f1c;border-top-color:#a8703a;border-bottom-color:#3d210c;border-radius:16px;box-shadow:0 0 0 2px #d4af55,0 10px 0 #2a1607,0 24px 30px #000c,inset 0 4px 14px #0008;margin-bottom:14px}
.mp .mp-felt .mp-board{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:40px;gap:3px}
.mp .mp-felt .mp-c{grid-column:var(--c);grid-row:var(--r);min-width:0;width:auto;height:auto;margin:0;padding:0;border:1px solid #ffffffaa;border-radius:3px;background-image:none;background-color:#0d7a43;color:#fff;font:800 13px Figtree,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;line-height:1}
.mp .mp-felt .mp-c.r{background-color:#c01f33}
.mp .mp-felt .mp-c.b{background-color:#15151b}
.mp .mp-felt .mp-c.g{background-color:#0d8f43}
.mp .mp-felt .mp-c.z{grid-column:1;grid-row:1/span 3}
.mp .mp-felt .mp-c.cl{grid-column:14;grid-row:var(--r)}
.mp .mp-felt .mp-c.dz{grid-column:var(--c)/span 4;grid-row:4;margin-top:4px}
.mp .mp-felt .mp-c.out{grid-column:var(--c)/span 2;grid-row:5}
.mp .mp-felt .mp-c.z,.mp .mp-felt .mp-c.cl,.mp .mp-felt .mp-c.dz,.mp .mp-felt .mp-c.out{--edge:#04401f;border-color:#e8c97a;border-radius:7px;background-image:linear-gradient(160deg,#ffffff4d,#ffffff0d 45%,#00000059);box-shadow:inset 0 2px 0 #ffffff66,0 5px 0 var(--edge),0 8px 8px #0009;transform:translateY(-3px);text-shadow:0 2px 2px #000a;transition:transform .08s,box-shadow .08s}
.mp .mp-felt .mp-c.out.r{--edge:#6d0d18}
.mp .mp-felt .mp-c.out.b{--edge:#000}
.mp .mp-felt .mp-c.z:active:not(:disabled),.mp .mp-felt .mp-c.cl:active:not(:disabled),.mp .mp-felt .mp-c.dz:active:not(:disabled),.mp .mp-felt .mp-c.out:active:not(:disabled){transform:translateY(1px);box-shadow:inset 0 2px 0 #ffffff44,0 1px 0 var(--edge)}
.mp .mp-felt .mp-c.hit{animation:none;outline:3px solid #ffd76a;outline-offset:-1px;box-shadow:0 0 16px 3px #ffd76a,0 5px 0 var(--edge,#0000)}
.mp .mp-felt .mp-c .mp-st{display:none;right:auto;bottom:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:28px;height:28px;min-width:0;padding:0;border-radius:50%;background:#ffd04a;color:#222;border:3px dashed #fff;font:800 10px Figtree,system-ui,sans-serif;box-shadow:0 2px 5px #000a;pointer-events:none;z-index:1;writing-mode:horizontal-tb}
.mp .mp-felt .mp-c .mp-st.has{display:grid;place-items:center}
@container (max-width:520px){
.mp .mp-felt .mp-c.dz .mp-st{left:50%;top:84%}
.mp .mp-felt .mp-c.out .mp-st{left:50%;top:76%}
.mp .mp-felt .mp-c.cl .mp-st{left:50%;top:50%}
.mp .mp-felt .mp-board{grid-template-columns:44px repeat(3,minmax(0,1fr)) 44px;grid-auto-rows:34px;max-width:360px;margin:0 auto}
.mp .mp-felt .mp-c{grid-column:var(--vc);grid-row:var(--vr)}
.mp .mp-felt .mp-c.z{grid-column:2/span 3;grid-row:1}
.mp .mp-felt .mp-c.cl{grid-column:var(--vc);grid-row:var(--vr)}
.mp .mp-felt .mp-c.dz{grid-column:1;grid-row:calc(2 + var(--i)*4)/span 4;writing-mode:vertical-rl;margin-top:0}
.mp .mp-felt .mp-c.out{grid-column:5;grid-row:calc(2 + var(--i)*2)/span 2;writing-mode:vertical-rl}
}
.mp .mp-casino{position:relative;padding:22px 16px 14px;border-radius:26px;background:linear-gradient(180deg,#8a5a2b,#4a2810 40%,#2a1407);box-shadow:0 30px 60px -20px #000,inset 0 2px 0 #d9a066,inset 0 -3px 6px #000a;border:0}
.mp .mp-casino:before{content:"";position:absolute;inset:0;border-radius:26px;pointer-events:none;background:repeating-linear-gradient(92deg,#ffffff08 0 2px,transparent 2px 7px),repeating-linear-gradient(88deg,#0000001a 0 1px,transparent 1px 11px)}
.mp .mp-casino .mp-felt{position:relative;margin:0;border:0;border-radius:16px;padding:14px 10px 18px;background:radial-gradient(120% 90% at 50% 20%,#14925a,#0b6b3a 55%,#064427),#0b6b3a;box-shadow:inset 0 0 0 2px #d4af55,inset 0 0 0 5px #0b6b3a,inset 0 0 0 6px #d4af5588,inset 0 10px 40px #000a}
.mp .mp-casino .mp-felt:before{content:"ASTRA  ROULETTE";display:block;text-align:center;font:900 12px Figtree,system-ui,sans-serif;letter-spacing:.5em;color:#e8c97a;opacity:.75;margin:0 0 10px;text-shadow:0 1px 0 #000a}
.mp .mp-felt .mp-c.cov{filter:brightness(1.5) saturate(1.2);box-shadow:0 0 0 2px #ffd76a,0 0 14px #ffd76acc;z-index:2}
.mp .mp-felt .mp-c.hov{outline:2px solid #ffd76a;outline-offset:-2px}
.mp .mp-felt .mp-c{cursor:pointer}
.mp .mp-felt .mp-c:disabled{cursor:not-allowed;opacity:.55}
.mp .mp-felt .mp-c .mp-st{width:30px;height:30px;border-radius:50%;border:3px dashed #ffffffcc;font:900 10px Figtree,system-ui,sans-serif;color:#111;background:var(--cc,#f5f5f5);box-shadow:0 1px 0 #0008,0 3px 0 var(--cd,#999),0 5px 6px #000a,inset 0 0 0 2px var(--cc,#fff);animation:mpChipIn .35s cubic-bezier(.2,1.6,.4,1)}
@container (min-width:521px){
.mp .mp-felt .mp-c.dz .mp-st,.mp .mp-felt .mp-c.out .mp-st,.mp .mp-felt .mp-c.cl .mp-st{left:84%}
}
.mp .mp-felt .mp-c .mp-st[data-t="1"]{--cc:#f2f2f2;--cd:#9a9a9a}
.mp .mp-felt .mp-c .mp-st[data-t="2"]{--cc:#e23b3b;--cd:#8a1515;color:#fff}
.mp .mp-felt .mp-c .mp-st[data-t="3"]{--cc:#2a9d4b;--cd:#0d5a24;color:#fff}
.mp .mp-felt .mp-c .mp-st[data-t="4"]{--cc:#2a2a33;--cd:#000;color:#fff}
.mp .mp-felt .mp-c .mp-st[data-t="5"]{--cc:#7a3bd1;--cd:#401a80;color:#fff}
.mp .mp-felt .mp-c .mp-st[data-t="6"]{--cc:#f0b429;--cd:#8a5e08;color:#2c1d00}
.mp .mp-felt .mp-c .mp-st.big{box-shadow:0 1px 0 #0008,0 3px 0 var(--cd),0 6px 0 var(--cc),0 8px 0 var(--cd),0 11px 8px #000a,inset 0 0 0 2px var(--cc)}
@keyframes mpChipIn{from{transform:translate(-50%,-190%) scale(1.5);opacity:0}}
.mp-rack{display:flex;justify-content:center;flex-wrap:wrap;gap:8px 10px;padding:14px 8px 4px;position:relative}
.mp-rack button{--cc:#f2f2f2;--cd:#9a9a9a;position:relative;width:52px;height:52px;border-radius:50%;padding:0;cursor:pointer;border:4px dashed #ffffffd9;background:var(--cc);color:#111;font:900 13px Figtree,system-ui,sans-serif;
  box-shadow:0 4px 0 var(--cd),0 8px 10px #000b,inset 0 0 0 3px var(--cc),inset 0 0 0 5px #00000022;transition:transform .15s,box-shadow .15s}
.mp-rack button:before{content:"";position:absolute;inset:7px;border-radius:50%;border:1px solid #00000033}
.mp-rack button:hover{transform:translateY(-4px)}
.mp-rack button.on{transform:translateY(-8px) scale(1.12);box-shadow:0 4px 0 var(--cd),0 14px 16px #000c,0 0 0 3px #ffd76a,0 0 22px #ffd76a}
.mp-rack button[data-t="2"]{--cc:#e23b3b;--cd:#8a1515;color:#fff}.mp-rack button[data-t="3"]{--cc:#2a9d4b;--cd:#0d5a24;color:#fff}
.mp-rack button[data-t="4"]{--cc:#2a2a33;--cd:#000;color:#fff}.mp-rack button[data-t="5"]{--cc:#7a3bd1;--cd:#401a80;color:#fff}.mp-rack button[data-t="6"]{--cc:#f0b429;--cd:#8a5e08;color:#2c1d00}
.mp-flychip{position:fixed;z-index:100003;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;pointer-events:none;border:3px dashed #ffffffcc;background:var(--cc,#fff);box-shadow:0 6px 10px #000b}
.mp-tot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:10px 4px 0;padding:8px 14px;border-radius:99px;background:#0008;border:1px solid #d4af5566;color:#e8c97a;font-weight:800;font-size:13px}
.mp-clear{padding:8px 14px;border-radius:99px;border:1px solid #ff8a9c88;background:#3a1220;color:#ffb3c0;font:800 12px Figtree,system-ui,sans-serif;cursor:pointer;white-space:nowrap}.mp-clear:disabled{opacity:.4;cursor:not-allowed}.mp-clear:active:not(:disabled){transform:scale(.95)}
.mp-tot b{color:#fff;font-variant-numeric:tabular-nums}
@media(prefers-reduced-motion:reduce){.mp .mp-felt .mp-c .mp-st{animation:none}}
`;document.head.appendChild(s);}

const CHIPS = [1, 5, 10, 25, 100, 500];
const tier = v => v >= 1000 ? 6 : v >= 500 ? 5 : v >= 100 ? 4 : v >= 25 ? 3 : v >= 5 ? 2 : 1;
const chipTxt = v => v >= 10000 ? Math.round(v / 1000) + 'k' : v >= 1000 ? Math.round(v / 100) / 10 + 'k' : String(v);
const GAMES = [
  { id: 'crash', ico: '🚀', name: 'Crash', cls: 'g-crash', tag: 'Rakieta leci, mnożnik rośnie. Wypłać zanim eksploduje, a wszyscy gracze lecą razem.' },
  { id: 'roulette', ico: '🎡', name: 'Ruletka Live', cls: 'g-roulette', tag: 'Jeden wspólny stół, jedno losowanie dla wszystkich. Europejska, 37 pól.' },
  { id: 'jackpot', ico: '💎', name: 'Jackpot Royale', cls: 'g-jackpot', tag: 'Wszyscy wrzucają do jednej puli. Im większy wkład, tym większa szansa.' },
  { id: 'stocks', ico: '📈', name: 'Giełda', cls: 'g-stocks', tag: 'Kupuj i sprzedawaj w trakcie sesji, ile razy chcesz. Wykres świecowy na żywo.' },
  { id: 'russian', ico: '🔫', name: 'Rosyjska ruletka', cls: 'g-rr', tag: 'Rewolwer ma 6 komór i jedną kulę. Gracze naciskają spust po kolei, kto przeżyje, dzieli pulę.' },
  { id: 'floe', ico: '🧊', name: 'Pękająca kra', cls: 'g-floe', tag: 'Wszyscy stoją na jednej krze. Co rundę pęka kilka pól, a Ty masz chwilę, żeby skoczyć na bezpieczne. Ostatni na krze dzielą pulę.' },
  { id: 'snake', ico: '🐍', name: 'Snake Arena', cls: 'g-snake', tag: 'Węże na żywo: jedz kulki-pieniądze, rośnij i wypłać w dowolnej chwili. Wpadniesz w cudze ciało, tracisz wszystko.' }
];
const BET_SECS = { crash: 8, roulette: 20, jackpot: 25, stocks: 10, russian: 20, floe: 15 };
const SPIN_MS = { roulette: 8000, jackpot: 7000 };
const PALETTE = ['#ff5a72', '#ffd76a', '#5dffa0', '#8fe8ff', '#c06bff', '#ff9f5a', '#5db3ff', '#ff7ac8', '#b6ff00', '#7dffc8', '#ffb347', '#9b5cff'];
const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const covers = k => { let a = []; const m = /^n(\d+)$/.exec(k); if (m) return [+m[1]];
  for (let n = 1; n <= 36; n++) { const ok = k === 'red' ? RED.has(n) : k === 'black' ? !RED.has(n) : k === 'even' ? n % 2 === 0 : k === 'odd' ? n % 2 === 1 : k === 'low' ? n <= 18 : k === 'high' ? n >= 19 : k === 'd1' ? n <= 12 : k === 'd2' ? n > 12 && n <= 24 : k === 'd3' ? n > 24 : k === 'c1' ? n % 3 === 1 : k === 'c2' ? n % 3 === 2 : k === 'c3' ? n % 3 === 0 : false; if (ok) a.push(n); }
  return a; };
const numCol = n => n === 0 ? 'g' : RED.has(n) ? 'r' : 'b';
const ERR = {
  insufficient_funds: 'Za mało salda.', mp_closed: 'Zakłady są już zamknięte.', bad_amount: 'Stawka musi mieścić się w przedziale 1–10 000 PLN*.',
  bad_auto: 'Auto-wypłata: od 1.01× do 1000×.', already_bet: 'Masz już zakład w tej rundzie.', mp_full: 'Stół jest pełny.',
  too_late: 'Za późno, rakieta już wybuchła.', no_bet: 'Nie masz zakładu w tej rundzie.', already_cashed: 'Już wypłacono.',
  bad_kind: 'Nieprawidłowy zakład.', too_many: 'Przekroczono limit zakładów w tej rundzie.', banned: 'Konto zablokowane.', locked: 'Zakładu nie można już wycofać.',
  already_holding: 'Masz już akcje.', no_shares: 'Nie masz akcji do sprzedaży.', too_fast: 'Zbyt szybko, poczekaj chwilę.',
  bad_stake: 'Wpisowe do areny: 10–5 000 PLN*.', already_in: 'Masz już aktywnego węża w arenie.', not_alive: 'Twój wąż już nie żyje.', too_early: 'Poczekaj kilka sekund przed wypłatą.'
};

let C = null, root = null, game = null, off = 0, lastBal = null;
const now = () => Date.now() + off;
const fmt = n => Number(n || 0).toLocaleString('pl-PL');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const q = (s, r) => (r || root).querySelector(s);
const reduce = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (_) { return false; } };
const mult = t => Math.floor(100 * Math.exp(0.07 * Math.max(0, t))) / 100;
const em = x => { const m = (x && x.message) || ''; for (const k in ERR) if (m.includes(k)) return ERR[k]; return C.errMsg(x); };

/* ---------- efekty ---------- */
function countUp(el, a, b, d) {
  const t0 = performance.now();
  (function f(t) {
    const p = clamp((t - t0) / d, 0, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(Math.round(a + (b - a) * e));
    if (p < 1 && el.isConnected) requestAnimationFrame(f);
  })(t0);
}
function burst(host, n) {
  if (reduce()) return;
  const c = document.createElement('canvas'); c.className = 'mp-fx'; host.appendChild(c);
  const w = c.width = host.clientWidth, h = c.height = host.clientHeight, x = c.getContext('2d');
  const col = ['#ffd76a', '#8fe8ff', '#5dffa0', '#ff6b7d', '#ffffff'], P = [];
  for (let i = 0; i < (n || 110); i++) {
    const a = Math.random() * 6.283, s = 3 + Math.random() * 8;
    P.push({ x: w / 2, y: h / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, r: 2 + Math.random() * 4, c: col[i % 5], l: 1 });
  }
  let last = performance.now();
  (function f(t) {
    const dt = Math.min(2, (t - last) / 16); last = t; x.clearRect(0, 0, w, h); let alive = 0;
    for (const p of P) {
      p.vy += 0.22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.l -= 0.011 * dt;
      if (p.l > 0) { alive++; x.globalAlpha = p.l; x.fillStyle = p.c; x.fillRect(p.x, p.y, p.r, p.r * 1.6); }
    }
    if (alive && c.isConnected) requestAnimationFrame(f); else c.remove();
  })(last);
}
function flash(host, kind) {
  const d = document.createElement('div'); d.className = 'mp-flash ' + kind; host.appendChild(d); setTimeout(() => d.remove(), 750);
}
function popNum(host, text) {
  const d = document.createElement('div'); d.className = 'mp-pop'; d.textContent = text; host.appendChild(d); setTimeout(() => d.remove(), 950);
}
function launch(host, title, sub) {
  const d = document.createElement('div'); d.className = 'mp-launch';
  d.innerHTML = '<b>' + C.esc(title) + '</b><small>' + C.esc(sub || '') + '</small>'; host.appendChild(d); setTimeout(() => d.remove(), 1600);
}
const RING = '<svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="44"/><circle class="fg" cx="50" cy="50" r="44"/></svg><div><b>0</b><small>start za</small></div>';
function ringSet(el, frac, num, label) {
  el.querySelector('.fg').style.strokeDashoffset = (276.5 * (1 - clamp(frac, 0, 1))).toFixed(1);
  const b = el.querySelector('b'); if (b.textContent !== num) b.textContent = num;
  const s = el.querySelector('small'); if (label != null && s.textContent !== label) s.textContent = label;
}
function syncBal() {
  const e = document.getElementById('mpBal'); if (!e) return;
  const v = Math.floor(C.balance());
  if (lastBal == null || lastBal === v) e.textContent = fmt(v); else countUp(e, lastBal, v, 700);
  lastBal = v;
}
function wireQuick(box, input) {
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    let v = Math.floor(+input.value || 0);
    if (b.dataset.q === 'half') v = Math.max(1, Math.floor(v / 2));
    else if (b.dataset.q === 'dbl') v *= 2;
    else if (b.dataset.q === 'max') v = Math.min(10000, Math.floor(C.balance()));
    else if (b.dataset.a) v += +b.dataset.a;
    input.value = clamp(v, 1, 10000); input.dispatchEvent(new Event('input'));
  });
}
const QUICK = '<div class="mp-quick"><button type="button" data-q="half">½</button><button type="button" data-q="dbl">2×</button><button type="button" data-a="10">+10</button><button type="button" data-a="100">+100</button><button type="button" data-q="max">MAX</button></div>';
const avatar = b => C.avH({ username: b.u, avatar: b.a });
/* Nie przerysowuj elementów, gdy treść się nie zmieniła (koniec z miganiem list i historii) */
const GUARD = ['hs', 'pl', 'sx', 'fd', 'od_', 'tg'];
function guardHtml(t) {
  if (t._guarded) return; t._guarded = true;
  const d = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  GUARD.forEach(k => {
    const el = t[k]; if (!el || el.__g) return; el.__g = true;
    Object.defineProperty(el, 'innerHTML', {
      configurable: true,
      get() { return d.get.call(this); },
      set(v) { if (this.__h === v) return; this.__h = v; d.set.call(this, v); }
    });
  });
}
/* ---------- baza stołu ---------- */
class Table {
  constructor(id) { this.id = id; this.s = null; this.dead = false; this.busy = false; this.pend = false; this.lastCd = 0; this.anim = this.anim.bind(this); }
  mount(el) {
    this.el = el; this.build();
    this.ch = C.sb.channel('mp-' + this.id + '-' + Math.random().toString(36).slice(2, 7))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mp_rounds', filter: 'game=eq.' + this.id }, () => this.kick())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mp_bets', filter: 'game=eq.' + this.id }, () => this.kick())
      .subscribe();
    this.raf = requestAnimationFrame(this.anim);
    this.loop();
  }
  async loop() { while (!this.dead) { await this.refresh(); await sleep(this.interval()); } }
  interval() { return 1500; }
  kick() { clearTimeout(this.kt); this.kt = setTimeout(() => this.refresh(), 90); }
  async refresh() {
    if (this.dead) return;
    if (this.busy) { this.pend = true; return; }
    this.busy = true;
    try {
      const t0 = Date.now(), s = await C.rpc('mp_state', { p_game: this.id }), t1 = Date.now();
      off = s.now - (t0 + t1) / 2;
      if (!this.dead) this.onState(s);
    } catch (x) {
      if (!this.dead && !this.warned) { this.warned = true; C.toast('ASTRA Live: ' + (/function|does not exist/i.test((x && x.message) || '') ? 'brak migracji mp_live.sql w bazie.' : em(x)), 1); }
    } finally { this.busy = false; if (this.pend && !this.dead) { this.pend = false; this.refresh(); } }
  }
  onState(s) {
    guardHtml(this);
    const p = this.s; this.s = s; const r = s.round, same = p && p.round.id === r.id;
    if (p && !same) { this.lastCd = 0; this.newRound(r); C.refresh().then(syncBal); }
    if (p && (!same || p.round.phase !== r.phase)) this.phase(same ? p.round.phase : 'x', r.phase, p);
    this.render();
  }
  mine() { return this.s ? this.s.bets.filter(b => b.me) : []; }
  newRound() {}
  phase(from, to, prev) {
    if (to === 'running') { C.sfx('open'); this.launchTxt(); }
    if (to === 'done' && from === 'running') {
      const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
      if (stake > 0) this.settleFx(stake, pay);
    }
  }
  launchTxt() { launch(this.st, 'START', 'Zakłady zamknięte'); }
  settleFx(stake, payout) {
    const net = payout - stake, st = this.st;
    const o = document.createElement('div'); o.className = 'mp-res ' + (net > 0 ? 'win' : net === 0 ? 'push' : 'lose');
    o.innerHTML = '<small>' + (net > 0 ? 'WYGRANA' : net === 0 ? 'ZWROT' : 'PRZEGRANA') + '</small><b>' + (net > 0 ? '+' : net < 0 ? '−' : '') + '<span>0</span> PLN*</b>';
    st.appendChild(o); countUp(o.querySelector('span'), 0, Math.abs(net), 900);
    if (net > 0) { C.sfx('success'); burst(st); flash(st, 'win'); }
    else if (net < 0) { C.sfx('error'); flash(st, 'lose'); st.classList.add('mp-shake'); setTimeout(() => st.classList.remove('mp-shake'), 600); }
    setTimeout(() => o.remove(), 3700);
    C.refresh().then(syncBal);
  }
  floatTxt(t) { const d = document.createElement('div'); d.className = 'mp-float'; d.textContent = t; this.st.appendChild(d); setTimeout(() => d.remove(), 1900); }
  countdown() {
    const r = this.s.round; if (r.phase !== 'betting' || !r.bet_end) return null;
    const left = (r.bet_end - now()) / 1000;
    const n = Math.ceil(left);
    if (left > 0 && left <= 3 && n !== this.lastCd) { this.lastCd = n; popNum(this.st, String(n)); C.sfx('tick'); }
    return left;
  }
  anim(t) { this.raf = requestAnimationFrame(this.anim); if (this.s && this.st && this.st.isConnected) this.frame(t); }
  fitCanvas() {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = this.st.clientWidth, H = this.st.clientHeight;
    if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) { this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); }
    const x = this.cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    return { x, W, H };
  }
  async act(fn, okSfx) {
    if (this.acting) return; this.acting = true; this.paint && this.paint();
    try { const r = await fn(); if (okSfx) C.sfx(okSfx); await this.refresh(); C.refresh().then(syncBal); return r; }
    catch (x) { C.toast(em(x), 1); C.sfx('error'); this.refresh(); }
    finally { this.acting = false; this.paint && this.paint(); }
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.kt);
    if (this.ch) { try { C.sb.removeChannel(this.ch); } catch (_) {} this.ch = null; }
  }
}

/* =====================================================================
   CRASH
   ===================================================================== */
class Crash extends Table {
  constructor() {
    super('crash'); this.parts = []; this.stars = [];
    for (let i = 0; i < 60; i++) this.stars.push({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + .3, p: Math.random() * 6 });
  }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 450 : 1500; }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="mp-mult" id="mm">1.00×</div><div class="mp-sub" id="ms"></div><div class="mp-ring" id="rg">' + RING + '</div></div>' +
      '<div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="50" inputmode="numeric"></label>' + QUICK +
      '<label>Auto-wypłata (×, opcjonalnie)<input id="au" type="number" min="1.01" max="1000" step="0.01" placeholder="np. 2.00" inputmode="decimal"></label>' +
      '<button class="mp-cta" id="go" type="button">Postaw</button></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze w rundzie</span><b id="pc">0</b></div><div class="mp-info"><span>Pula</span><b id="pt">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.mm = q('#mm', this.el); this.ms = q('#ms', this.el); this.rg = q('#rg', this.el);
    this.am = q('#am', this.el); this.au = q('#au', this.el); this.go = q('#go', this.el); this.pl = q('#pl', this.el); this.hs = q('#hs', this.el);
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => {
      const r = this.s && this.s.round; if (!r) return;
      if (r.phase === 'betting') {
        const au = parseFloat(this.au.value);
        this.act(() => C.rpc('mp_crash_bet', { p_amount: Math.floor(+this.am.value || 0), p_auto: au > 0 ? au : null }), 'open');
      } else if (r.phase === 'running') {
        this.act(async () => { const x = await C.rpc('mp_crash_cashout', {}); C.sfx('gem'); this.floatTxt('+' + fmt(x.payout) + ' PLN*  ·  ×' + Number(x.mult).toFixed(2)); return x; });
      }
    };
  }
  newRound() { this.parts.length = 0; this.boomed = false; }
  phase(from, to, prev) {
    if (to === 'running') { C.sfx('roll'); launch(this.st, 'START', 'Rakieta odpala!'); this.parts.length = 0; }
    if (to === 'done') {
      this.boomed = false; C.sfx('boom');
      const me = this.mine()[0]; if (me && me.c == null) { flash(this.st, 'lose'); this.st.classList.add('mp-shake'); setTimeout(() => this.st.classList.remove('mp-shake'), 600); }
      if (from === 'running') {
        const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
        if (stake > 0) setTimeout(() => this.settleFx(stake, pay), 500);
      }
    }
  }
  paint() {
    if (!this.s) return;
    const r = this.s.round, me = this.mine()[0], b = this.go; let txt, cls = 'mp-cta', dis = false;
    if (r.phase === 'betting') {
      if (me) { txt = 'Zakład przyjęty ✓  ' + fmt(me.m) + ' PLN*'; dis = true; cls += ' ok'; }
      else if (now() >= r.bet_end) { txt = 'Zakłady zamknięte'; dis = true; }
      else txt = 'Postaw ' + fmt(Math.floor(+this.am.value || 0)) + ' PLN*';
    } else if (r.phase === 'running') {
      if (me && me.c == null) { txt = 'Wypłać ' + fmt(Math.floor(me.m * mult((now() - r.start) / 1000))) + ' PLN*'; cls += ' cash'; }
      else if (me) { txt = 'Wypłacono ×' + Number(me.c).toFixed(2) + ' ✓'; dis = true; cls += ' ok'; }
      else { txt = 'Czekaj na następną rundę'; dis = true; }
    } else { txt = me ? (me.p > 0 ? 'Wygrałeś +' + fmt(me.p - me.m) + ' PLN*' : 'Przegrana') : 'Następna runda za chwilę'; dis = true; cls += me && me.p > 0 ? ' ok' : ''; }
    if (this.acting) dis = true;
    if (b.textContent !== txt) b.textContent = txt;
    if (b.className !== cls) b.className = cls;
    if (b.disabled !== dis) b.disabled = dis;
  }
  render() {
    const s = this.s, r = s.round;
    this.st.dataset.ph = r.phase;
    q('#pc', this.el).textContent = s.bets.length; q('#pt', this.el).textContent = fmt(r.pot) + ' PLN*';
    this.pl.innerHTML = s.bets.length ? s.bets.map(b => {
      const won = b.c != null;
      return '<div class="mp-row' + (b.me ? ' me' : '') + (won ? ' won' : r.phase === 'done' ? ' lost' : '') + '"><span class="av">' + avatar(b) + '</span><b>' + C.esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' +
        (won ? '×' + Number(b.c).toFixed(2) + ' · +' + fmt(b.p) + ' PLN*' : r.phase === 'done' ? '−' + fmt(b.m) + ' PLN*' : 'w grze…') + '</em></div>';
    }).join('') : '<p class="mp-empty">Brak zakładów. Bądź pierwszy!</p>';
    this.hs.innerHTML = s.history.map(h => { const v = Number(h && h.crash); return '<span class="' + (v < 2 ? 'lo' : v < 10 ? 'mi' : 'hi') + '">' + v.toFixed(2) + '×</span>'; }).join('');
    this.paint();
  }
  frame(t) {
    const r = this.s.round, { x, W, H } = this.fitCanvas();
    let el = 0, m = 1, crashed = false;
    if (r.phase === 'running') { el = Math.max(0, (now() - r.start) / 1000); m = mult(el); }
    else if (r.phase === 'done' && r.result) { m = Number(r.result.crash) || 1; el = Math.log(m) / 0.07; crashed = true; }
    // gwiazdy
    for (const s of this.stars) { x.globalAlpha = .25 + .45 * Math.abs(Math.sin(t / 900 + s.p)); x.fillStyle = '#cfefff'; x.fillRect(s.x * W, s.y * H, s.s, s.s); }
    x.globalAlpha = 1;
    const padL = 46, padB = 34, padT = 20, padR = 20;
    const maxT = Math.max(8, el * 1.12), maxLn = Math.max(Math.log(2), Math.log(Math.max(m, 1.01)) * 1.18);
    const px = tt => padL + tt / maxT * (W - padL - padR), py = mm => H - padB - Math.log(Math.max(mm, 1)) / maxLn * (H - padB - padT);
    // siatka
    x.strokeStyle = '#ffffff12'; x.lineWidth = 1; x.fillStyle = '#8aa0b6'; x.font = '11px system-ui'; x.textAlign = 'right';
    for (let k = 1; k <= 4; k++) { const mv = Math.exp(maxLn * k / 4), y = py(mv); x.beginPath(); x.moveTo(padL, y); x.lineTo(W - padR, y); x.stroke(); x.fillText(mv.toFixed(mv < 10 ? 2 : 0) + '×', padL - 6, y + 4); }
    let tipX = px(0), tipY = py(1), ang = -0.6;
    if (r.phase !== 'betting') {
      const N = 70; x.beginPath();
      for (let i = 0; i <= N; i++) { const tt = el * i / N, mv = Math.exp(0.07 * tt), X = px(tt), Y = py(mv); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      tipX = px(el); tipY = py(Math.exp(0.07 * el));
      const pe = Math.max(0, el - 0.15); ang = Math.atan2(tipY - py(Math.exp(0.07 * pe)), tipX - px(pe));
      const col = crashed ? '#ed4163' : m >= 5 ? '#ff7ad9' : m >= 2 ? '#ffd76a' : '#5dffa0';
      x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 22; x.stroke(); x.shadowBlur = 0;
      x.lineTo(tipX, H - padB); x.lineTo(px(0), H - padB); x.closePath();
      const g = x.createLinearGradient(0, padT, 0, H - padB); g.addColorStop(0, col + '44'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fill();
    }
    // spaliny i wybuch
    if (r.phase === 'running' && !reduce()) for (let i = 0; i < 2; i++) this.parts.push({ x: tipX, y: tipY, vx: -2 - Math.random() * 2, vy: 1 + Math.random() * 2, l: 1, c: Math.random() < .5 ? '#ffb347' : '#ff6a1a', r: 2 + Math.random() * 3 });
    if (crashed && !this.boomed) { this.boomed = true; if (!reduce()) for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, sp = 2 + Math.random() * 7; this.parts.push({ x: tipX, y: tipY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1.2, c: ['#ffd76a', '#ff6a1a', '#ed4163', '#fff'][i % 4], r: 2 + Math.random() * 4 }); } }
    this.parts = this.parts.filter(p => p.l > 0);
    for (const p of this.parts) { p.x += p.vx; p.y += p.vy; p.l -= .03; x.globalAlpha = clamp(p.l, 0, 1); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r * clamp(p.l, .2, 1), 0, 6.283); x.fill(); }
    x.globalAlpha = 1;
    // rakieta
    x.save(); x.translate(tipX, tipY);
    if (crashed) { x.font = (46 + Math.sin(t / 90) * 5) + 'px serif'; x.textAlign = 'center'; x.fillText('💥', 0, 14); }
    else { x.rotate(ang + Math.PI / 4); const bob = r.phase === 'betting' ? Math.sin(t / 260) * 4 : 0; x.font = '36px serif'; x.textAlign = 'center'; x.fillText('🚀', 0, 10 + bob); }
    x.restore();
    // teksty
    const cd = this.countdown();
    if (r.phase === 'betting') {
      const left = cd == null ? BET_SECS.crash : Math.max(0, cd);
      ringSet(this.rg, left / BET_SECS.crash, left.toFixed(1), 'start za');
      const sub = this.s.bets.length ? 'Zakłady otwarte' : 'Czekam na pierwszy zakład';
      if (this.ms.textContent !== sub) this.ms.textContent = sub;
    } else {
      const txt = m.toFixed(2) + '×'; if (this.mm.textContent !== txt) this.mm.textContent = txt;
      const cls = 'mp-mult' + (crashed ? ' crashed' : m >= 5 ? ' hot2' : m >= 2 ? ' hot' : ''); if (this.mm.className !== cls) this.mm.className = cls;
      const me = this.mine()[0];
      const sub = crashed ? 'Rakieta eksplodowała' : me && me.c == null ? 'Potencjalna wypłata: ' + fmt(Math.floor(me.m * m)) + ' PLN*' : '';
      if (this.ms.textContent !== sub) this.ms.textContent = sub;
    }
    this.paint();
  }
}

/* =====================================================================
   RULETKA
   ===================================================================== */
class Roulette extends Table {
  constructor() { super('roulette'); }
  build() {
    const cell = (k, t, cls, style) => '<button type="button" class="mp-c ' + (cls || '') + '" data-k="' + k + '"' + (style ? ' style="' + style + '"' : '') + '><span>' + t + '</span><i class="mp-st"></i></button>';
    let cells = cell('n0', '0', 'g z');
    for (let n = 1; n <= 36; n++) { const c = Math.ceil(n / 3), w = 3 - ((n - 1) % 3); cells += cell('n' + n, n, numCol(n), '--c:' + (c + 1) + ';--r:' + w + ';--vc:' + ((n - 1) % 3 + 2) + ';--vr:' + (c + 1)); }
    [1, 2, 3].forEach(i => cells += cell('c' + (4 - i), '2:1', 'o cl', '--c:14;--r:' + i + ';--vc:' + (5 - i) + ';--vr:14'));
    ['1. tuzin', '2. tuzin', '3. tuzin'].forEach((t, i) => cells += cell('d' + (i + 1), t, 'o dz', '--c:' + (2 + i * 4) + ';--i:' + i));
    [['low', '1–18'], ['even', 'Parzyste'], ['red', '◆', 'r'], ['black', '◆', 'b'], ['odd', 'Niepar.'], ['high', '19–36']].forEach((o, i) => cells += cell(o[0], o[1], 'out ' + (o[2] || 'o'), '--c:' + (2 + i * 2) + ';--i:' + i));
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage roul" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="mp-ring" id="rg">' + RING + '</div><div class="mp-rnum" id="rn"><span></span></div></div>' +
      '<div class="mp-hist" id="hs"></div>' +
      '<div class="mp-panel mp-casino"><div class="mp-felt"><div class="mp-board" id="bd">' + cells + '</div></div>' +
      '<div class="mp-rack" id="rk">' + CHIPS.map(v => '<button type="button" data-v="' + v + '" data-t="' + tier(v) + '" aria-label="Żeton ' + v + '">' + v + '</button>').join('') + '</div>' +
      '<div class="mp-tot"><span>Twoje żetony</span><b id="mt">0 PLN*</b><button type="button" class="mp-clear" id="clr" disabled>🧹 Wyczyść stół</button></div></div>' +
      '</div><aside class="mp-side"><div class="mp-panel"><label>Wartość żetonu (PLN*)<input id="am" type="number" min="1" max="10000" value="25" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Twoje zakłady</span><b id="my">0 PLN*</b></div><div class="mp-info"><span>Pula stołu</span><b id="pt">0 PLN*</b></div><small class="mp-empty" id="hint">Kliknij pole, aby postawić żeton. Wygrane wypłaca serwer po losowaniu.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze przy stole</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.rg = q('#rg', this.el); this.rn = q('#rn', this.el); this.hs = q('#hs', this.el); this.pl = q('#pl', this.el);
    this.am = q('#am', this.el); wireQuick(q('.mp-quick', this.el), this.am);
    const rack = q('#rk', this.el), syncRack = () => { const v = Math.floor(+this.am.value || 0); rack.querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.dataset.v === v)); };
    rack.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.am.value = b.dataset.v; syncRack(); C.sfx('click'); });
    this.am.addEventListener('input', syncRack); this.am.value = 25; syncRack();
    this.clr = q('#clr', this.el); this.clr.onclick = () => this.act(async () => { const x = await C.rpc('mp_roulette_clear', {}); C.toast('Zwrócono ' + fmt(x.refund) + ' PLN* na saldo'); return x; }, 'click');
    const board = q('#bd', this.el), setCov = (k, on) => { const set = on ? covers(k) : []; board.querySelectorAll('.mp-c').forEach(c => { const m = /^n(\d+)$/.exec(c.dataset.k); c.classList.toggle('cov', !!m && set.includes(+m[1])); c.classList.toggle('hov', on && c.dataset.k === k); }); };
    board.addEventListener('pointerover', e => { const b = e.target.closest('.mp-c'); if (e.pointerType !== 'touch') setCov(b && !b.disabled ? b.dataset.k : '', !!(b && !b.disabled)); });
    board.addEventListener('pointerleave', () => setCov('', false));
    this.el.addEventListener('click', e => {
      const b = e.target.closest('.mp-c'); if (!b || b.disabled || !this.s) return;
      const amt = Math.floor(+this.am.value || 0), from = rack.querySelector('button.on') || rack.firstChild;
      this.fly(from, b, amt);
      this.act(async () => { await C.rpc('mp_roulette_bet', { p_kind: b.dataset.k, p_amount: amt }); }, 'flip');
    });
  }
  fly(from, to, amt) {
    if (reduce() || !from) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), d = document.createElement('div');
    d.className = 'mp-flychip'; d.style.setProperty('--cc', getComputedStyle(from).getPropertyValue('--cc') || '#fff');
    d.style.left = a.left + a.width / 2 + 'px'; d.style.top = a.top + a.height / 2 + 'px'; document.body.appendChild(d);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const an = d.animate([{ transform: 'translate(0,0) scale(1.5)' }, { transform: 'translate(' + dx * .5 + 'px,' + (dy * .5 - 50) + 'px) scale(1.2)', offset: .55 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,.6,.4,1)' });
    an.onfinish = () => d.remove(); setTimeout(() => d.remove(), 600);
  }
  paint() { if (!this.s || !this.clr) return; const r = this.s.round; this.clr.disabled = !(r.phase === 'betting' && r.bet_end && now() < r.bet_end) || !this.mine().length || !!this.acting; }
  launchTxt() { launch(this.st, 'KRĘCIMY!', 'Zakłady zamknięte'); }
  phase(from, to, prev) { C.sfx(to === 'running' ? 'roll' : 'click'); super.phase(from, to, prev); }
  render() {
    const s = this.s, r = s.round, mine = this.mine(), open = r.phase === 'betting' && r.bet_end && now() < r.bet_end;
    this.st.dataset.ph = r.phase;
    const byKind = {}; mine.forEach(b => byKind[b.k] = b.m);
    this.el.querySelectorAll('.mp-c').forEach(c => {
      const v = byKind[c.dataset.k], i = c.querySelector('.mp-st');
      i.textContent = v ? chipTxt(v) : ''; i.classList.toggle('has', !!v); i.classList.toggle('big', v >= 100); if (v) i.dataset.t = tier(v);
      c.disabled = !open;
      const win = r.phase !== 'betting' && r.result && Number(r.result.n);
      c.classList.toggle('hit', r.phase === 'done' && c.dataset.k === 'n' + win);
    });
    q('#my', this.el).textContent = fmt(mine.reduce((a, b) => a + b.m, 0)) + ' PLN*'; q('#mt', this.el).textContent = fmt(mine.reduce((a, b) => a + b.m, 0)) + ' PLN*'; this.paint();
    q('#pt', this.el).textContent = fmt(r.pot) + ' PLN*';
    // gracze (zagregowani)
    const by = new Map(); s.bets.forEach(b => { const o = by.get(b.u) || { b, total: 0, pay: 0, n: 0 }; o.total += b.m; o.pay += b.p || 0; o.n++; by.set(b.u, o); });
    q('#pc', this.el).textContent = by.size;
    this.pl.innerHTML = by.size ? [...by.values()].map(o => {
      const done = r.phase === 'done', net = o.pay - o.total;
      return '<div class="mp-row' + (o.b.me ? ' me' : '') + (done ? (net > 0 ? ' won' : ' lost') : '') + '"><span class="av">' + avatar(o.b) + '</span><b>' + C.esc(o.b.u) + '</b><span class="mp-amt">' + fmt(o.total) + '</span><em>' +
        (done ? (net > 0 ? '+' + fmt(net) : net === 0 ? 'zwrot' : '−' + fmt(-net)) + ' PLN*' : o.n + ' ' + (o.n === 1 ? 'zakład' : 'zakłady')) + '</em></div>';
    }).join('') : '<p class="mp-empty">Nikt jeszcze nie postawił.</p>';
    this.hs.innerHTML = s.history.map(h => { const n = Number(h && h.n); return '<span class="' + numCol(n) + '">' + n + '</span>'; }).join('');
    const showNum = r.phase === 'done' && r.result;
    this.rn.className = 'mp-rnum ' + (showNum ? numCol(Number(r.result.n)) + ' show' : '');
    if (showNum) this.rn.firstChild.textContent = r.result.n;
  }
  frame(t) {
    const r = this.s.round, { x, W, H } = this.fitCanvas(), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 8, step = Math.PI * 2 / 37;
    let th = t * 0.00012, bAng = null, bR = 0, p = 0;
    if (r.phase !== 'betting' && r.result) {
      const idx = WHEEL.indexOf(Number(r.result.n));
      p = r.phase === 'done' ? 1 : clamp((now() - r.start) / SPIN_MS.roulette, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      th = -Math.PI / 2 - idx * step + (1 - e) * 5 * Math.PI * 2;
      bAng = -Math.PI / 2 - (1 - e) * 7 * Math.PI * 2;
      const k = clamp((p - 0.55) / 0.3, 0, 1);
      bR = R * (0.93 - 0.15 * (k * k * (3 - 2 * k))) + (p > 0.7 && p < 1 ? Math.sin(p * 70) * (1 - p) * 7 : 0);
    }
    // obręcz
    let g = x.createRadialGradient(cx, cy, R * .85, cx, cy, R); g.addColorStop(0, '#5a3b12'); g.addColorStop(.5, '#d6a743'); g.addColorStop(1, '#6b4a14');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.fill();
    x.fillStyle = '#0a1520'; x.beginPath(); x.arc(cx, cy, R * .92, 0, 6.283); x.fill();
    // kieszenie
    const r1 = R * .6, r2 = R * .88;
    for (let i = 0; i < 37; i++) {
      const n = WHEEL[i], a0 = th + i * step - step / 2, a1 = a0 + step, c = numCol(n);
      x.beginPath(); x.arc(cx, cy, r2, a0, a1); x.arc(cx, cy, r1, a1, a0, true); x.closePath();
      x.fillStyle = c === 'r' ? '#c2203d' : c === 'b' ? '#14191f' : '#0f9a4b'; x.fill();
      x.strokeStyle = '#d6a74399'; x.lineWidth = 1; x.stroke();
      x.save(); x.translate(cx, cy); x.rotate(th + i * step + Math.PI / 2); x.fillStyle = '#fff'; x.font = '700 ' + Math.round(R * .07) + 'px system-ui'; x.textAlign = 'center'; x.fillText(String(n), 0, -R * .76); x.restore();
    }
    if (r.phase === 'done' && r.result) {
      const i = WHEEL.indexOf(Number(r.result.n)), a0 = th + i * step - step / 2;
      x.beginPath(); x.arc(cx, cy, r2, a0, a0 + step); x.arc(cx, cy, r1, a0 + step, a0, true); x.closePath();
      x.shadowColor = '#ffd76a'; x.shadowBlur = 24; x.lineWidth = 3; x.strokeStyle = '#ffd76a'; x.stroke(); x.shadowBlur = 0;
    }
    g = x.createRadialGradient(cx, cy, 0, cx, cy, r1); g.addColorStop(0, '#2a3b50'); g.addColorStop(1, '#0b1520');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r1, 0, 6.283); x.fill();
    x.strokeStyle = '#d6a74355'; x.lineWidth = 2; x.stroke();
    // wskaźnik i kulka
    x.fillStyle = '#ffd76a'; x.shadowColor = '#ffd76a'; x.shadowBlur = 12; x.beginPath(); x.moveTo(cx - 11, cy - R - 2); x.lineTo(cx + 11, cy - R - 2); x.lineTo(cx, cy - R + 18); x.closePath(); x.fill(); x.shadowBlur = 0;
    if (bAng != null) { x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 10; x.beginPath(); x.arc(cx + Math.cos(bAng) * bR, cy + Math.sin(bAng) * bR, Math.max(4, R * .03), 0, 6.283); x.fill(); x.shadowBlur = 0; }
    const cd = this.countdown();
    if (r.phase === 'betting') { const left = cd == null ? BET_SECS.roulette : Math.max(0, cd); ringSet(this.rg, left / BET_SECS.roulette, String(Math.ceil(left)), 'zakłady'); }
  }
}

/* =====================================================================
   JACKPOT
   ===================================================================== */
class Jackpot extends Table {
  constructor() { super('jackpot'); this.segs = []; }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage jack" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="mp-hud"><small>PULA</small><b id="hp">0</b><em id="hc"></em></div></div>' +
      '<div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Wkład do puli (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Twój wkład</span><b id="my">0 PLN*</b></div><div class="mp-info"><span>Twoja szansa</span><b id="ch">0%</b></div>' +
      '<button class="mp-cta" id="go" type="button">Dołącz do puli</button><button class="mp-ghost" id="rf" type="button" hidden>Wycofaj zakład</button>' +
      '<small class="mp-empty">Zwycięzca bierze pulę minus 5% prowizji. Losowanie startuje, gdy dołączy drugi gracz.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze w puli</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.hs = q('#hs', this.el); this.pl = q('#pl', this.el);
    this.am = q('#am', this.el); this.go = q('#go', this.el); this.rf = q('#rf', this.el); this.hc = q('#hc', this.el); this.hp = q('#hp', this.el);
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => this.act(() => C.rpc('mp_jackpot_bet', { p_amount: Math.floor(+this.am.value || 0) }), 'open');
    this.rf.onclick = () => this.act(() => C.rpc('mp_jackpot_refund', {}), 'click');
  }
  launchTxt() { launch(this.st, 'LOSOWANIE!', 'Pula zamknięta'); }
  phase(from, to, prev) {
    C.sfx(to === 'running' ? 'roll' : 'click');
    if (to === 'done' && from === 'running') {
      const w = this.s.round.result; if (w) { const mine = this.mine()[0]; if (!mine) { C.sfx('gem'); burst(this.st, 60); } }
    }
    super.phase(from, to, prev);
  }
  paint() {
    if (!this.s) return;
    const r = this.s.round, me = this.mine()[0], open = r.phase === 'betting' && (!r.bet_end || now() < r.bet_end);
    const b = this.go; let txt = open ? (me ? 'Dorzuć ' : 'Dołącz za ') + fmt(Math.floor(+this.am.value || 0)) + ' PLN*' : r.phase === 'betting' ? 'Zakłady zamknięte' : r.phase === 'running' ? 'Losowanie trwa…' : 'Następna runda wkrótce';
    const dis = !open || this.acting;
    if (b.textContent !== txt) b.textContent = txt; if (b.disabled !== dis) b.disabled = dis;
    this.rf.hidden = !(open && me && !r.bet_end);
  }
  render() {
    const s = this.s, r = s.round, pot = s.bets.reduce((a, b) => a + b.m, 0), mine = this.mine()[0];
    this.st.dataset.ph = r.phase;
    this.segs = []; let cum = 0;
    s.bets.forEach((b, i) => { const f = pot ? b.m / pot : 0; this.segs.push({ b, u: b.u, f, start: cum, col: PALETTE[i % PALETTE.length] }); cum += f; });
    this.hp.textContent = fmt(pot);
    q('#my', this.el).textContent = fmt(mine ? mine.m : 0) + ' PLN*';
    q('#ch', this.el).textContent = pot && mine ? (mine.m / pot * 100).toFixed(1) + '%' : '0%';
    q('#pc', this.el).textContent = s.bets.length;
    const win = r.phase !== 'betting' && r.result ? r.result.name : null;
    this.pl.innerHTML = this.segs.length ? this.segs.map(g => {
      const b = g.b, done = r.phase === 'done', isW = win && b.u === win;
      return '<div class="mp-row' + (b.me ? ' me' : '') + (done ? (isW ? ' won' : ' lost') : '') + '"><span class="av">' + avatar(b) + '</span><b>' + (isW && done ? '👑 ' : '') + C.esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' +
        (done ? (isW ? '+' + fmt(b.p) + ' PLN*' : '−' + fmt(b.m) + ' PLN*') : (g.f * 100).toFixed(1) + '% szans') + '</em><span class="bar"><i style="width:' + (g.f * 100).toFixed(1) + '%;background:' + g.col + '"></i></span></div>';
    }).join('') : '<p class="mp-empty">Pusta pula. Wrzuć pierwszy wkład!</p>';
    this.hs.innerHTML = s.history.map(h => h && h.name ? '<span class="mi" title="' + C.esc(h.name) + '">👑 ' + C.esc(String(h.name).slice(0, 10)) + ' · ' + fmt(h.payout) + '</span>' : '').join('');
    const old = this.st.querySelector('.mp-winner');
    if (r.phase === 'done' && r.result && !old) { const d = document.createElement('div'); d.className = 'mp-winner'; d.textContent = '👑 ' + r.result.name + ' wygrywa ' + fmt(r.result.payout) + ' PLN*'; this.st.appendChild(d); }
    else if (r.phase !== 'done' && old) old.remove();
    this.paint();
  }
  frame(t) {
    const r = this.s.round, { x, W, H } = this.fitCanvas(), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 10, ri = R * .5, TAU = Math.PI * 2;
    let th = t * 0.00014;
    if (r.phase !== 'betting' && r.result) {
      const p = r.phase === 'done' ? 1 : clamp((now() - r.start) / SPIN_MS.jackpot, 0, 1), e = 1 - Math.pow(1 - p, 4);
      th = -Math.PI / 2 - (r.result.ticket / r.result.pot) * TAU + (1 - e) * 6 * TAU;
    }
    const glow = x.createRadialGradient(cx, cy, R * .5, cx, cy, R * 1.05); glow.addColorStop(0, '#8fe8ff00'); glow.addColorStop(1, '#8fe8ff33');
    x.fillStyle = glow; x.beginPath(); x.arc(cx, cy, R * 1.05, 0, TAU); x.fill();
    const win = r.phase === 'done' && r.result ? r.result.name : null;
    if (!this.segs.length) { x.strokeStyle = '#ffffff22'; x.lineWidth = R - ri; x.beginPath(); x.arc(cx, cy, (R + ri) / 2, 0, TAU); x.stroke(); }
    for (const g of this.segs) {
      const a0 = th + g.start * TAU, a1 = th + (g.start + g.f) * TAU, dim = win && g.u !== win;
      x.beginPath(); x.arc(cx, cy, R, a0, a1); x.arc(cx, cy, ri, a1, a0, true); x.closePath();
      x.globalAlpha = dim ? .3 : 1; x.fillStyle = g.col; x.fill(); x.strokeStyle = '#07111c'; x.lineWidth = 3; x.stroke(); x.globalAlpha = 1;
      if (g.f > .07) {
        const am = (a0 + a1) / 2, rr = (R + ri) / 2;
        x.save(); x.translate(cx + Math.cos(am) * rr, cy + Math.sin(am) * rr); x.rotate(am + Math.PI / 2);
        x.fillStyle = '#07111c'; x.font = '800 ' + Math.max(11, Math.round(R * .06)) + 'px system-ui'; x.textAlign = 'center';
        x.fillText(String(g.u).slice(0, 9), 0, 0); x.font = '700 ' + Math.max(10, Math.round(R * .05)) + 'px system-ui'; x.fillText((g.f * 100).toFixed(0) + '%', 0, R * .07); x.restore();
      }
    }
    x.fillStyle = '#ffd76a'; x.shadowColor = '#ffd76a'; x.shadowBlur = 14; x.beginPath(); x.moveTo(cx - 13, cy - R - 4); x.lineTo(cx + 13, cy - R - 4); x.lineTo(cx, cy - R + 22); x.closePath(); x.fill(); x.shadowBlur = 0;
    const cd = this.countdown();
    let hc = '';
    if (r.phase === 'betting') hc = r.bet_end ? Math.max(0, cd).toFixed(1) + ' s' : (this.segs.length ? 'czekam na gracza' : 'otwarta pula');
    else if (r.phase === 'running') hc = 'losowanie…'; else hc = 'koniec rundy';
    if (this.hc.textContent !== hc) this.hc.textContent = hc;
    if (r.phase === 'betting') this.paint();
  }
}

// =====================================================================
// GIEŁDA (Stock Ticker)
// Kontrakt z serwerem: patrz mp_stocks.sql
//   RPC: mp_stock_bet({p_amount}), mp_stock_buy({}), mp_stock_sell({})
// =====================================================================
const STOCK_K = 4; // próbek na jedną świecę
class Stocks extends Table {
  constructor() { super('stocks'); this.tip = null; this.lo = null; this.hi = null; this.keep = null; this.lastN = 0; this.hover = null; this.pt = 0; this.tapeKey = ''; this.sign = null; this.lastMsg = 0; }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 400 : 1500; }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage stock" id="st" data-ph="betting"><div class="mp-tape"><div class="mp-tape-in" id="tp"></div></div><canvas id="cv"></canvas>' +
      '<div class="mp-prog"><i id="pg"></i></div><div class="mp-msgs" id="mg"></div>' +
      '<div class="mp-ring" id="rg">' + RING + '</div></div>' +
      '<div class="mp-dock" id="dk"><button class="mp-cta" id="go" type="button">Wejdź na sesję</button>' +
      '<div class="mp-trade"><button type="button" class="mp-buy" id="by" disabled><span class="ic">▲</span><b>KUP</b><small id="byS">za całą gotówkę</small></button><button type="button" class="mp-sell" id="sl" disabled><span class="ic">▼</span><b>SPRZEDAJ</b><small id="slS">brak akcji</small></button></div></div>' +
      '<div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Kapitał na sesję (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Wartość portfela</span><b id="eq">0 PLN*</b></div>' +
      '<div class="mp-info"><span>Zysk / strata</span><b id="pn">0 PLN*</b></div>' +
      '<div class="mp-info"><span>Gotówka</span><b id="cs">0 PLN*</b></div>' +
      '<div class="mp-info"><span>Akcje</span><b id="sh">0</b></div>' +
      '<small class="mp-empty">Kup i sprzedawaj dowolną ilość razy w trakcie sesji. Na koniec akcje są sprzedawane automatycznie po cenie zamknięcia.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Inwestorzy</span><b id="pc">0</b></div><div class="mp-info"><span>Kapitał w grze</span><b id="pt">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.rg = q('#rg', this.el); this.hs = q('#hs', this.el); this.pl = q('#pl', this.el);
    this.am = q('#am', this.el); this.go = q('#go', this.el); this.buy = q('#by', this.el); this.sell = q('#sl', this.el);
    this.pg = q('#pg', this.el); this.mg = q('#mg', this.el); this.byS = q('#byS', this.el); this.slS = q('#slS', this.el); this.tp = q('#tp', this.el);
    this.dk = q('#dk', this.el);
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => this.act(() => C.rpc('mp_stock_bet', { p_amount: Math.floor(+this.am.value || 0) }), 'open');
    this.buy.onclick = () => this.act(async () => { const x = await C.rpc('mp_stock_buy', {}); C.sfx('gem'); this.msg('buy', 'KUPIONO', '@ ' + Number((x && x.price) || this.tip).toFixed(2) + ' · ' + Number((x && x.units) || 0).toFixed(3) + ' akcji'); return x; });
    this.sell.onclick = () => this.act(async () => { const x = await C.rpc('mp_stock_sell', {}); C.sfx('flip'); const me = this.mine()[0], bil = x && x.cash != null && me ? Number(x.cash) - Number(me.m) : 0; this.msg(bil >= 0 ? 'up' : 'dn', 'SPRZEDANO', '@ ' + Number((x && x.price) || this.tip).toFixed(2) + ' · bilans ' + (bil >= 0 ? '+' : '−') + fmt(Math.floor(Math.abs(bil))) + ' PLN*'); return x; });
    this.cv.addEventListener('pointermove', e => { const b = this.cv.getBoundingClientRect(); this.hover = { x: e.clientX - b.left, y: e.clientY - b.top }; });
    this.cv.addEventListener('pointerleave', () => { this.hover = null; });
  }
  newRound() { this.tip = null; this.lo = this.hi = null; this.lastN = 0; this.sign = null; }
  onState(s) {
    const pr = this.s && this.s.round; if (pr && pr.px && pr.px.length) this.keep = pr.px;
    super.onState(s);
    const r = s.round, px = Array.isArray(r.px) ? r.px.map(Number) : [];
    if (r.phase === 'running' && this.lastN > 0 && px.length > this.lastN) {
      const a = px[this.lastN - 1], b = px[px.length - 1], d = (b / a - 1) * 100;
      if (Math.abs(d) >= 2) this.news(d);
    }
    this.lastN = px.length;
  }
  news(d) {
    const up = d > 0, T = up ? ['Rajd na AST!', 'Fundusze skupują akcje', 'Rekordowe wyniki spółki'] : ['Panika na parkiecie!', 'Wyprzedaż akcji AST', 'Duży gracz wychodzi z rynku'];
    this.msg(up ? 'up' : 'dn', '📰 ' + T[Math.floor(Math.random() * T.length)], (up ? '+' : '') + d.toFixed(1) + '%');
    C.sfx(up ? 'success' : 'error');
  }
  msg(kind, title, sub) {
    while (this.mg.children.length >= 2) this.mg.firstChild.remove();
    const d = document.createElement('div'); d.className = 'mp-msg ' + kind;
    d.innerHTML = '<b>' + C.esc(title) + '</b><small>' + C.esc(sub || '') + '</small>';
    this.mg.appendChild(d); setTimeout(() => d.remove(), 2500);
  }
  btnUi(me, p, pn) {
    const r = this.s && this.s.round; if (!r || !this.byS) return;
    const hold = me && Number(me.un) > 0, set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    set(this.byS, hold ? 'masz już akcje' : 'po ' + Number(p).toFixed(2));
    let sl = 'brak akcji';
    if (hold) { const v = Number(me.un) * p * 0.995 + Number(me.cs || 0) - Number(me.m); sl = (v >= 0 ? '+' : '−') + fmt(Math.floor(Math.abs(v))) + ' PLN* po sprzedaży'; }
    set(this.slS, sl);
    this.sell.classList.toggle('profit', !!hold && pn > 0);
    if (me && r.phase === 'running') {
      const th = Math.max(.5, Number(me.m) * .002), sg = pn > th ? 1 : pn < -th ? -1 : 0;
      if (this.sign != null && sg !== this.sign && Date.now() - this.lastMsg > 2500) {
        this.lastMsg = Date.now();
        if (sg === 0) this.msg('be', 'BREAK-EVEN', 'Jesteś na zero');
        else if (sg === 1 && this.sign === -1) this.msg('up', 'NA PLUSIE', 'Zysk +' + fmt(Math.floor(pn)) + ' PLN*');
        else if (sg === -1 && this.sign === 1) this.msg('dn', 'PONIŻEJ BREAK-EVEN', 'Strata −' + fmt(Math.floor(-pn)) + ' PLN*');
      }
      this.sign = sg;
    }
  }
  launchTxt() { launch(this.st, 'DZWONEK!', 'Sesja otwarta'); }
  phase(from, to, prev) {
    C.sfx(to === 'running' ? 'roll' : 'click');
    super.phase(from, to, prev);
    if (to === 'done' && from === 'running') launch(this.st, 'ZAMKNIĘCIE', 'Sesja zakończona');
  }
  eqOf(b, p) { return this.s && this.s.round.phase === 'done' && b.p != null ? Number(b.p) : Number(b.cs || 0) + Number(b.un || 0) * p * 0.995; }
  paint() {
    if (!this.s) return;
    const r = this.s.round, me = this.mine()[0], open = r.phase === 'betting' && (!r.bet_end || now() < r.bet_end);
    const txt = me ? 'Zlecenie przyjęte ✓  ' + fmt(me.m) + ' PLN*' : open ? 'Wejdź na sesję za ' + fmt(Math.floor(+this.am.value || 0)) + ' PLN*' : r.phase === 'betting' ? 'Zapisy zamknięte' : r.phase === 'running' ? 'Sesja trwa' : 'Następna sesja wkrótce';
    const dis = !open || !!me || !!this.acting, cls = 'mp-cta' + (me ? ' ok' : '');
    if (this.go.textContent !== txt) this.go.textContent = txt;
    if (this.go.className !== cls) this.go.className = cls;
    if (this.go.disabled !== dis) this.go.disabled = dis;
    const run = r.phase === 'running' && me && !this.acting, hold = me && Number(me.un) > 0;
    this.buy.disabled = !(run && !hold); this.sell.disabled = !(run && hold);
    if (this.dk) this.dk.classList.toggle('in', !!me);
  }
  eqUi(p) {
    const me = this.mine()[0], set = (id, t) => { const e = q(id, this.el); if (e && e.textContent !== t) e.textContent = t; };
    if (!me) { set('#eq', '0 PLN*'); set('#pn', '0 PLN*'); set('#cs', '0 PLN*'); set('#sh', '0'); this.btnUi(null, p); return; }
    const eq = this.eqOf(me, p), pn = eq - Number(me.m);
    set('#eq', fmt(Math.floor(eq)) + ' PLN*'); set('#cs', fmt(Math.floor(Number(me.cs || 0))) + ' PLN*'); set('#sh', Number(me.un || 0).toFixed(3));
    const e = q('#pn', this.el); set('#pn', (pn >= 0 ? '+' : '−') + fmt(Math.floor(Math.abs(pn))) + ' PLN*'); e.style.color = pn >= 0 ? '#5dffa0' : '#ff8a9c';
    this.btnUi(me, p, pn);
  }
  render() {
    const s = this.s, r = s.round, p = this.tip || (r.px && r.px.length ? Number(r.px[r.px.length - 1]) : 100);
    this.st.dataset.ph = r.phase;
    q('#pc', this.el).textContent = s.bets.length; q('#pt', this.el).textContent = fmt(s.bets.reduce((a, b) => a + b.m, 0)) + ' PLN*';
    const rows = s.bets.map(b => ({ b, eq: this.eqOf(b, p) })).sort((a, b) => b.eq - a.eq);
    this.pl.innerHTML = rows.length ? rows.map(o => {
      const b = o.b, done = r.phase === 'done', net = o.eq - b.m;
      return '<div class="mp-row' + (b.me ? ' me' : '') + (done ? (net > 0 ? ' won' : ' lost') : '') + '"><span class="av">' + avatar(b) + '</span><b>' + C.esc(b.u) + '</b><span class="mp-amt">' + fmt(Math.floor(o.eq)) + '</span><em>' +
        (done ? (net >= 0 ? '+' : '−') + fmt(Math.floor(Math.abs(net))) + ' PLN*' : (Number(b.un) > 0 ? '📈 w akcjach' : '💵 w gotówce') + ' · ' + ((net >= 0 ? '+' : '−') + fmt(Math.floor(Math.abs(net))))) + '</em></div>';
    }).join('') : '<p class="mp-empty">Parkiet pusty. Wejdź pierwszy!</p>';
    const hk = s.history.map(h => h && h.chg != null ? Number(h.chg).toFixed(1) : '').join('|');
    this.hs.innerHTML = s.history.map(h => { if (!h || h.chg == null) return ''; const c = Number(h.chg); return '<span class="' + (c < 0 ? 'lo' : c < 5 ? 'mi' : 'hi') + '">' + (c >= 0 ? '+' : '') + c.toFixed(1) + '%</span>'; }).join('');
    if (hk !== this.tapeKey) {
      this.tapeKey = hk;
      const one = s.history.map(h => { if (!h || h.chg == null) return ''; const c = Number(h.chg); return '<span class="' + (c < 0 ? 'dn' : 'up') + '">AST ' + Number(h.final).toFixed(2) + ' ' + (c < 0 ? '▼' : '▲') + ' ' + Math.abs(c).toFixed(2) + '%</span>'; }).join('') || '<span class="up">ASTRA CORP · AST ▲ sesja wkrótce</span>';
      this.tp.innerHTML = one + one + one + one;
    }
    this.eqUi(p); this.paint();
  }
  candles(px) {
    const K = STOCK_K, a = [];
    for (let i = 0; i < px.length; i += K) {
      const sl = px.slice(i, i + K), o = i ? px[i - 1] : sl[0];
      a.push({ o, c: sl[sl.length - 1], h: Math.max(o, ...sl), l: Math.min(o, ...sl) });
    }
    return a;
  }
  frame(t) {
    const r = this.s.round, { x, W, H } = this.fitCanvas(), K = STOCK_K;
    const dt = Math.min(.1, (t - (this.pt || t)) / 1000); this.pt = t; const ek = 1 - Math.exp(-dt * 9);
    const raw = Array.isArray(r.px) ? r.px.map(Number) : [], live = r.phase !== 'betting' && raw.length > 0;
    const px = live ? raw : (this.keep ? this.keep.map(Number) : []);
    const last = px.length ? px[px.length - 1] : 100;
    if (this.tip == null || Math.abs(this.tip - last) > last * .25) this.tip = last; else this.tip += (last - this.tip) * ek;
    const tip = this.tip, step = r.step || 500, dur = r.dur || 60000, total = Math.max(16, Math.ceil(dur / step / K));
    const C2 = this.candles(px);
    if (live && C2.length) { const c = C2[C2.length - 1]; c.c = tip; c.h = Math.max(c.h, tip); c.l = Math.min(c.l, tip); }
    const padL = 12, padR = 64, padT = 44, padB = 24, volH = 34, cw = W - padL - padR, chh = H - padT - padB - volH, slot = cw / total;
    let lo = Infinity, hi = -Infinity, maxR = 0;
    for (const c of C2) { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); maxR = Math.max(maxR, c.h - c.l); }
    if (!isFinite(lo)) { lo = tip * .98; hi = tip * 1.02; }
    const pad = Math.max((hi - lo) * .15, tip * .004); lo -= pad; hi += pad;
    if (this.lo == null) { this.lo = lo; this.hi = hi; } else { this.lo += (lo - this.lo) * ek; this.hi += (hi - this.hi) * ek; }
    const L = this.lo, Hh = this.hi, py = v => padT + (Hh - v) / (Hh - L) * chh, cx = i => padL + (i + .5) * slot;
    const UP = '#00e701', DN = '#ed4163', open = px.length ? px[0] : tip, col = tip >= open ? UP : DN;
    // tło + znak wodny
    x.save(); x.globalAlpha = .045; x.fillStyle = '#fff'; x.font = '900 ' + Math.round(Math.min(W * .22, 150)) + 'px system-ui'; x.textAlign = 'center'; x.fillText('ASTRA', padL + cw / 2, padT + chh / 2 + 40); x.restore();
    // siatka
    x.font = '11px system-ui'; x.lineWidth = 1; x.textAlign = 'left';
    for (let k = 0; k <= 5; k++) { const v = L + (Hh - L) * k / 5, y = py(v); x.strokeStyle = '#ffffff10'; x.beginPath(); x.moveTo(padL, y); x.lineTo(W - padR, y); x.stroke(); x.fillStyle = '#8aa0b6'; x.fillText(v.toFixed(2), W - padR + 8, y + 4); }
    const gs = Math.max(1, Math.round(total / 8)); x.textAlign = 'center';
    for (let i = 0; i <= total; i += gs) { const X = padL + i * slot; x.strokeStyle = '#ffffff08'; x.beginPath(); x.moveTo(X, padT); x.lineTo(X, H - padB); x.stroke(); x.fillStyle = '#6f879c'; x.fillText((i * K * step / 1000).toFixed(0) + 's', X, H - 8); }
    // świece + wolumen
    const dim = live ? 1 : .35, bw = Math.max(2, slot * .62), y0 = H - padB;
    C2.forEach((c, i) => {
      const X = cx(i), up = c.c >= c.o, cc = up ? UP : DN, isLast = live && i === C2.length - 1;
      x.globalAlpha = dim;
      const vh = maxR ? Math.max(2, (c.h - c.l) / maxR * volH) : 2; x.fillStyle = cc + '55'; x.fillRect(X - bw / 2, y0 - vh, bw, vh);
      x.strokeStyle = cc; x.lineWidth = 1.4; x.beginPath(); x.moveTo(X, py(c.h)); x.lineTo(X, py(c.l)); x.stroke();
      const yt = py(Math.max(c.o, c.c)), hh = Math.max(1.5, Math.abs(py(c.o) - py(c.c)));
      if (isLast) { x.shadowColor = cc; x.shadowBlur = 16; }
      x.fillStyle = cc; x.fillRect(X - bw / 2, yt, bw, hh); x.shadowBlur = 0; x.globalAlpha = 1;
    });
    // średnia krocząca
    if (C2.length > 2) {
      x.beginPath(); x.strokeStyle = '#ffd76acc'; x.lineWidth = 1.6; x.globalAlpha = dim;
      C2.forEach((c, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 4); j <= i; j++) { s += C2[j].c; n++; } const X = cx(i), Y = py(s / n); i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
      x.stroke(); x.globalAlpha = 1;
    }
    // linia ceny + znacznik
    const yp = py(tip);
    x.setLineDash([5, 4]); x.strokeStyle = col; x.lineWidth = 1; x.globalAlpha = .8; x.beginPath(); x.moveTo(padL, yp); x.lineTo(W - padR, yp); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(W - padR + 2, yp - 10, padR - 4, 20, 5) : x.rect(W - padR + 2, yp - 10, padR - 4, 20); x.fill();
    x.fillStyle = '#04120a'; x.font = '800 12px system-ui'; x.textAlign = 'center'; x.fillText(tip.toFixed(2), W - padR / 2, yp + 4);
    if (live && C2.length) { const X = cx(C2.length - 1), pr = 5 + 4 * Math.abs(Math.sin(t / 300)); x.fillStyle = col + '44'; x.beginPath(); x.arc(X, yp, pr + 4, 0, 6.283); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X, yp, 3, 0, 6.283); x.fill(); }
    // moje transakcje
    const me = this.mine()[0];
    if (live && me && Array.isArray(me.tr)) for (const tr of me.tr) {
      const ci = Math.floor(tr.i / K); if (ci >= C2.length) continue;
      const X = cx(ci), Y = py(px[tr.i] != null ? px[tr.i] : tip), b = tr.s === 'b';
      x.fillStyle = b ? '#5dffa0' : '#ff8a9c'; x.strokeStyle = '#04120a'; x.lineWidth = 2; x.beginPath();
      if (b) { x.moveTo(X, Y + 8); x.lineTo(X - 8, Y + 22); x.lineTo(X + 8, Y + 22); } else { x.moveTo(X, Y - 8); x.lineTo(X - 8, Y - 22); x.lineTo(X + 8, Y - 22); }
      x.closePath(); x.stroke(); x.fill();
      x.fillStyle = '#04120a'; x.font = '900 9px system-ui'; x.textAlign = 'center'; x.fillText(b ? 'K' : 'S', X, b ? Y + 20 : Y - 14);
    }
    // celownik
    const hv = this.hover;
    if (hv && hv.x > padL && hv.x < W - padR && hv.y > padT && hv.y < H - padB) {
      x.strokeStyle = '#ffffff55'; x.lineWidth = 1; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(hv.x, padT); x.lineTo(hv.x, H - padB); x.moveTo(padL, hv.y); x.lineTo(W - padR, hv.y); x.stroke(); x.setLineDash([]);
      const v = Hh - (hv.y - padT) / chh * (Hh - L); x.fillStyle = '#d6e4f2'; x.fillRect(W - padR + 2, hv.y - 9, padR - 4, 18); x.fillStyle = '#07111c'; x.font = '700 11px system-ui'; x.textAlign = 'center'; x.fillText(v.toFixed(2), W - padR / 2, hv.y + 4);
      const ci = Math.floor((hv.x - padL) / slot), c = C2[ci];
      if (c) {
        const tw = 150, th = 62, tx = Math.min(W - padR - tw - 4, Math.max(padL + 4, hv.x + 12)), ty = Math.max(padT + 4, Math.min(H - padB - th - 4, hv.y - th - 8));
        x.fillStyle = '#0a1826ee'; x.strokeStyle = '#ffffff33'; x.beginPath(); x.rect(tx, ty, tw, th); x.fill(); x.stroke();
        x.textAlign = 'left'; x.font = '11px system-ui'; x.fillStyle = '#8aa0b6';
        x.fillText('O ' + c.o.toFixed(2) + '   H ' + c.h.toFixed(2), tx + 8, ty + 18); x.fillText('L ' + c.l.toFixed(2) + '   C ' + c.c.toFixed(2), tx + 8, ty + 34);
        x.fillStyle = c.c >= c.o ? UP : DN; x.font = '800 12px system-ui'; x.fillText(((c.c / c.o - 1) * 100).toFixed(2) + '%  ·  ' + (ci * K * step / 1000).toFixed(0) + 's', tx + 8, ty + 52);
      }
    }
    // pasek postępu sesji
    const prog = r.phase === 'running' ? clamp((now() - r.start) / dur, 0, 1) : r.phase === 'done' ? 1 : 0;
    const pw = (prog * 100).toFixed(1) + '%'; if (this.pg.style.width !== pw) this.pg.style.width = pw;
    const cd = this.countdown();
    if (r.phase === 'betting') { const lf = cd == null ? BET_SECS.stocks : Math.max(0, cd); ringSet(this.rg, lf / BET_SECS.stocks, String(Math.ceil(lf)), 'sesja za'); }
    this.eqUi(tip); this.paint();
  }
}
/* =====================================================================
   ROSYJSKA RULETKA
   Serwer: mp_russian.sql. RPC: mp_rr_bet({p_amount}), mp_rr_refund({})
   result: { order:[nicki], bullet:0..5, loser, pot }
   ===================================================================== */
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
      '<button class="mp-cta" id="go" type="button">Dołącz do gry</button><button class="mp-ghost" id="rf" type="button" hidden>Wycofaj zakład</button>' +
      '<small class="mp-empty">Rewolwer ma 6 komór i jedną kulę. Gracze naciskają spust po kolei. Kto trafi kulę, odpada, a reszta dzieli pulę (minus 5% prowizji). Start, gdy dołączy drugi gracz. Max 6 graczy.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze przy stole</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.hs = q('#hs', this.el); this.pl = q('#pl', this.el); this.sx = q('#sx', this.el); this.tn = q('#tn', this.el);
    this.am = q('#am', this.el); this.go = q('#go', this.el); this.hp = q('#hp', this.el); this.rf = q('#rf', this.el);
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => this.act(() => C.rpc('mp_rr_bet', { p_amount: Math.floor(+this.am.value || 0) }), 'open');
    this.rf.onclick = () => this.act(() => C.rpc('mp_rr_refund', {}), 'click');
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
    this.rf.hidden = !(open && me && !r.bet_end);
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


/* =====================================================================
   PĘKAJĄCA KRA (Floe Royale)
   ===================================================================== */
const FL_HOP = 420, FL_SINK = 850;
const flRnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
function rp(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function flErr(x) {
  const m = (x && x.message) || '', T = { too_early: 'Jeszcze nie ta runda.', too_late: 'Za późno, to pole już pęka.', too_far: 'Za daleko. Skacz na sąsiednie pole.', broken_tile: 'To pole już pękło.', not_alive: 'Już odpadłeś z gry.', no_bet: 'Nie bierzesz udziału w tej grze.', bad_tile: 'Nieprawidłowe pole.' };
  for (const k in T) if (m.includes(k)) return T[k];
  return em(x);
}
class Floe extends Table {
  constructor() {
    super('floe'); this.parts = []; this.rips = []; this.fall = []; this.bt = new Map(); this.pp = {}; this.opt = null; this.geo = null; this.pt = 0;
    this.bset = new Set(); this.lastBoom = 0; this.barKey = ''; this.hov = -1; this.snow = [];
    for (let i = 0; i < 34; i++) this.snow.push({ x: Math.random(), y: Math.random(), s: Math.random() * 1.8 + .5, p: Math.random() * 6 });
  }
  mount(el) {
    this.el = el; this.build();
    this.ch = C.sb.channel('mp-floe-' + Math.random().toString(36).slice(2, 7))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mp_fl_rounds' }, () => this.kick())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mp_fl_bets' }, () => this.kick())
      .subscribe();
    this.raf = requestAnimationFrame(this.anim);
    this.loop();
  }
  interval() { const r = this.s && this.s.round; return r && r.phase === 'running' ? 350 : 1500; }
  async refresh() {
    if (this.dead) return;
    if (this.busy) { this.pend = true; return; }
    this.busy = true;
    try {
      const t0 = Date.now(), s = await C.rpc('mp_floe_state', {}), t1 = Date.now();
      off = s.now - (t0 + t1) / 2;
      if (!this.dead) this.onState(s);
    } catch (x) {
      if (!this.dead && !this.warned) { this.warned = true; C.toast('Pękająca kra: ' + (/function|does not exist/i.test((x && x.message) || '') ? 'brak migracji mp_floe.sql w bazie.' : em(x)), 1); }
    } finally { this.busy = false; if (this.pend && !this.dead) { this.pend = false; this.refresh(); } }
  }
  build() {
    this.el.innerHTML =
      '<div class="mp-grid"><div class="mp-main">' +
      '<div class="mp-stage fl" id="st" data-ph="betting"><canvas id="cv"></canvas><div class="fl-layer" id="ly"></div>' +
      '<div class="fl-hud"><div><small>PULA</small><b id="hp">0</b></div><div><small>RUNDA</small><b id="hr">–</b></div><div><small>NA KRZE</small><b id="ha">0</b></div></div>' +
      '<div class="fl-bar" id="bar"><i></i><span id="bt"></span></div></div>' +
      '<div class="mp-hist" id="hs"></div></div>' +
      '<aside class="mp-side"><div class="mp-panel"><label>Stawka (PLN*)<input id="am" type="number" min="1" max="10000" value="100" inputmode="numeric"></label>' + QUICK +
      '<div class="mp-info"><span>Twoja stawka</span><b id="my">0 PLN*</b></div>' +
      '<button class="mp-cta" id="go" type="button">Dołącz do gry</button><button class="mp-ghost" id="rf" type="button" hidden>Wycofaj zakład</button>' +
      '<small class="mp-empty">Wszyscy stoją na jednej krze 5×5. W każdej rundzie widzisz, które pola zaraz pękną. Masz kilka sekund, żeby kliknąć sąsiednie bezpieczne pole (też po skosie) albo zostać. Kto stoi na pękniętym polu, wpada do wody. Ostatni na krze dzielą pulę (minus 5% prowizji). Start, gdy dołączy drugi gracz. Max 10 graczy.</small></div>' +
      '<div class="mp-panel"><div class="mp-ph"><span>Gracze przy stole</span><b id="pc">0</b></div><div class="mp-list" id="pl"></div></div></aside></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.hs = q('#hs', this.el); this.pl = q('#pl', this.el);
    this.am = q('#am', this.el); this.go = q('#go', this.el); this.rf = q('#rf', this.el); this.hp = q('#hp', this.el);
    this.ly = q('#ly', this.el); this.toks = new Map(); this.hr = q('#hr', this.el); this.ha = q('#ha', this.el); this.bar = q('#bar', this.el); this.bt_ = q('#bt', this.el); this.bi = q('#bar i', this.el);
    wireQuick(q('.mp-quick', this.el), this.am);
    this.am.addEventListener('input', () => this.paint());
    this.go.onclick = () => this.act(() => C.rpc('mp_floe_bet', { p_amount: Math.floor(+this.am.value || 0) }), 'open');
    this.rf.onclick = () => this.act(() => C.rpc('mp_floe_refund', {}), 'click');
    this.cv.addEventListener('pointerdown', e => { const i = this.tileAt(e); if (i >= 0) this.pick(i); });
    this.cv.addEventListener('pointermove', e => { const i = this.tileAt(e); this.hov = i; this.cv.style.cursor = i >= 0 && this.canGo(i) ? 'pointer' : 'default'; });
    this.cv.addEventListener('pointerleave', () => { this.hov = -1; });
  }
  /* ---- stan i pomocnicze ---- */
  me() { return this.s ? this.s.bets.find(b => b.me) : null; }
  uNow() { const r = this.s && this.s.round; if (!r || r.phase !== 'running') return null; return now() - (r.start + r.resolved * (r.step_ms || 7000)); }
  inPick() { const u = this.uNow(), r = this.s.round; return u != null && u >= 0 && u < (r.pick_ms || 5000); }
  target() { const m = this.me(); if (!m || m.pos == null) return -1; const r = this.s.round; if (this.opt && this.opt.k === r.resolved) return this.opt.t; return m.cur != null ? m.cur : m.pos; }
  canGo(i) {
    const m = this.me(); if (!m || !m.al || m.pos == null || !this.inPick() || this.bset.has(i)) return false;
    return Math.max(Math.abs(i % 5 - m.pos % 5), Math.abs(((i / 5) | 0) - ((m.pos / 5) | 0))) <= 1;
  }
  tileAt(e) {
    const g = this.geo; if (!g) return -1; const b = this.cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    const c = Math.floor((px - g.ox) / g.cell), rr = Math.floor((py - g.oy) / g.cell);
    return c < 0 || c > 4 || rr < 0 || rr > 4 ? -1 : rr * 5 + c;
  }
  async pick(i) {
    if (!this.canGo(i)) { const m = this.me(); if (m && m.al && this.inPick() && !this.bset.has(i)) C.toast('Za daleko. Skacz na sąsiednie pole.', 1); return; }
    const k = this.s.round.resolved; this.opt = { k, t: i }; C.sfx('click');
    try { await C.rpc('mp_floe_move', { p_tile: i }); }
    catch (x) { if (this.opt && this.opt.t === i) this.opt = null; C.toast(flErr(x), 1); C.sfx('error'); }
    this.kick();
  }
  onState(s) {
    const p = this.s, pb = this.bset || new Set(), same = !!p && p.round.id === s.round.id;
    this.bset = new Set([].concat(...(s.broken || [])));
    super.onState(s);
    if (!same) { for (const t of this.bset) this.bt.set(t, -1e9); return; }
    if (p.round.resolved !== s.round.resolved) this.opt = null;
    for (const t of this.bset) if (!pb.has(t)) this.startBreak(t);
    for (const b of s.bets) {
      if (b.al) continue; const o = p.bets.find(z => z.u === b.u);
      if (o && o.al) this.drown(b, s);
    }
  }
  newRound() { this.parts.length = 0; this.rips.length = 0; this.fall.length = 0; this.bt.clear(); this.pp = {}; this.opt = null; if (this.ly) this.ly.innerHTML = ''; if (this.toks) this.toks.clear(); }
  phase(from, to) {
    if (to === 'running') { C.sfx('roll'); launch(this.st, 'KRA PĘKA!', 'Skacz na bezpieczne pole'); }
    if (to === 'done' && from === 'running') {
      const m = this.mine(), stake = m.reduce((a, b) => a + b.m, 0), pay = m.reduce((a, b) => a + (b.p || 0), 0);
      if (stake > 0) setTimeout(() => { if (!this.dead) this.settleFx(stake, pay); }, 900);
    }
  }
  mkTok(b, idx) {
    const el = document.createElement('div'); el.className = 'fl-tok' + (b.me ? ' me' : ''); el.style.setProperty('--c', PALETTE[idx % PALETTE.length]);
    el.innerHTML = '<div class="av">' + avatar(b) + '</div><span class="fl-nm">' + C.esc(b.u) + '</span><i class="fl-crown">👑</i>'; return el;
  }
  startBreak(t) {
    if (this.bt.has(t)) return; const pf = performance.now(); this.bt.set(t, pf);
    if (pf - this.lastBoom > 500) { this.lastBoom = pf; C.sfx('boom'); if (!reduce()) { this.st.classList.add('mp-shake'); setTimeout(() => this.st.classList.remove('mp-shake'), 450); } }
    const g = this.geo; if (!g || reduce()) return;
    const cx = g.ox + (t % 5 + .5) * g.cell, cy = g.oy + (((t / 5) | 0) + .5) * g.cell;
    for (let n = 0; n < 16; n++) { const a = Math.random() * 6.283, sp = 1.5 + Math.random() * 5; this.parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, l: 1, c: ['#f4feff', '#bfeaff', '#7cc7ee', '#fff'][n % 4], r: 2 + Math.random() * 4, sh: 1 }); }
    this.rips.push({ x: cx, y: cy, l: 1 });
  }
  drown(b, s) {
    const idx = s.bets.indexOf(b), g = this.geo, t = b.pos == null ? 12 : b.pos, pf = performance.now();
    this.fall.push({ t: pf });
    const old = this.toks.get(b.u);
    if (old) { old.el.classList.add('drown'); setTimeout(() => old.el.remove(), 1300); this.toks.delete(b.u); }
    else if (g && this.ly) { const el = this.mkTok(b, idx), sz = g.cell * .42; el.style.width = el.style.height = sz + 'px'; el.style.transform = 'translate(' + (g.ox + (t % 5 + .5) * g.cell - sz / 2) + 'px,' + (g.oy + (((t / 5) | 0) + .5) * g.cell - sz / 2) + 'px)'; el.classList.add('drown'); this.ly.appendChild(el); setTimeout(() => el.remove(), 1300); }
    if (b.me) { C.sfx('error'); flash(this.st, 'lose'); try { navigator.vibrate && navigator.vibrate(220); } catch (_) {} } else C.sfx('click');
    if (this.fall.length < 5) this.floatTxt('💦 ' + b.u + (b.me ? ' (Ty) wpadasz do wody!' : ' wpada do wody'));
    if (g && !reduce()) {
      const cx = g.ox + (t % 5 + .5) * g.cell, cy = g.oy + (((t / 5) | 0) + .5) * g.cell;
      for (let n = 0; n < 26; n++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, sp = 2 + Math.random() * 6; this.parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1, c: ['#cfefff', '#8fd3f0', '#fff'][n % 3], r: 1.5 + Math.random() * 3 }); }
      for (let n = 0; n < 3; n++) this.rips.push({ x: cx, y: cy, l: 1 - n * .25 });
    }
  }
  /* ---- panel ---- */
  paint() {
    if (!this.s) return;
    const r = this.s.round, me = this.me(), n = this.s.bets.length, open = r.phase === 'betting' && (n < 2 || !r.bet_end || now() < r.bet_end), full = n >= 10;
    const txt = me ? 'Jesteś w grze ✓  ' + fmt(me.m) + ' PLN*' : open ? (full ? 'Stół pełny' : 'Dołącz za ' + fmt(Math.floor(+this.am.value || 0)) + ' PLN*') : r.phase === 'betting' ? 'Zakłady zamknięte' : r.phase === 'running' ? 'Gra trwa…' : 'Następna runda wkrótce';
    const dis = !open || !!me || full || !!this.acting, cls = 'mp-cta' + (me ? ' ok' : '');
    if (this.go.textContent !== txt) this.go.textContent = txt;
    if (this.go.className !== cls) this.go.className = cls;
    if (this.go.disabled !== dis) this.go.disabled = dis;
    this.rf.hidden = !(open && me && n < 2);
  }
  render() {
    const s = this.s, r = s.round, bets = s.bets, me = this.me(), n = bets.length, done = r.phase === 'done', al = bets.filter(b => b.al).length;
    this.st.dataset.ph = r.phase;
    this.hp.textContent = fmt(bets.reduce((a, b) => a + b.m, 0));
    this.hr.textContent = r.phase === 'running' ? Math.min(r.resolved + 1, r.nr || 99) : done ? r.resolved : '–';
    this.ha.textContent = r.phase === 'betting' ? n : al;
    q('#my', this.el).textContent = fmt(me ? me.m : 0) + ' PLN*';
    q('#pc', this.el).textContent = n;
    this.pl.innerHTML = n ? bets.map((b, i) => {
      const net = (b.p || 0) - b.m, out = r.phase !== 'betting' && !b.al;
      return '<div class="mp-row' + (b.me ? ' me' : '') + (done ? (net > 0 ? ' won' : ' lost') : out ? ' lost' : '') + '"><span class="av">' + avatar(b) + '</span><b>' + C.esc(b.u) + '</b><span class="mp-amt">' + fmt(b.m) + '</span><em>' +
        (done ? (net > 0 ? '+' + fmt(net) + ' PLN*' : b.p > 0 ? 'zwrot' : '−' + fmt(b.m) + ' PLN*') : r.phase === 'betting' ? 'gotowy' : b.al ? '🧊 na krze' : '💦 wpadł (r. ' + ((b.fell || 0) + 1) + ')') + '</em></div>';
    }).join('') : '<p class="mp-empty">Pusty stół. Dołącz pierwszy!</p>';
    this.hs.innerHTML = s.history.map(h => { if (!h || !h.names) return ''; const k = h.names.length; return '<span class="hi" title="' + C.esc(h.names.join(', ')) + '">🏆 ' + (k ? C.esc(String(h.names[0]).slice(0, 10)) + (k > 1 ? ' +' + (k - 1) : '') : '—') + ' · ' + fmt(h.pot) + '</span>'; }).join('');
    this.paint();
  }
  /* ---- rysowanie ---- */
  drawTile(x, i, g, o) {
    const cell = g.cell, sz = cell * .9, h = sz / 2, R = cell * .16, TAU = Math.PI * 2;
    x.save(); x.translate(o.cx + o.dx, o.cy + o.dy); if (o.rot) x.rotate(o.rot); x.scale(o.sc, o.sc); x.globalAlpha = o.al;
    x.fillStyle = '#2a6f99'; rp(x, -h, -h + cell * .07, sz, sz, R); x.fill();
    let gr = x.createLinearGradient(-h, -h, h, h); gr.addColorStop(0, '#f6feff'); gr.addColorStop(.45, '#a9e4f8'); gr.addColorStop(1, '#5db0dd');
    x.fillStyle = gr; rp(x, -h, -h, sz, sz, R); x.fill(); x.lineWidth = 2; x.strokeStyle = '#2d7fae'; x.stroke();
    x.strokeStyle = '#ffffffaa'; x.lineWidth = 2; x.beginPath(); x.moveTo(-h + R, -h + 4); x.lineTo(h - R * 1.4, -h + 4); x.stroke();
    x.fillStyle = '#ffffff55'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc((flRnd(i, k) - .5) * sz * .8, (flRnd(i, k + 9) - .5) * sz * .8, 1.5 + flRnd(i, k + 4) * 3, 0, TAU); x.fill(); }
    if (o.warn > 0) {
      const w = o.warn, pu = .5 + .5 * Math.sin(performance.now() / (190 - 90 * Math.min(1, w)));
      gr = x.createLinearGradient(0, -h, 0, h); gr.addColorStop(0, 'rgba(255,70,90,' + (.18 + .3 * pu) + ')'); gr.addColorStop(1, 'rgba(255,40,70,' + (.3 + .3 * pu) + ')');
      x.fillStyle = gr; rp(x, -h, -h, sz, sz, R); x.fill();
      x.save(); rp(x, -h, -h, sz, sz, R); x.clip(); x.lineCap = 'round'; x.lineJoin = 'round';
      for (let k = 0; k < 5; k++) {
        let a = flRnd(i, k + 20) * TAU, px = (flRnd(i, k + 30) - .5) * sz * .25, py = (flRnd(i, k + 40) - .5) * sz * .25; const segs = 3 + Math.floor(w * 3);
        x.beginPath(); x.moveTo(px, py);
        for (let j = 0; j < segs; j++) { a += (flRnd(i, k * 7 + j) - .5) * 1.4; const L = sz * .17 * (.5 + w); px += Math.cos(a) * L; py += Math.sin(a) * L; x.lineTo(px, py); }
        x.strokeStyle = '#0d3a5a'; x.lineWidth = 3; x.stroke(); x.strokeStyle = '#ffffffcc'; x.lineWidth = 1; x.stroke();
      }
      x.restore();
      x.fillStyle = '#fff'; x.shadowColor = '#ff3b5c'; x.shadowBlur = 12; x.font = '900 ' + Math.round(cell * .3) + 'px Figtree,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 0, -h * .52); x.shadowBlur = 0;
    }
    x.restore();
    if (o.ring) {
      x.save(); x.translate(o.cx, o.cy); const pu = .6 + .4 * Math.sin(performance.now() / 160); x.lineWidth = 3.5; x.strokeStyle = o.ring; x.shadowColor = o.ring; x.shadowBlur = 16 * pu;
      rp(x, -h - 2, -h - 2, sz + 4, sz + 4, R + 2); x.stroke(); x.restore();
    }
  }
  token(x, cx, cy, rad, col, name, me, crown, pf) {
    const TAU = Math.PI * 2;
    x.fillStyle = '#0006'; x.beginPath(); x.ellipse(cx, cy + rad * .95, rad * .95, rad * .3, 0, 0, TAU); x.fill();
    const gr = x.createRadialGradient(cx - rad * .35, cy - rad * .4, rad * .1, cx, cy, rad); gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(.25, col); gr.addColorStop(1, col);
    x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill();
    x.lineWidth = me ? 3 : 2; x.strokeStyle = me ? '#ffd76a' : '#ffffffdd'; if (me) { x.shadowColor = '#ffd76a'; x.shadowBlur = 12 + 6 * Math.sin(pf / 200); } x.stroke(); x.shadowBlur = 0;
    x.fillStyle = '#10202c'; x.font = '900 ' + Math.max(10, Math.round(rad * 1.05)) + 'px Figtree,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(name || '?').charAt(0).toUpperCase(), cx, cy + 1);
    if (me) { x.fillStyle = '#ffd76a'; x.font = '900 ' + Math.max(9, Math.round(rad * .7)) + 'px Figtree,system-ui,sans-serif'; x.fillText('TY', cx, cy - rad - 9); }
    if (crown) { x.font = Math.round(rad * 1.3) + 'px serif'; x.fillText('👑', cx, cy - rad - (me ? 22 : 10)); }
  }
  frame(t) {
    const s = this.s, r = s.round, { x, W, H } = this.fitCanvas(), TAU = Math.PI * 2, pf = performance.now();
    const dt = Math.min(.1, (t - (this.pt || t)) / 1000); this.pt = t;
    const top = 48, bot = 56, side = Math.max(60, Math.min(W - 16, H - top - bot)), cell = side / 5, ox = (W - side) / 2, oy = top + (H - top - bot - side) / 2, g = this.geo = { ox, oy, cell, side };
    // woda
    let gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0f4b73'); gr.addColorStop(.5, '#0a3454'); gr.addColorStop(1, '#041a2c'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    for (let k = 0; k < 7; k++) {
      x.beginPath(); const y0 = H * (k + .5) / 7, am = 5 + k * .6;
      for (let px = 0; px <= W; px += 14) { const yy = y0 + Math.sin(px / 60 + t / (700 + k * 90) + k) * am; px ? x.lineTo(px, yy) : x.moveTo(px, yy); }
      x.strokeStyle = 'rgba(160,225,255,' + (.05 + k * .008) + ')'; x.lineWidth = 2; x.stroke();
    }
    for (const d of this.snow) { x.globalAlpha = .15 + .3 * Math.abs(Math.sin(t / 1100 + d.p)); x.fillStyle = '#d8f3ff'; x.fillRect(d.x * W + Math.sin(t / 2500 + d.p) * 8, (d.y * H + t * .012 * d.s) % H, d.s, d.s); }
    x.globalAlpha = 1;
    // plansza
    const u = this.uNow(), step = r.step_ms || 7000, pick = r.pick_ms || 5000, running = r.phase === 'running';
    const warnSet = new Set(running && s.warn ? s.warn : []), inP = this.inPick(), me = this.me(), tgt = this.target();
    if (running && u != null && u >= pick) for (const w of warnSet) this.startBreak(w);
    for (let i = 0; i < 25; i++) {
      const cx = ox + (i % 5 + .5) * cell, cy = oy + (((i / 5) | 0) + .5) * cell, bt = this.bt.get(i), brk = this.bset.has(i) || bt != null;
      const p = brk ? (bt == null ? 1 : clamp((pf - bt) / FL_SINK, 0, 1)) : 0;
      if (brk && p >= 1) {
        x.strokeStyle = 'rgba(2,12,22,.55)'; x.lineWidth = 2; rp(x, cx - cell * .42, cy - cell * .42, cell * .84, cell * .84, cell * .16); x.fillStyle = 'rgba(2,14,26,.35)'; x.fill(); x.stroke();
        continue;
      }
      const w = warnSet.has(i) && !brk ? (inP ? clamp(.3 + .7 * u / pick, 0, 1) : 1) : brk ? 1 : 0, shake = w > 0 && !brk && !reduce() ? (.6 + 2.6 * w) : 0;
      let ring = null; if (inP && !brk && this.canGo(i)) ring = warnSet.has(i) ? '#ff5a72' : '#5dffa0'; if (i === tgt && inP) ring = '#ffd76a';
      if (this.hov === i && ring) ring = '#ffffff';
      this.drawTile(x, i, g, { cx, cy, dx: shake ? Math.sin(pf / 34 + i) * shake : 0, dy: (shake ? Math.cos(pf / 41 + i * 2) * shake : 0) + (brk ? p * cell * .2 : 0), sc: brk ? 1 - .3 * p : 1, al: brk ? 1 - p : 1, rot: brk ? (flRnd(i, 3) - .5) * .6 * p : 0, warn: brk ? 0 : w, ring });
    }
    // fale po pęknięciach
    this.rips = this.rips.filter(z => z.l > 0);
    for (const z of this.rips) { z.l -= dt * .8; x.strokeStyle = 'rgba(190,235,255,' + clamp(z.l, 0, 1) * .6 + ')'; x.lineWidth = 2; x.beginPath(); x.ellipse(z.x, z.y, cell * (.3 + (1 - z.l) * .8), cell * (.2 + (1 - z.l) * .5), 0, 0, TAU); x.stroke(); }
    // gracze
    const lst = s.bets.map((b, i) => ({ b, i })).filter(z => z.b.al && z.b.pos != null), grp = {};
    for (const z of lst) { const tt = z.b.me ? tgt : z.b.pos; (grp[tt] = grp[tt] || []).push(z); }
    const done = r.phase === 'done', hop = [];
    for (const tt in grp) {
      const arr = grp[tt], nn = arr.length;
      arr.forEach((z, k) => {
        const T = +tt, gx = T % 5 + .5, gy = ((T / 5) | 0) + .5; let o = this.pp[z.b.u];
        if (!o) o = this.pp[z.b.u] = { fx: gx, fy: gy, tx: gx, ty: gy, t0: -1e9, tile: T };
        else if (o.tile !== T) { const kk = clamp((pf - o.t0) / FL_HOP, 0, 1), e = 1 - Math.pow(1 - kk, 3); o.fx += (o.tx - o.fx) * e; o.fy += (o.ty - o.fy) * e; o.tx = gx; o.ty = gy; o.t0 = pf; o.tile = T; }
        const kk = clamp((pf - o.t0) / FL_HOP, 0, 1), e = 1 - Math.pow(1 - kk, 3);
        const px = o.fx + (o.tx - o.fx) * e, py = o.fy + (o.ty - o.fy) * e, dist = Math.hypot(o.tx - o.fx, o.ty - o.fy), arc = dist > 0 ? Math.sin(Math.PI * kk) * cell * .34 : 0;
        const a = k * TAU / nn - Math.PI / 2, off2 = nn > 1 ? cell * (nn > 4 ? .27 : .2) : 0;
        hop.push({ x: ox + px * cell + Math.cos(a) * off2, y: oy + py * cell + Math.sin(a) * off2 - arc - cell * .04, rad: cell * (nn > 1 ? (nn > 4 ? .13 : .16) : .21), z });
      });
    }
    hop.sort((a, b) => a.y - b.y);
    const seen = new Set();
    for (const h of hop) {
      const bb = h.z.b, sz = Math.round(h.rad * 2 * 1.02); let k = this.toks.get(bb.u);
      if (!k) { k = { el: this.mkTok(bb, h.z.i), sz: 0 }; this.toks.set(bb.u, k); this.ly.appendChild(k.el); }
      if (k.sz !== sz) { k.sz = sz; k.el.style.width = k.el.style.height = sz + 'px'; }
      k.el.style.transform = 'translate(' + (h.x - sz / 2).toFixed(1) + 'px,' + (h.y - sz / 2).toFixed(1) + 'px)';
      k.el.classList.toggle('win', done);
      const nm = k.el.querySelector('.fl-nm'), hide = (grp[bb.me ? tgt : bb.pos] || []).length > 2; if (nm.style.display !== (hide ? 'none' : '')) nm.style.display = hide ? 'none' : '';
      x.fillStyle = '#0005'; x.beginPath(); x.ellipse(h.x, h.y + h.rad * .95, h.rad * .95, h.rad * .3, 0, 0, TAU); x.fill();
      seen.add(bb.u);
    }
    for (const [u, k] of this.toks) if (!seen.has(u)) { k.el.remove(); this.toks.delete(u); }
    this.fall = this.fall.filter(f => pf - f.t < 1300);
    // cząstki
    this.parts = this.parts.filter(p => p.l > 0);
    for (const p of this.parts) { p.vy += .26; p.x += p.vx; p.y += p.vy; p.vx *= .985; p.l -= dt * 1.4; x.globalAlpha = clamp(p.l, 0, 1); x.fillStyle = p.c; if (p.sh) x.fillRect(p.x, p.y, p.r * 1.4, p.r); else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, TAU); x.fill(); } }
    x.globalAlpha = 1;
    // pasek stanu
    let tx = '', cls = '', prog = 0;
    if (r.phase === 'betting') {
      const n = s.bets.length, cd = this.countdown();
      if (n < 2) { tx = n ? 'Czekam na drugiego gracza…' : 'Pusty stół, dołącz pierwszy'; prog = 0; }
      else { const left = cd == null ? BET_SECS.floe : Math.max(0, cd); tx = 'Start za ' + left.toFixed(1) + ' s'; prog = left / BET_SECS.floe; }
    } else if (running) {
      const nw = warnSet.size, alive = me && me.al;
      if (u != null && u < 0) { tx = '🧊 Kra się łamie…'; cls = 'warn'; prog = 0; }
      else if (inP) { const left = Math.max(0, (pick - u) / 1000); prog = left * 1000 / pick; if (alive) { tx = nw + ' ' + (nw === 1 ? 'pole pęka' : 'pól pęka') + ' · skacz! ' + left.toFixed(1) + ' s'; cls = 'go'; } else if (me) { tx = '💦 Odpadłeś. Oglądasz grę · ' + left.toFixed(1) + ' s'; cls = 'dead'; } else { tx = 'Gracze wybierają pola · ' + left.toFixed(1) + ' s'; cls = 'warn'; } }
      else { tx = 'Pęka!'; cls = 'warn'; prog = 0; }
    } else if (r.phase === 'done') {
      const res = r.result || {}, nm = res.names || [];
      tx = res.tie ? '🧊 Kra wytrzymała, wszyscy żywi dzielą pulę' : nm.length ? '🏆 ' + nm.slice(0, 3).join(', ') + (nm.length > 3 ? ' +' + (nm.length - 3) : '') + ' dzieli ' + fmt(res.net) + ' PLN*' : 'Koniec gry'; cls = 'win'; prog = 1;
    }
    const key = tx + '|' + cls; if (key !== this.barKey) { this.barKey = key; this.bt_.textContent = tx; this.bar.className = 'fl-bar' + (cls ? ' ' + cls : ''); }
    this.bi.style.setProperty('--p', clamp(prog, 0, 1).toFixed(3)); this.bi.style.transform = 'scaleX(' + clamp(prog, 0, 1).toFixed(3) + ')';
    if (r.phase === 'betting') this.paint();
  }
}

// =====================================================================
// SNAKE ARENA v2 (klient). Serwer: mp_snake.sql (RPC: mp_snake_join/status/sync/die/cashout).
// Sterowanie: mysz (kierunek, LPM/spacja = przyspieszenie), klawisze strzałki/WASD,
// dotyk: pływający joystick w dowolnym miejscu + przycisk ⚡.
// =====================================================================
const SNQ = '<div class="sn-quick"><button type="button" data-q="half">½</button><button type="button" data-q="dbl">2×</button><button type="button" data-a="10">+10</button><button type="button" data-a="100">+100</button><button type="button" data-q="max">MAX</button></div>';
const SNK = { R: 2000, BASE: 170, BOOST: 330, TURN: 8, SYNC: 250 };
const SN_COL = ['#ff5a72', '#ffd76a', '#5dffa0', '#8fe8ff', '#c06bff', '#ff9f5a', '#5db3ff', '#ff7ac8', '#b6ff00', '#7dffc8', '#ffb347', '#9b5cff'];
const snSegs = b => clamp(Math.round(1.25 * (8 + 2.6 * Math.sqrt(Math.max(0, b)))), 10, 190);
const snSp = b => Math.max(4, snRad(b) * .62);
const snRad = b => clamp(6 + Math.sqrt(Math.max(0, b)) * 0.32, 6, 19);
const snAng = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };
const snPel = (id, v) => v >= 30 ? '#ffd76a' : v >= 8 ? '#c06bff' : v >= 3 ? '#8fe8ff' : ['#5dffa0', '#ff7ac8', '#ffb347'][id % 3];
const snLt = (h, a) => { const n = parseInt(h.slice(1), 16), f = v => Math.round(v + (255 - v) * a); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };
function snRes(P, n, sp) {
  const out = [P[0]]; let need = sp, acc = 0, tot = 0; const lim = n * sp + 60;
  for (let i = 1; i < P.length; i++) {
    let ax = P[i - 1].x, ay = P[i - 1].y; const bx = P[i].x, by = P[i].y;
    let d = Math.hypot(bx - ax, by - ay); tot += d;
    while (d > 0 && acc + d >= need && out.length < n) {
      const t = (need - acc) / d; ax += (bx - ax) * t; ay += (by - ay) * t; out.push({ x: ax, y: ay });
      d = Math.hypot(bx - ax, by - ay); acc = 0; need = sp;
    }
    acc += d;
    if (tot > lim) { P.length = i + 1; break; }
  }
  return out;
}
const snPrefill = (x, y, ang, n, sp) => { const a = []; for (let k = 0; k < n * 12 / 3 + 6; k++) a.push({ x: x - Math.cos(ang) * k * 3, y: y - Math.sin(ang) * k * 3 }); return a; };

const SPR = {};
function spr(c) { if (SPR[c]) return SPR[c]; const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, c + 'ff'); r.addColorStop(.35, c + '99'); r.addColorStop(1, c + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return SPR[c] = k; }

class Snake {
  constructor() {
    this.dead = false; this.alive = false; this.busy = false; this.syncing = false; this.me = null;
    this.others = new Map(); this.pel = new Map(); this.eaten = new Map(); this.eatQ = []; this.qv = 0; this.inflight = 0;
    this.parts = []; this.floats = []; this.rings = []; this.bots = []; this.botKills = 0; this.botCd = 0; this.cEx = 0; this.cEy = 0; this.red = reduce(); this.sBal = 0; this.tx = 0; this.z = 1; this.cx = null; this.cy = null; this.shake = 0; this.flashK = 0;
    this.boostKey = false; this.boostBtn = false; this.mouseDown = false; this.boosting = false; this.keys = new Set(); this.joy = null;
    this.outAt = 0; this.safeUntil = 0; this.lastSync = 0; this.lastHud = 0; this.lastEat = 0; this.fails = 0; this.pt = 0; this.shown = 0; this.online = 0; this.lastShown = 0;
    this.stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + .4, p: Math.random() * 6 }));
    this.demo = Array.from({ length: 4 }, (_, i) => { const a = Math.random() * 6.28, x = Math.cos(a) * 250, y = Math.sin(a) * 250, bal = 30 + Math.random() * 380;
      return { x, y, ang: a + 1.6, bal, col: SN_COL[(i * 3 + 2) % 12], pts: snPrefill(x, y, a + 1.6, snSegs(bal), 6), body: [], sd: Math.random() * 6, demo: 1 }; });
    this.dpel = Array.from({ length: 46 }, (_, i) => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 480; return { x: Math.cos(a) * r, y: Math.sin(a) * r, v: [1, 1, 2, 5, 12][i % 5], ph: Math.random() * 6 }; });
    this.loop = this.loop.bind(this);
  }
  mount(el) {
    this.el = el; this.build();
    const b = q('#mpBack');
    if (b) { const o = b.onclick; b.onclick = () => { if (this.alive && !confirm('Jesteś w grze! Wyjście bez wypłaty oznacza utratę całej kasy węża. Wyjść?')) return; o && o(); }; }
    const DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    this.kd = e => {
      if (!this.alive) return;
      if (e.code === 'Space') { e.preventDefault(); this.boostKey = e.type === 'keydown'; return; }
      if (DIR[e.code]) { e.preventDefault(); e.type === 'keydown' ? this.keys.add(e.code) : this.keys.delete(e.code);
        let vx = 0, vy = 0; this.keys.forEach(k => { vx += DIR[k][0]; vy += DIR[k][1]; }); if (vx || vy) this.tx = Math.atan2(vy, vx); }
    };
    this.up = () => { this.mouseDown = false; };
    document.addEventListener('keydown', this.kd); document.addEventListener('keyup', this.kd); document.addEventListener('pointerup', this.up);
    this.raf = requestAnimationFrame(this.loop);
    this.status();
  }
  build() {
    this.el = this.el.attachShadow({ mode: 'open' });
    this.el.innerHTML =
      '<style>' + SNCSS + '</style><div class="sn-stage" id="st">' +
      '<canvas id="cv"></canvas>' +
      '<div class="sn-hud" id="hud" hidden><div class="sn-money sn-glass"><small>TWOJA KASA W GRZE</small><b id="smoney">0</b> <span class="mut">PLN*</span><em id="sdelta"></em></div><div class="sn-rank sn-glass" id="srank"></div><div class="sn-rank sn-glass" id="sbots"></div></div>' +
      '<div class="sn-lb sn-glass" id="lb" hidden></div><div class="sn-vig" id="vig"></div><div class="sn-warn" id="warn">⚠ ŚCIANA ARENY</div><canvas class="sn-map" id="mm" width="96" height="96" hidden></canvas>' +
      '<div class="sn-ctl" id="ctl" hidden><button type="button" id="bOut">💰 Wypłać</button><button type="button" id="bBoost" aria-label="Przyspiesz">⚡</button></div>' +
      '<div class="sn-lobby" id="lobby"><div class="sn-card"><span class="sn-ico">🐍</span><h3>Snake Arena</h3>' +
      '<p>Jedz kulki, rośnij i zbieraj PLN*. Kulka to pieniądze. Wpadniesz w cudze ciało lub ścianę i tracisz całą kasę węża. Wypłacić możesz w każdej chwili (prowizja 5%). Zamknięcie gry bez wypłaty = strata.</p>' +
      '<label>Wpisowe (PLN*, 10–5 000)<input id="am" type="number" min="10" max="5000" value="100" inputmode="numeric"></label>' + SNQ +
      '<button class="sn-cta" id="go" type="button">Wejdź do areny</button>' +
      '<div class="sn-keys"><span>🖱 mysz: kierunek</span><span>LPM / spacja: ⚡</span><span>WASD / strzałki</span><span>📱 palec: kierunek</span></div><small class="sn-note" id="note">Gdy w arenie jest mało graczy, pojawiają się 🤖 boty treningowe. Możesz je pokonać (nie wpływają na Twoje saldo). Przyspieszenie kosztuje kasę.</small></div></div>' +
      '<div class="sn-over" id="over" hidden></div></div>';
    this.st = q('#st', this.el); this.cv = q('#cv', this.el); this.inp = q('#am', this.el); this.btn = q('#go', this.el);
    wireQuick(q('.sn-quick', this.el), this.inp);
    this.inp.addEventListener('input', () => { if (+this.inp.value > 5000) this.inp.value = 5000; });
    this.btn.onclick = () => this.join();
    const cv = this.cv, aim = e => { const b = cv.getBoundingClientRect(), hs = this.hs || { x: b.width / 2, y: b.height / 2 }, dx = e.clientX - b.left - hs.x, dy = e.clientY - b.top - hs.y; if (Math.hypot(dx, dy) > 8) this.tx = Math.atan2(dy, dx); };
    cv.addEventListener('pointerdown', e => { aim(e); if (e.pointerType === 'mouse') { if (e.button === 0) this.mouseDown = true; } else { try { cv.setPointerCapture(e.pointerId); } catch (_) {} } });
    cv.addEventListener('pointermove', aim);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    const bb = q('#bBoost', this.el);
    bb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.boostBtn = true; bb.classList.add('on'); try { navigator.vibrate && navigator.vibrate(12); } catch (_) {} });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => bb.addEventListener(ev, () => { this.boostBtn = false; bb.classList.remove('on'); }));
    q('#bOut', this.el).onclick = () => this.toggleOut();
  }
  async status() {
    try {
      const s = await C.rpc('mp_snake_status', {}); if (this.dead) return;
      this.online = (s && s.online) || 0; this.note();
      if (s && s.session) this.start(s.session);
    } catch (x) { if (!this.dead && /function|does not exist/i.test((x && x.message) || '')) C.toast('ASTRA Live: brak migracji mp_snake.sql w bazie.', 1); }
  }
  note() { const n = q('#note', this.el); if (n && this.online) n.textContent = '🟢 W arenie teraz: ' + this.online + ' · przyspieszenie kosztuje kasę, używaj z głową.'; }
  async join() {
    if (this.busy) return;
    const stake = Math.floor(+this.inp.value || 0);
    if (stake < 10 || stake > 5000) return C.toast(ERR.bad_stake, 1);
    this.busy = true; this.btn.disabled = true;
    try { const s = await C.rpc('mp_snake_join', { p_stake: stake }); C.sfx('open'); C.refresh().then(syncBal); this.start(s); }
    catch (x) { C.toast(em(x), 1); C.sfx('error'); }
    finally { this.busy = false; this.btn.disabled = false; }
  }
  start(s) {
    const ang = Math.random() * 6.283, bal = +s.balance, x = +s.x, y = +s.y;
    this.alive = true; this.outAt = 0; this.eatQ = []; this.qv = 0; this.inflight = 0; this.sBal = bal; this.shown = bal; this.joy = null; this.keys.clear(); this.av = 0; this.bots = []; this.botKills = 0; this.botCd = 0; this.cEx = 0; this.cEy = 0;
    this.pel.clear(); this.others.clear(); this.eaten.clear(); this.floats = []; this.parts = []; this.rings = []; this.fails = 0; this.shake = 0;
    this.me = { id: +s.id, name: s.name || 'Ty', x, y, ang, bal, vb: bal, stake: +s.stake || bal, col: SN_COL[+s.id % 12], pts: snPrefill(x, y, ang, snSegs(bal), 6), body: [] };
    this.tx = ang; this.cx = x; this.cy = y; this.safeUntil = performance.now() + 2500; this.lastSync = 0;
    ['lobby', 'over'].forEach(i => q('#' + i, this.el).hidden = true);
    ['hud', 'lb', 'mm', 'ctl'].forEach(i => q('#' + i, this.el).hidden = false);
    this.paintCtl(); try { this.st.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {}
  }
  toLobby() {
    this.alive = false; this.me = null; this.others.clear(); this.pel.clear(); this.joy = null;
    ['hud', 'lb', 'mm', 'ctl', 'over'].forEach(i => q('#' + i, this.el).hidden = true);
    q('#lobby', this.el).hidden = false; this.status();
  }
  toggleOut() {
    if (!this.alive || this.busy) return;
    if (this.outAt) { this.outAt = 0; C.toast('Wypłata anulowana.'); } else { this.outAt = performance.now() + 3000; C.sfx('open'); }
    this.paintCtl();
  }
  paintCtl() {
    const b = q('#bOut', this.el); if (!b) return; b.classList.toggle('arm', !!this.outAt);
    b.style.setProperty('--p', this.outAt ? clamp(1 - (this.outAt - performance.now()) / 3000, 0, 1).toFixed(2) : 0);
    const t = this.outAt ? '✕ Anuluj (' + Math.max(0, Math.ceil((this.outAt - performance.now()) / 1000)) + ')' : '💰 Wypłać'; if (b.textContent !== t) b.textContent = t;
  }
  fit() {
    const dpr = Math.min(devicePixelRatio || 1, this.dprMax || 2), W = this.st.clientWidth, H = this.st.clientHeight, cv = this.cv;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return { x, W, H };
  }
  loop(t) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.st || !this.st.isConnected) return;
    const raw = t - (this.pt || t), dt = Math.min(.25, raw / 1000); this.pt = t;
    this.ema = (this.ema || 16) * .94 + Math.min(raw, 100) * .06;
    if (this.ema > 28 && t - (this.lq || 0) > 1500 && (this.dprMax || 2) > 1) { this.lq = t; this.dprMax = Math.max(1, (this.dprMax || 2) - .25); }
    try {
      if (this.alive) { this.step(dt, t); if (this.alive && !this.syncing && t - this.lastSync >= SNK.SYNC) this.sync(t); }
      else if (!this.me) this.stepDemo(dt);
    } catch (e) { if (!this.err) { this.err = 1; console.error('Snake step', e); } }
    try { this.draw(t, dt); } catch (e) { if (!this.err2) { this.err2 = 1; console.error('Snake draw', e); } }
  }
  stepDemo(dt) {
    for (const o of this.demo) {
      o.sd += dt; const far = Math.hypot(o.x, o.y) > 380, want = far ? Math.atan2(-o.y, -o.x) : o.ang + Math.sin(o.sd * .9 + o.bal) * 1.4;
      o.ang += clamp(snAng(want - o.ang), -2.2 * dt, 2.2 * dt); o.x += Math.cos(o.ang) * 130 * dt; o.y += Math.sin(o.ang) * 130 * dt;
      const h = o.pts[0]; if (Math.hypot(o.x - h.x, o.y - h.y) >= 3) o.pts.unshift({ x: o.x, y: o.y }); else { h.x = o.x; h.y = o.y; }
      o.body = snRes(o.pts, snSegs(o.bal), snSp(o.bal));
    }
  }
  spawnBot() {
    const m = this.me, names = ['Bolek', 'Ania', 'Kuba', 'Magda', 'Tomek', 'Zosia', 'Heniek', 'Ola', 'Rysiek', 'Basia'];
    let x, y, tries = 0;
    do { const a = Math.random() * 6.283, d = 550 + Math.random() * 450; x = m.x + Math.cos(a) * d; y = m.y + Math.sin(a) * d; } while (Math.hypot(x, y) > SNK.R - 350 && ++tries < 12);
    if (Math.hypot(x, y) > SNK.R - 350) return;
    const ang = Math.random() * 6.283, bal = 25 + Math.random() * 260;
    this.bots.push({ x, y, ang, av: 0, wa: ang, bal, vb: bal, col: SN_COL[Math.floor(Math.random() * 12)], name: '🤖 ' + names[Math.floor(Math.random() * names.length)], hunt: Math.random() < .45, pts: snPrefill(x, y, ang, snSegs(bal), 6), body: [], bot: 1, boost: false });
  }
  killBot(b, t) {
    const i = this.bots.indexOf(b); if (i < 0) return; this.bots.splice(i, 1);
    (b.body || []).forEach((s, k) => { if (k % 2 === 0) this.spark(s.x, s.y, k % 4 === 0 ? '#fff' : b.col, 3, 200); });
    this.rings.push({ x: b.x, y: b.y, t0: performance.now(), c: b.col, big: 1 });
    this.floats.push({ x: b.x, y: b.y, t0: t, txt: '🤖 pokonany!', c: '#8fe8ff' });
    this.botKills++; C.sfx('success'); try { navigator.vibrate && navigator.vibrate(40); } catch (_) {}
  }
  stepBots(dt, t) {
    const m = this.me, want = clamp(5 - this.others.size, 0, 4);
    if (this.bots.length < want && t > this.botCd) { this.botCd = t + 2200; this.spawnBot(); }
    while (this.bots.length > want) this.bots.pop();
    for (const b of this.bots.slice()) {
      b.wa += (Math.random() - .5) * dt * 3;
      let target = b.wa; const dx = m.x - b.x, dy = m.y - b.y, dm = Math.hypot(dx, dy);
      b.boost = false;
      if (Math.hypot(b.x, b.y) > SNK.R - 380) target = Math.atan2(-b.y, -b.x);
      else if (b.hunt && dm < 900) { target = Math.atan2(dy + Math.sin(m.ang) * 130, dx + Math.cos(m.ang) * 130); b.boost = dm < 450 && b.bal > 30; }
      const w = clamp(snAng(target - b.ang) * 6, -4.5, 4.5); b.av += (w - b.av) * (1 - Math.exp(-dt * 10)); b.ang += b.av * dt;
      const sp = b.boost ? SNK.BOOST * .85 : SNK.BASE * .9; b.x += Math.cos(b.ang) * sp * dt; b.y += Math.sin(b.ang) * sp * dt;
      const h = b.pts[0]; if (Math.hypot(b.x - h.x, b.y - h.y) >= 3) b.pts.unshift({ x: b.x, y: b.y }); else { h.x = b.x; h.y = b.y; }
      b.bal += dt * (1 + Math.random()); b.vb += (b.bal - b.vb) * (1 - Math.exp(-dt * 8));
      b.body = snRes(b.pts, snSegs(b.vb), snSp(b.vb));
      const rr = snRad(b.vb) + snRad(m.vb) - 2, r2 = rr * rr; let dead = Math.hypot(b.x, b.y) > SNK.R - 40;
      for (let i = 2; i < m.body.length && !dead; i++) { const s = m.body[i], ex = s.x - b.x, ey = s.y - b.y; if (ex * ex + ey * ey < r2) dead = true; }
      for (let i = 2; i < b.body.length && !dead; i++) { const s = b.body[i], ex = s.x - m.x, ey = s.y - m.y; if (ex * ex + ey * ey < r2) dead = true; }
      if (dead) this.killBot(b, t);
    }
  }
  spark(x, y, c, n, sp) { if (this.red) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (sp || 60) * (.4 + Math.random()); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c, r: 1.5 + Math.random() * 2.5 }); } }
  move(d) {
    const m = this.me;
    const want = clamp(snAng(this.tx - m.ang) * 9, -SNK.TURN, SNK.TURN); this.av = (this.av || 0) + (want - (this.av || 0)) * (1 - Math.exp(-d * 16)); m.ang += this.av * d;
    const sp = this.boosting ? SNK.BOOST : SNK.BASE;
    m.x += Math.cos(m.ang) * sp * d; m.y += Math.sin(m.ang) * sp * d;
    const k = 1 - Math.exp(-d * 5), kx = this.cEx * k, ky = this.cEy * k; m.x += kx; m.y += ky; this.cEx -= kx; this.cEy -= ky;
    const h = m.pts[0];
    if (Math.hypot(m.x - h.x, m.y - h.y) >= 3) m.pts.unshift({ x: m.x, y: m.y }); else { h.x = m.x; h.y = m.y; }
  }
  step(dt, t) {
    const m = this.me, was = this.boosting;
    this.boosting = (this.boostKey || this.boostBtn || this.mouseDown) && m.bal >= 6;
    if (this.boosting && !was) C.sfx('click');
    let rem = dt, g = 0; while (rem > 1e-4 && g++ < 16) { const d = Math.min(rem, 1 / 60); this.move(d); rem -= d; }
    m.bal = this.sBal + this.qv + this.inflight;
    m.vb += (m.bal - m.vb) * (1 - Math.exp(-dt * 8));
    const r = snRad(m.vb), n = snSegs(m.vb);
    m.body = snRes(m.pts, n, snSp(m.vb));
    if (this.boosting && m.body.length > 3 && Math.random() < .7) { const b = m.body[Math.min(4, m.body.length - 1)]; this.parts.push({ x: b.x, y: b.y, vx: (Math.random() - .5) * 40, vy: (Math.random() - .5) * 40, l: .9, c: Math.random() < .5 ? '#ffd76a' : m.col, r: 2 + Math.random() * 3 }); }
    for (const o of this.others.values()) {
      o.vb = o.vb == null ? o.bal : o.vb + (o.bal - o.vb) * (1 - Math.exp(-dt * 8));
      const age = Math.min(.7, (t - o.up) / 1000), spd = o.boost ? SNK.BOOST : SNK.BASE;
      const ex = o.tx + Math.cos(o.ang) * spd * age, ey = o.ty + Math.sin(o.ang) * spd * age, k = Math.min(1, dt * 9);
      o.x += (ex - o.x) * k; o.y += (ey - o.y) * k;
      const oh = o.pts[0];
      if (Math.hypot(o.x - oh.x, o.y - oh.y) >= 3) o.pts.unshift({ x: o.x, y: o.y }); else { oh.x = o.x; oh.y = o.y; }
      o.body = snRes(o.pts, snSegs(o.vb), snSp(o.vb));
    }
    this.stepBots(dt, t);
    const er = r + 14;
    for (const [id, p] of this.pel) {
      const dx = m.x - p.x, dy = m.y - p.y, d2 = dx * dx + dy * dy;
      if (d2 < (er + 55) * (er + 55)) {
        if (d2 < er * er) {
          this.pel.delete(id); this.eaten.set(id, t); this.eatQ.push({ id, v: p.v }); this.qv += p.v;
          const c = snPel(id, p.v); this.floats.push({ x: p.x, y: p.y, t0: t, txt: '+' + p.v, c }); this.rings.push({ x: p.x, y: p.y, t0: t, c }); this.spark(p.x, p.y, c, p.v >= 8 ? 10 : 4, 90);
          if (p.v >= 8) { try { navigator.vibrate && navigator.vibrate(15); } catch (_) {} }
          if (t - this.lastEat > 90) { this.lastEat = t; C.sfx('tick'); }
        } else { const k = Math.min(1, dt * 8); p.x += dx * k; p.y += dy * k; }
      }
    }
    if (t > this.safeUntil) {
      if (Math.hypot(m.x, m.y) > SNK.R - r * .6) return this.die();
      for (const o of this.others.values()) {
        if (Math.hypot(o.x - m.x, o.y - m.y) > 480) continue;
        const rr = r + snRad(o.bal) - 3;
        for (let i = 2; i < o.body.length; i++) { const b = o.body[i], dx = b.x - m.x, dy = b.y - m.y; if (dx * dx + dy * dy < rr * rr) return this.die(); }
      }
    }
    if (this.outAt) { this.paintCtl(); if (t >= this.outAt) this.doOut(); }
    if (t - this.lastHud > 200) { this.lastHud = t; this.hud(); }
  }
  hud() {
    const m = this.me; this.shown += (m.bal - this.shown) * .35;
    const sm = q('#smoney', this.el), v = Math.round(this.shown);
    if (v > this.lastShown) { sm.classList.remove('bump'); void sm.offsetWidth; sm.classList.add('bump'); } this.lastShown = v;
    sm.textContent = fmt(v);
    const d = Math.round(m.bal - m.stake), e = q('#sdelta', this.el), dt_ = (d >= 0 ? '+' : '−') + fmt(Math.abs(d)); if (e.textContent !== dt_) { e.textContent = dt_; e.className = d >= 0 ? 'up' : 'dn'; }
    const all = [{ n: m.name, b: m.bal, me: 1 }].concat([...this.others.values(), ...this.bots].map(o => ({ n: o.name, b: o.bal }))).sort((a, b) => b.b - a.b);
    const rk = all.findIndex(x => x.me) + 1, rt = (rk === 1 ? '👑 ' : '') + 'Miejsce ' + rk + ' / ' + all.length, re = q('#srank', this.el);
    if (re.textContent !== rt) re.textContent = rt;
    const bt = this.bots.length || this.botKills ? '🤖 Pokonane boty: ' + this.botKills : '', be = q('#sbots', this.el); if (be.textContent !== bt) be.textContent = bt;
    const lb = '<h4>RANKING ARENY</h4>' + all.slice(0, 6).map((x, i) => '<div class="' + (x.me ? 'me' : '') + '"><span>' + (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + ' ' + C.esc(x.n) + '</span><b>' + fmt(Math.floor(x.b)) + '</b></div>').join('');
    if (lb !== this.lbH) { this.lbH = lb; q('#lb', this.el).innerHTML = lb; }
    const dW = SNK.R - Math.hypot(m.x, m.y);
    q('#vig', this.el).style.opacity = clamp((380 - dW) / 380, 0, 1).toFixed(2);
    q('#warn', this.el).classList.toggle('on', dW < 260);
  }
  async sync(t) {
    this.syncing = true; this.lastSync = t;
    const m = this.me, ids = this.eatQ.splice(0, 60); this.inflight = ids.reduce((a, e) => a + e.v, 0); this.qv = this.eatQ.reduce((a, e) => a + e.v, 0);
    const sent = { x: m.x, y: m.y };
    try {
      const r = await C.rpc('mp_snake_sync', { p_x: m.x, p_y: m.y, p_ang: m.ang, p_boost: !!this.boosting, p_eat: ids.map(e => e.id) });
      this.syncing = false; this.fails = 0;
      if (this.dead || !this.alive || this.me !== m) return;
      this.inflight = 0;
      if (!r.alive) { this.die(true); return; }
      this.sBal = +r.balance; this.online = r.online || this.online;
      const ex = r.sx - sent.x, ey = r.sy - sent.y, ed = Math.hypot(ex, ey);
      if (ed > 900) { m.x = r.sx; m.y = r.sy; m.pts = snPrefill(m.x, m.y, m.ang, snSegs(m.bal), 6); this.cEx = this.cEy = 0; }
      else if (ed > 30) { this.cEx = ex; this.cEy = ey; }
      const seen = new Set(), tNow = performance.now();
      for (const [id, te] of this.eaten) if (tNow - te > 3000) this.eaten.delete(id);
      for (const a of r.pellets) { seen.add(a[0]); if (!this.eaten.has(a[0]) && !this.pel.has(a[0])) this.pel.set(a[0], { x: a[1], y: a[2], v: a[3], ph: Math.random() * 6 }); }
      for (const id of this.pel.keys()) if (!seen.has(id)) this.pel.delete(id);
      const ids2 = new Set();
      for (const a of r.players) {
        ids2.add(a[0]); let o = this.others.get(a[0]);
        if (!o) { o = { id: a[0], name: a[1], x: a[2], y: a[3], ang: a[4], col: SN_COL[a[0] % 12], pts: snPrefill(a[2], a[3], a[4], snSegs(a[6]), 6), body: [] }; this.others.set(a[0], o); }
        if (Math.hypot(a[2] - o.x, a[3] - o.y) > 500) { o.x = a[2]; o.y = a[3]; o.pts = snPrefill(a[2], a[3], a[4], snSegs(a[6]), 6); }
        o.tx = a[2]; o.ty = a[3]; o.ang = a[4]; o.boost = !!a[5]; o.bal = a[6]; o.up = tNow;
      }
      for (const [id, o] of this.others) if (!ids2.has(id)) { this.others.delete(id); if (o.body && o.body.length && Math.hypot(o.x - m.x, o.y - m.y) < 700) o.body.forEach((b, i) => i % 3 === 0 && this.spark(b.x, b.y, o.col, 3, 120)); }
    } catch (x) {
      this.syncing = false; this.inflight = 0;
      this.eatQ = ids.concat(this.eatQ); this.qv = this.eatQ.reduce((a, e) => a + e.v, 0);
      if (++this.fails === 8) C.toast('Problem z połączeniem z areną…', 1);
    }
  }
  die(server) {
    if (!this.alive) return; const m = this.me; this.alive = false; this.outAt = 0; this.joy = null;
    const lost = Math.floor(m.bal);
    if (!server) C.rpc('mp_snake_die', {}).catch(() => {});
    C.sfx('boom'); this.shake = 18; const vg = q('#vig', this.el); if (vg) { vg.style.opacity = 1; setTimeout(() => { vg.style.opacity = 0; }, 450); }
    try { navigator.vibrate && navigator.vibrate([80, 40, 160]); } catch (_) {}
    (m.body || []).forEach((b, i) => { if (i % 2 === 0) this.spark(b.x, b.y, i % 4 === 0 ? '#fff' : m.col, 4, 220); });
    this.rings.push({ x: m.x, y: m.y, t0: performance.now(), c: m.col, big: 1 });
    C.refresh().then(syncBal);
    setTimeout(() => { if (this.dead || this.alive) return; ['hud', 'lb', 'mm', 'ctl'].forEach(i => q('#' + i, this.el).hidden = true); this.over('dead', lost); }, 1200);
  }
  async doOut() {
    this.outAt = 0; this.paintCtl(); this.busy = true;
    try {
      while (this.syncing) await sleep(40);
      await this.sync(performance.now()); while (this.syncing) await sleep(40);
      if (!this.alive) return;
      const r = await C.rpc('mp_snake_cashout', {});
      this.alive = false; C.sfx('success'); burst(this.st, 160); C.refresh().then(syncBal);
      ['hud', 'lb', 'mm', 'ctl'].forEach(i => q('#' + i, this.el).hidden = true);
      this.over('out', r.payout, r);
    } catch (x) { C.toast(em(x), 1); C.sfx('error'); } finally { this.busy = false; }
  }
  over(kind, amt, r) {
    const o = q('#over', this.el);
    o.innerHTML = kind === 'dead'
      ? '<div class="sn-card dead"><span class="sn-ico">💀</span><h3>Koniec gry</h3><div class="sn-big">−<span id="cu">0</span> PLN*</div><p>Twoje kulki rozsypały się po arenie, a ktoś je zaraz zje.</p><button class="sn-cta" id="again" type="button">Zagraj ponownie</button></div>'
      : '<div class="sn-card out"><span class="sn-ico">💰</span><h3>Wypłacono!</h3><div class="sn-big">+<span id="cu">0</span> PLN*</div><p>Prowizja ' + fmt(r.fee) + ', wpisowe ' + fmt(r.stake) + '. Wynik: <b class="g">' + (amt - r.stake >= 0 ? '+' : '−') + fmt(Math.abs(amt - r.stake)) + ' PLN*</b></p><button class="sn-cta" id="again" type="button">Zagraj ponownie</button></div>';
    o.hidden = false; countUp(q('#cu', this.el), 0, Math.abs(amt), 900); q('#again', this.el).onclick = () => this.toLobby();
  }
  draw(t, dt) {
    const { x, W, H } = this.fit(), m = this.me, R = SNK.R, now_ = performance.now();
    const tz = m ? clamp(1.08 - snSegs(m.vb) / 380, .55, 1) : .9; this.z += (tz - this.z) * (1 - Math.exp(-dt * 3));
    const tx = m ? m.x : 0, ty = m ? m.y : 0;
    if (this.cx == null) { this.cx = tx; this.cy = ty; }
    const kc = 1 - Math.exp(-dt * (m ? 30 : 6)); this.cx += (tx - this.cx) * kc; this.cy += (ty - this.cy) * kc;
    let shx = 0, shy = 0; if (this.shake > .3) { shx = (Math.random() - .5) * this.shake; shy = (Math.random() - .5) * this.shake; this.shake *= .88; }
    const z = this.z, cx = this.cx, cy = this.cy, X = wx => (wx - cx) * z + W / 2 + shx, Y = wy => (wy - cy) * z + H / 2 + shy;
    x.fillStyle = '#0a1b2d'; x.fillRect(0, 0, W, H);
    for (const s of this.stars) { x.globalAlpha = .12 + .25 * Math.abs(Math.sin(t / 1200 + s.p)); x.fillStyle = '#cfefff'; x.fillRect(((s.x * W - cx * .1 * z) % W + W) % W, ((s.y * H - cy * .1 * z) % H + H) % H, s.s, s.s); }
    x.globalAlpha = 1;
    const gs = 90; x.fillStyle = '#ffffff1c';
    for (let gx = Math.floor((cx - W / 2 / z) / gs) * gs; gx < cx + W / 2 / z + gs; gx += gs) for (let gy = Math.floor((cy - H / 2 / z) / gs) * gs; gy < cy + H / 2 / z + gs; gy += gs) x.fillRect(X(gx) - 1.2, Y(gy) - 1.2, 2.4, 2.4);
    const ox = X(0), oy = Y(0), rr = R * z, pulse = .6 + .4 * Math.sin(t / 260);
    if (rr - Math.hypot(cx, cy) * z < Math.hypot(W, H) / 2 + 40) {
      x.fillStyle = '#04080f'; x.beginPath(); x.rect(-60, -60, W + 120, H + 120); x.arc(ox, oy, rr, 0, 6.2832, true); x.fill('evenodd');
      x.lineWidth = 26 * z; x.strokeStyle = 'rgba(255,59,92,' + (.14 + .12 * pulse).toFixed(2) + ')'; x.beginPath(); x.arc(ox, oy, rr, 0, 6.2832); x.stroke();
      x.lineWidth = 7 * Math.max(.7, z); x.strokeStyle = '#ff3b5c'; x.stroke();
    }
    const drawPel = (id, p) => {
      const sx = X(p.x), sy = Y(p.y); if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) return;
      const rad = (2.8 + Math.sqrt(p.v) * 1.5) * z * (1 + .18 * Math.sin(t / 220 + p.ph)), c = snPel(id, p.v);
      x.globalAlpha = .8; x.drawImage(spr(c), sx - rad * 3, sy - rad * 3, rad * 6, rad * 6); x.globalAlpha = 1;
      x.fillStyle = c; x.beginPath(); x.arc(sx, sy, rad, 0, 6.2832); x.fill();
    };
    if (m) for (const [id, p] of this.pel) drawPel(id, p); else this.dpel.forEach((p, i) => drawPel(i, p));
    for (const o of (m ? this.others.values() : this.demo)) this.snake(x, o, X, Y, z, W, H, t, false);
    if (m) for (const o of this.bots) this.snake(x, o, X, Y, z, W, H, t, false);
    if (m) this.snake(x, m, X, Y, z, W, H, t, true);
    this.rings = this.rings.filter(k => now_ - k.t0 < (k.big ? 700 : 400));
    for (const k of this.rings) { const u = (now_ - k.t0) / (k.big ? 700 : 400); x.globalAlpha = 1 - u; x.strokeStyle = k.c; x.lineWidth = 3; x.beginPath(); x.arc(X(k.x), Y(k.y), (k.big ? 20 + u * 160 : 6 + u * 30) * z, 0, 6.2832); x.stroke(); }
    x.globalAlpha = 1;
    if (this.parts.length > 220) this.parts.splice(0, this.parts.length - 220);
    this.parts = this.parts.filter(p => p.l > 0);
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; p.l -= dt * 1.1; x.globalAlpha = clamp(p.l, 0, 1); x.fillStyle = p.c; const s2 = p.r * z * clamp(p.l + .3, .3, 1) * 2; x.fillRect(X(p.x) - s2 / 2, Y(p.y) - s2 / 2, s2, s2); }
    x.globalAlpha = 1;
    this.floats = this.floats.filter(f => t - f.t0 < 900);
    x.textAlign = 'center'; x.font = '900 15px Figtree,system-ui,sans-serif'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.65)';
    for (const f of this.floats) { const k = (t - f.t0) / 900, fx = X(f.x), fy = Y(f.y) - 10 - k * 34; x.globalAlpha = 1 - k; x.strokeText(f.txt, fx, fy); x.fillStyle = f.c; x.fillText(f.txt, fx, fy); }
    x.globalAlpha = 1;
    if (m) {
      if (this.boosting) { x.strokeStyle = '#ffd76a22'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 10; i++) { const a = m.ang + Math.PI + (i - 4.5) * .22, d0 = Math.min(W, H) * .32, d1 = d0 + 60 + (i * 37 + t * .6) % 80; x.moveTo(W / 2 + Math.cos(a) * d0, H / 2 + Math.sin(a) * d0); x.lineTo(W / 2 + Math.cos(a) * d1, H / 2 + Math.sin(a) * d1); } x.stroke(); }
      if (now_ - (this.lastMm || 0) > 100) { this.lastMm = now_; this.minimap(); }
    }
  }
  snake(x, o, X, Y, z, W, H, t, isMe) {
    const b = o.body; if (!b || !b.length) return;
    const n = b.length, rw = snRad(o.vb != null ? o.vb : o.bal), r = rw * z, col = o.col, lt = o.lt || (o.lt = snLt(col, .32)), boost = isMe ? this.boosting : o.boost;
    const px = new Array(n), py = new Array(n);
    for (let i = 0; i < n; i++) { px[i] = b[i].x; py[i] = b[i].y; }
    for (let pass = 0; pass < 2; pass++) { let ax = px[0], ay = py[0]; for (let i = 1; i < n - 1; i++) { const qx = px[i], qy = py[i]; px[i] = (ax + 2 * qx + px[i + 1]) / 4; py[i] = (ay + 2 * qy + py[i + 1]) / 4; ax = qx; ay = qy; } }
    if (n > 4 && !this.red) {
      const A = rw * .3, ph = t / (boost ? 70 : 115), wx = new Array(n), wy = new Array(n);
      for (let i = 1; i < n; i++) {
        const j1 = Math.min(n - 1, i + 1), dx = px[j1] - px[i - 1], dy = py[j1] - py[i - 1], L = Math.hypot(dx, dy) || 1, off = Math.sin(ph - i * .5) * A * Math.min(1, i / 6) * (1 - .5 * i / n);
        wx[i] = px[i] - dy / L * off; wy[i] = py[i] + dx / L * off;
      }
      for (let i = 1; i < n; i++) { px[i] = wx[i]; py[i] = wy[i]; }
    }
    const sx = new Array(n), sy = new Array(n);
    for (let i = 0; i < n; i++) { sx[i] = X(px[i]); sy[i] = Y(py[i]); }
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = r * 2 + 4; x.beginPath(); x.moveTo(sx[0], sy[0]);
    for (let i = 1; i < n - 1; i++) x.quadraticCurveTo(sx[i], sy[i], (sx[i] + sx[i + 1]) / 2, (sy[i] + sy[i + 1]) / 2);
    x.lineTo(sx[n - 1], sy[n - 1]); x.stroke();
    if (boost) { const g = spr(col); x.globalAlpha = .4; for (let i = 0; i < n; i += 3) { if (sx[i] < -60 || sx[i] > W + 60 || sy[i] < -60 || sy[i] > H + 60) continue; x.drawImage(g, sx[i] - r * 2.4, sy[i] - r * 2.4, r * 4.8, r * 4.8); } x.globalAlpha = 1; }
    for (let i = n - 1; i >= 0; i--) {
      if (sx[i] < -40 || sx[i] > W + 40 || sy[i] < -40 || sy[i] > H + 40) continue;
      x.fillStyle = i % 2 ? col : lt; x.beginPath(); x.arc(sx[i], sy[i], r * (1 - .35 * i / n) * (i < 3 ? 1.06 : 1), 0, 6.2832); x.fill();
    }
    const hx = sx[0], hy = sy[0], a = o.ang; if (isMe) this.hs = { x: hx, y: hy };
    for (const sd of [1, -1]) {
      const ex = hx + Math.cos(a) * r * .35 - Math.sin(a) * r * .5 * sd, ey = hy + Math.sin(a) * r * .35 + Math.cos(a) * r * .5 * sd;
      x.fillStyle = '#fff'; x.beginPath(); x.arc(ex, ey, r * .34, 0, 6.2832); x.fill();
      x.fillStyle = '#05080c'; x.beginPath(); x.arc(ex + Math.cos(a) * r * .14, ey + Math.sin(a) * r * .14, r * .18, 0, 6.2832); x.fill();
    }
    if (o.demo || hx < -80 || hx > W + 80 || hy < -80 || hy > H + 80) return;
    x.textAlign = 'center'; x.font = '800 ' + Math.round(clamp(11 + z * 2, 11, 14)) + 'px Figtree,system-ui,sans-serif'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)';
    x.strokeText(o.name, hx, hy - r - 22); x.fillStyle = isMe ? '#5dffa0' : '#e6eef9'; x.fillText(o.name, hx, hy - r - 22);
    if (!o.bot) { const lb = fmt(Math.floor(o.bal)) + ' PLN*'; x.strokeText(lb, hx, hy - r - 8); x.fillStyle = '#ffd76a'; x.fillText(lb, hx, hy - r - 8); }
    if (isMe && this.outAt) { const k = clamp(1 - (this.outAt - t) / 3000, 0, 1); x.strokeStyle = '#5dffa0'; x.lineWidth = 4; x.beginPath(); x.arc(hx, hy, r + 10, -1.5708, -1.5708 + k * 6.2832); x.stroke(); }
    if (isMe && t < this.safeUntil) {
      x.strokeStyle = '#8fe8ffcc'; x.lineWidth = 2.5; x.setLineDash([6, 6]); x.lineDashOffset = -t / 40; x.beginPath(); x.arc(hx, hy, r + 9 + 2 * Math.sin(t / 120), 0, 6.2832); x.stroke(); x.setLineDash([]);
      x.font = '800 11px Figtree,system-ui,sans-serif'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.7)'; const st_ = '🛡 ochrona ' + ((this.safeUntil - t) / 1000).toFixed(1) + ' s'; x.strokeText(st_, hx, hy + r + 24); x.fillStyle = '#8fe8ff'; x.fillText(st_, hx, hy + r + 24);
    }
  }
  minimap() {
    const c = q('#mm', this.el), x = c.getContext('2d'), s = c.width / 2, k = (s - 6) / SNK.R;
    x.clearRect(0, 0, c.width, c.height);
    x.strokeStyle = '#ff3b5c66'; x.lineWidth = 2; x.beginPath(); x.arc(s, s, s - 3, 0, 6.2832); x.stroke();
    for (const o of this.others.values()) { x.fillStyle = o.col; x.beginPath(); x.arc(s + o.x * k, s + o.y * k, 3, 0, 6.2832); x.fill(); }
    for (const o of this.bots) { x.fillStyle = '#9aa6b3'; x.beginPath(); x.arc(s + o.x * k, s + o.y * k, 2.5, 0, 6.2832); x.fill(); }
    const m = this.me; x.fillStyle = '#fff'; x.beginPath(); x.arc(s + m.x * k, s + m.y * k, 3.8, 0, 6.2832); x.fill();
  }
  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf);
    document.removeEventListener('keydown', this.kd); document.removeEventListener('keyup', this.kd); document.removeEventListener('pointerup', this.up);
  }
}

/* ---------- hub i montowanie ---------- */
function hub() {
  if (game) { game.destroy(); game = null; }
  root.innerHTML = '<div class="mp"><section class="mp-hero"><span class="mp-live">NA ŻYWO</span><h2>ASTRA <i>Live</i></h2><p>Gry multiplayer w czasie rzeczywistym. Wszyscy gracze widzą ten sam stół, a wynik losuje i rozlicza serwer.</p><small>* PLN to wyłącznie wirtualne punkty w grze, bez wpłat i wypłat.</small></section>' +
    '<div class="mp-tiles">' + GAMES.concat(Object.values(EXT).map(e => e.meta)).map(g => '<button type="button" class="mp-tile ' + g.cls + '" data-g="' + g.id + '"><span class="ico">' + g.ico + '</span><b>' + g.name + '</b><span class="tg">' + g.tag + '</span><span class="cta-t">Dołącz do stołu</span></button>').join('') + '</div></div>';
  root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => open(b.dataset.g));
}
function open(id) {
  const ext = EXT[id];
  const Klass = { crash: Crash, roulette: Roulette, jackpot: Jackpot, stocks: Stocks, russian: Russian, floe: Floe, snake: Snake }[id] || (ext && ext.K);
  const meta = GAMES.find(g => g.id === id) || (ext && ext.meta);
  if (!Klass || !meta) { C.toast('Ta gra nie jest jeszcze dostępna.', 1); return; }
  root.innerHTML = '<div class="mp"><div class="mp-bar"><button type="button" class="btn ghost sm" id="mpBack">← Wszystkie gry</button><b>' + meta.ico + ' ' + meta.name + '</b><span class="mp-bal">Saldo <b id="mpBal">0</b> PLN*</span></div><div id="mpGame"></div></div>';
  lastBal = null; syncBal();
  q('#mpBack').onclick = hub;
  game = new Klass();
  game.mount(q('#mpGame'));
}
function mount(host, ctx) { unmount(); C = ctx; root = host; hub(); }
function unmount() { if (game) { game.destroy(); game = null; } }

const EXT = {};
window.AstraMP = {
  mount, unmount,
  register(def) { EXT[def.meta.id] = def; },
  kit: { Table, q, fmt, clamp, reduce, burst, flash, launch, popNum, RING, ringSet, QUICK, wireQuick, avatar, em, sleep, now, syncBal,
         setOff: v => { off = v; }, get C() { return C; } }
};
})();
