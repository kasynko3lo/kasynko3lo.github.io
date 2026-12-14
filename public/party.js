/* ASTRA · gry do pokoi ze znajomymi: Czwórka, Warcaby, Statki, Kości oszusta.
   Ładuj PRZED duel.js:  <script src="party.js"></script>
   API: AstraParty.mount(hostEl, gameType, ctx), AstraParty.update(gameView), AstraParty.unmount()
   ctx = { rpc, avH, esc, toast, errMsg, sfx, reload } (z duel.js). Wymaga SQL party_games.sql. */
(() => {
'use strict';
const CSS = `.pt{--ac:#00e701;--bg:#0f212e;--pn:#1a2c38;--ln:#2f4553;color:#e8f3ff;font-family:Figtree,system-ui,sans-serif;max-width:760px;margin:0 auto}
.pt *{box-sizing:border-box}
.pt-bar{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:0 0 10px}
.pt-pl{display:flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border-radius:99px;background:#102331;border:2px solid #ffffff1c;transition:border-color .25s,box-shadow .25s,transform .25s,opacity .3s;min-width:0}
.pt-pl .av{width:34px;height:34px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#16384f;flex:none;font-size:20px}
.pt-pl .av img{width:100%;height:100%;object-fit:cover}
.pt-pl b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px}
.pt-pl i{font-style:normal;font-size:12px;color:#9fb8cc;font-weight:800}
.pt-pl .sw{width:12px;height:12px;border-radius:50%;flex:none;box-shadow:0 0 8px currentColor;background:currentColor}
.pt-pl.turn{border-color:var(--ac);box-shadow:0 0 18px #00e70066;transform:translateY(-3px)}
.pt-pl.turn:after{content:'';width:8px;height:8px;border-radius:50%;background:var(--ac);animation:ptBlink 1s infinite}
.pt-pl.me b{color:#ffd76a}.pt-pl.out{opacity:.42;filter:grayscale(.8)}
@keyframes ptBlink{50%{opacity:.2}}
.pt-stage{position:relative;border-radius:18px;padding:12px;background:radial-gradient(120% 90% at 50% 0%,#17364d,#0b1823 75%);border:1px solid #2f4553;box-shadow:0 14px 40px #0008,inset 0 0 40px #0006;overflow:hidden}
.pt-msg{min-height:26px;margin:10px 0 0;text-align:center;font-weight:800;font-size:14px;color:#cfe3f5}
.pt-msg.go{color:var(--ac)}.pt-msg.bad{color:#ff6b7d}
.pt-ban{position:absolute;left:50%;top:44%;z-index:30;pointer-events:none;white-space:nowrap;font:900 clamp(30px,9vw,60px) Figtree,system-ui,sans-serif;letter-spacing:.04em;animation:ptBan 2.6s cubic-bezier(.2,.9,.3,1.1) forwards}
.pt-ban.win{color:#ffd76a;text-shadow:0 0 30px #ffb300,0 4px 0 #5a3a00}.pt-ban.lose{color:#ff6b7d;text-shadow:0 0 26px #ff3b5c,0 4px 0 #4a0a18}.pt-ban.draw{color:#8fe8ff;text-shadow:0 0 24px #22d3ee}
@keyframes ptBan{0%{opacity:0;transform:translate(-50%,-50%) scale(.3) rotate(-6deg)}14%{opacity:1;transform:translate(-50%,-50%) scale(1.2)}26%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-62%) scale(1.05)}}
.pt-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:25}
.pt .btn2{border:0;border-radius:12px;padding:11px 16px;font:800 14px Figtree,system-ui,sans-serif;color:#061006;background:linear-gradient(135deg,#00e701,#00a83a);cursor:pointer;box-shadow:0 4px 0 #006b24;transition:transform .1s,box-shadow .1s,opacity .2s}
.pt .btn2:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 #006b24}.pt .btn2:disabled{opacity:.4;cursor:not-allowed}
.pt .btn2.gh{background:#142b40;color:#e8f4ff;box-shadow:0 4px 0 #0a1a28;border:1px solid #2d4d6b}.pt .btn2.red{background:linear-gradient(135deg,#ff5a72,#d6213e);color:#fff;box-shadow:0 4px 0 #86091f}
/* ---- Czwórka ---- */
.c4{width:min(100%,460px);margin:0 auto;position:relative;user-select:none}
.c4-top{height:calc(100%/7);position:relative;aspect-ratio:7/1}
.c4-ghost{position:absolute;top:6%;width:calc(100%/7);aspect-ratio:1;transition:left .12s;opacity:0;pointer-events:none}
.c4-ghost.on{opacity:.8}
.c4-wrap{position:relative;aspect-ratio:7/6;border-radius:14px}
.c4-disc{position:absolute;width:calc(100%/7);height:calc(100%/6)}
.c4-disc i{display:block;position:absolute;inset:8%;border-radius:50%}
.c4-disc.p1 i,.c4-ghost.p1 i{background:radial-gradient(circle at 35% 30%,#ffb4b4,#ef4444 40%,#991b1b);box-shadow:inset 0 -4px 8px #0006,0 0 14px #ef444455}
.c4-disc.p2 i,.c4-ghost.p2 i{background:radial-gradient(circle at 35% 30%,#fff3a8,#facc15 40%,#a16207);box-shadow:inset 0 -4px 8px #0006,0 0 14px #facc1555}
.c4-ghost i{display:block;position:absolute;inset:8%;border-radius:50%}
.c4-disc i:after{content:'';position:absolute;inset:18%;border-radius:50%;border:2px solid #0003}
.c4-disc.drop{animation:c4drop var(--t,.6s) cubic-bezier(.45,0,.9,.6) both}
@keyframes c4drop{0%{transform:translateY(calc(var(--r)*-100% - 130%))}62%{transform:translateY(0)}74%{transform:translateY(-14%)}86%{transform:translateY(0)}93%{transform:translateY(-4%)}100%{transform:translateY(0)}}
.c4-disc.win i{animation:c4win .7s ease-in-out infinite alternate;outline:3px solid #fff;outline-offset:-3px}
@keyframes c4win{to{filter:brightness(1.5) drop-shadow(0 0 12px #fff);transform:scale(1.08)}}
.c4-disc.last i:before{content:'';position:absolute;left:50%;top:50%;width:18%;height:18%;margin:-9% 0 0 -9%;border-radius:50%;background:#fff;opacity:.85}
.c4-frame{position:absolute;inset:0;border-radius:14px;background:radial-gradient(circle at center,transparent 0 40%,#2563eb 41%);background-size:calc(100%/7) calc(100%/6);box-shadow:inset 0 0 0 5px #1e40af,0 10px 24px #0009;pointer-events:none;filter:drop-shadow(0 3px 0 #1e3a8a)}
.c4-cols{position:absolute;inset:0;display:grid;grid-template-columns:repeat(7,1fr);z-index:3}
.c4-cols button{border:0;background:none;cursor:pointer}.c4-cols button:disabled{cursor:default}
.c4-cols button:not(:disabled):hover{background:linear-gradient(#ffffff14,#ffffff00)}
.c4-line{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4}
/* ---- Warcaby ---- */
.ck{width:min(100%,560px);margin:0 auto;position:relative;user-select:none}
.ck-board{position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;box-shadow:0 0 0 6px #5b3a1e,0 0 0 8px #d4af55,0 16px 36px #000a;display:grid;grid-template-columns:repeat(10,1fr)}
.ck-sq{position:relative;cursor:default}.ck-sq.l{background:linear-gradient(135deg,#f3dfb6,#e3c791)}.ck-sq.d{background:linear-gradient(135deg,#9a6b3f,#7c5330)}
.ck-sq.dest:after{content:'';position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:#00e701;box-shadow:0 0 14px #00e701;animation:ckPulse 1s infinite}
.ck-sq.dest{cursor:pointer}.ck-sq.sel{box-shadow:inset 0 0 0 3px #ffd76a}.ck-sq.lm{box-shadow:inset 0 0 0 3px #38bdf866}
@keyframes ckPulse{50%{transform:scale(1.4);opacity:.6}}
.ck-pc{position:absolute;width:10%;height:10%;padding:1.2%;transition:left .3s cubic-bezier(.4,0,.2,1),top .3s cubic-bezier(.4,0,.2,1),opacity .3s,transform .3s;pointer-events:none;z-index:2}
.ck-pc i{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;font-style:normal;font-size:clamp(10px,3.4vw,22px);position:relative;box-shadow:0 4px 0 #0007,0 8px 10px #0006}
.ck-pc.w i{background:radial-gradient(circle at 35% 30%,#fff,#e8dcc4 55%,#b8a47c);color:#8a6a00;border:2px solid #fff8}
.ck-pc.b i{background:radial-gradient(circle at 35% 30%,#6b7280,#1f2937 55%,#030712);color:#ffd76a;border:2px solid #0008}
.ck-pc i:before{content:'';position:absolute;inset:16%;border-radius:50%;border:2px solid #0002}
.ck-pc.can{pointer-events:auto;cursor:pointer}.ck-pc.can i{animation:ckCan 1.3s ease-in-out infinite}
@keyframes ckCan{50%{box-shadow:0 4px 0 #0007,0 0 16px 3px #00e701}}
.ck-pc.sel i{box-shadow:0 4px 0 #0007,0 0 22px 5px #ffd76a;transform:translateY(-4px) scale(1.06)}
.ck-pc.cap i{outline:3px solid #ff3b5c;outline-offset:-2px}
.ck-pc.gone{opacity:0;transform:scale(.3) rotate(40deg)}
.ck-pc.mv{z-index:5}
/* ---- Statki ---- */
.sh{display:grid;gap:14px;width:100%}
.sh-boards{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:14px;align-items:start}
@media(max-width:620px){.sh-boards{grid-template-columns:1fr}.sh-boards .sh-b.me{max-width:250px;margin:0 auto}}
.sh-b h4{margin:0 0 6px;font-size:12px;letter-spacing:.14em;color:#8fd3f0;text-align:center;text-transform:uppercase}
.sh-grid{position:relative;aspect-ratio:1;display:grid;grid-template-columns:repeat(10,1fr);grid-template-rows:repeat(10,1fr);border-radius:12px;overflow:hidden;border:2px solid #2d6a8c;background:linear-gradient(160deg,#0e4a70,#082b45 60%,#05172a);box-shadow:0 0 0 1px #8fe8ff22,0 10px 30px #0008,inset 0 0 40px #0007}
.sh-grid:before{content:'';position:absolute;inset:-50%;background:repeating-linear-gradient(100deg,#ffffff07 0 14px,#ffffff00 14px 40px);animation:shWave 9s linear infinite;pointer-events:none}
@keyframes shWave{to{transform:translateX(12%)}}
.sh-c{position:relative;border:1px solid #8fe8ff14;cursor:default}
.sh-grid.fire .sh-c:not(.x):hover{background:#ff3b5c33;cursor:crosshair;box-shadow:inset 0 0 0 2px #ff3b5c}
.sh-c.s{background:linear-gradient(135deg,#8896a8,#4b5a6e);box-shadow:inset 0 0 0 1px #ffffff33}
.sh-c.s.sk{background:linear-gradient(135deg,#7f1d1d,#450a0a)}
.sh-c.pv{background:#00e70055}.sh-c.pb{background:#ff3b5c66}
.sh-c.m:after{content:'';position:absolute;left:36%;top:36%;width:28%;height:28%;border-radius:50%;background:#cfefff;opacity:.9}
.sh-c.h:after{content:'🔥';position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(9px,2.6vw,16px);animation:shFlame .5s infinite alternate}
@keyframes shFlame{to{transform:scale(1.2) rotate(6deg)}}
.sh-c.h{background:#7c2d1266}
.sh-c.kk{box-shadow:inset 0 0 0 2px #ff3b5c}
.sh-fx{position:absolute;pointer-events:none;z-index:6;width:10%;height:10%;display:grid;place-items:center}
.sh-fx.miss i{width:80%;height:80%;border-radius:50%;border:3px solid #cfefff;animation:shRip .9s ease-out forwards}
.sh-fx.hit i{width:60%;height:60%;border-radius:50%;background:radial-gradient(circle,#fff,#ffb300 40%,#ff3b00 70%,#0000 72%);animation:shBoom .8s ease-out forwards}
.sh-fx.sunk i{width:60%;height:60%;border-radius:50%;background:radial-gradient(circle,#fff,#ff8a00 35%,#ff1d1d 65%,#0000 68%);animation:shBoom2 1.3s ease-out forwards}
@keyframes shRip{from{transform:scale(.2);opacity:1}to{transform:scale(2.6);opacity:0}}
@keyframes shBoom{from{transform:scale(.2);opacity:1}to{transform:scale(3.4);opacity:0}}
@keyframes shBoom2{from{transform:scale(.2);opacity:1}to{transform:scale(7);opacity:0}}
.sh-shake{animation:shShake .45s}@keyframes shShake{20%{transform:translate(-5px,2px)}40%{transform:translate(5px,-2px)}60%{transform:translate(-4px,-1px)}80%{transform:translate(3px,2px)}}
.sh-tools{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center}
.sh-ship{display:flex;gap:3px;padding:7px;border-radius:10px;background:#102331;border:2px solid #ffffff1c;cursor:pointer}
.sh-ship.on{border-color:var(--ac)}.sh-ship.done{opacity:.35}.sh-ship i{width:16px;height:16px;border-radius:3px;background:linear-gradient(135deg,#8896a8,#4b5a6e)}
.sh-fleet{display:flex;gap:6px;justify-content:center;margin-top:6px}.sh-fleet span{display:flex;gap:2px}.sh-fleet i{width:9px;height:9px;border-radius:2px;background:#8896a8}.sh-fleet span.dead i{background:#ef4444}
/* ---- Kości oszusta ---- */
.ld{display:grid;gap:12px;justify-items:center}
.ld-table{position:relative;width:100%;min-height:170px;border-radius:120px/70px;background:radial-gradient(closest-side,#13805a,#0a4a35 75%,#06291e);border:6px solid #6b3f1c;box-shadow:0 0 0 2px #d4af55,0 12px 30px #000a,inset 0 0 50px #0009;display:grid;place-items:center;padding:14px}
.ld-bid{text-align:center;transition:transform .3s}.ld-bid small{display:block;font-weight:800;letter-spacing:.2em;font-size:10px;color:#a6f0cf}
.ld-bid b{font-size:clamp(34px,10vw,56px);font-weight:900;color:#fff;text-shadow:0 3px 0 #0a3a2a;display:inline-flex;align-items:center;gap:10px}
.ld-bid.pop{animation:ldPop .5s cubic-bezier(.2,1.6,.4,1)}@keyframes ldPop{from{transform:scale(.4);opacity:0}}
.ld-bid span{font-size:12px;color:#d7ffee;font-weight:800}
.ld-die{--s:44px;width:var(--s);height:var(--s);border-radius:22%;background:linear-gradient(145deg,#fff,#d8dee6);box-shadow:inset 0 -3px 0 #0002,0 3px 0 #9aa5b3,0 6px 10px #0006;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:calc(var(--s)*.15);gap:0;position:relative;flex:none}
.ld-die u{width:78%;height:78%;margin:auto;border-radius:50%;background:radial-gradient(circle at 35% 30%,#475569,#0f172a);visibility:hidden}.ld-die.o1 u:nth-child(5),.ld-die.o2 u:nth-child(1),.ld-die.o2 u:nth-child(9),.ld-die.o3 u:nth-child(1),.ld-die.o3 u:nth-child(5),.ld-die.o3 u:nth-child(9),.ld-die.o4 u:nth-child(1),.ld-die.o4 u:nth-child(3),.ld-die.o4 u:nth-child(7),.ld-die.o4 u:nth-child(9),.ld-die.o5 u:nth-child(1),.ld-die.o5 u:nth-child(3),.ld-die.o5 u:nth-child(5),.ld-die.o5 u:nth-child(7),.ld-die.o5 u:nth-child(9),.ld-die.o6 u:nth-child(1),.ld-die.o6 u:nth-child(3),.ld-die.o6 u:nth-child(4),.ld-die.o6 u:nth-child(6),.ld-die.o6 u:nth-child(7),.ld-die.o6 u:nth-child(9){visibility:visible}
.ld-die.o1 u:nth-child(5){background:radial-gradient(circle at 35% 30%,#ff8a9b,#c1121f)}
.ld-die.hid{background:linear-gradient(145deg,#7f1d1d,#450a0a);box-shadow:inset 0 -3px 0 #0003,0 3px 0 #2a0505,0 6px 10px #0006}.ld-die.hid u{visibility:hidden!important}
.ld-die.hid:after{content:'?';position:absolute;inset:0;display:grid;place-items:center;color:#fca5a5;font:900 calc(var(--s)*.5) Figtree,sans-serif}
.ld-die.roll{animation:ldRoll .8s cubic-bezier(.3,1.2,.4,1) both;animation-delay:var(--d,0s)}
@keyframes ldRoll{0%{transform:translateY(-90px) rotate(-300deg) scale(.5);opacity:0}55%{transform:translateY(6px) rotate(40deg) scale(1.05);opacity:1}75%{transform:translateY(-10px) rotate(-12deg)}100%{transform:none}}
.ld-die.match{box-shadow:0 0 0 3px #ffd76a,0 0 22px #ffd76a,0 3px 0 #9aa5b3}.ld-die.dim{opacity:.35}
.ld-die.flip{animation:ldFlip .6s both;animation-delay:var(--d,0s)}@keyframes ldFlip{from{transform:rotateY(90deg) scale(.6);opacity:0}to{transform:none;opacity:1}}
.ld-row{display:flex;gap:7px;flex-wrap:wrap;justify-content:center}
.ld-rev{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;gap:7px;justify-content:center;align-items:center;background:#04141ce8;padding:12px;border-radius:inherit;animation:ldFade .3s}
@keyframes ldFade{from{opacity:0}}
.ld-rev .rw{display:flex;align-items:center;gap:8px}.ld-rev .rw b{font-size:12px;min-width:70px;text-align:right;color:#cfe3f5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:90px}
.ld-rev .tot{font:900 22px Figtree,sans-serif;color:#ffd76a;min-height:28px;text-shadow:0 0 16px #ffb300}.ld-rev .vd{font:900 20px Figtree,sans-serif;min-height:26px}
.ld-rev .vd.ok{color:#5dffa0}.ld-rev .vd.no{color:#ff6b7d}
.ld-ctl{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;width:100%}
.ld-q{display:flex;align-items:center;gap:6px}.ld-q button{width:38px;height:38px;border-radius:50%;border:1px solid #2d4d6b;background:#142b40;color:#fff;font:900 20px Figtree,sans-serif;cursor:pointer}
.ld-q b{min-width:34px;text-align:center;font-size:26px}
.ld-f{display:flex;gap:6px}.ld-f button{border:2px solid transparent;border-radius:12px;background:none;padding:3px;cursor:pointer}.ld-f button.on{border-color:var(--ac);box-shadow:0 0 14px #00e70066}
.ld-me{display:grid;gap:6px;justify-items:center}.ld-me small{font-size:11px;color:#9fb8cc;font-weight:800;letter-spacing:.14em}
@media(prefers-reduced-motion:reduce){.c4-disc.drop,.ld-die.roll,.ld-die.flip,.pt-ban{animation-duration:.01s}}
`;
if (!document.getElementById('pt-css')) { const s = document.createElement('style'); s.id = 'pt-css'; s.textContent = CSS; document.head.appendChild(s); }
const reduce = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (_) { return false; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ERRS = { not_your_turn: 'To nie Twoja kolej.', illegal_move: 'Nielegalny ruch.', column_full: 'Ta kolumna jest pełna.', bad_bid: 'Nieprawidłowa licytacja.', bid_too_low: 'Podbij ilość albo oczka.', no_bid: 'Nie ma jeszcze licytacji.',
  bad_fleet: 'Nieprawidłowe rozstawienie floty.', already_shot: 'Już tu strzelałeś.', already_ready: 'Flota już rozstawiona.', bad_phase: 'Teraz nie można tego zrobić.', not_active: 'Gra już się skończyła.', not_player: 'Nie jesteś w tej grze.', bad_move: 'Nieprawidłowy ruch.' };

/* ---------- efekty ---------- */
function confetti(host, n) {
  if (reduce()) return;
  const c = document.createElement('canvas'); c.className = 'pt-fx'; host.appendChild(c);
  const w = c.width = host.clientWidth, h = c.height = host.clientHeight, x = c.getContext('2d'), col = ['#ffd76a', '#8fe8ff', '#5dffa0', '#ff6b7d', '#fff'], P = [];
  for (let i = 0; i < (n || 120); i++) { const a = Math.random() * 6.283, s = 3 + Math.random() * 9; P.push({ x: w / 2, y: h * .45, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, r: 3 + Math.random() * 5, c: col[i % 5], l: 1 }); }
  (function f() { x.clearRect(0, 0, w, h); let on = 0; for (const p of P) { p.vy += .22; p.x += p.vx; p.y += p.vy; p.vx *= .986; p.l -= .011; if (p.l > 0) { on = 1; x.globalAlpha = p.l; x.fillStyle = p.c; x.fillRect(p.x, p.y, p.r, p.r * 1.6); } } if (on && c.isConnected) requestAnimationFrame(f); else c.remove(); })();
}
function banner(host, txt, cls) { const d = document.createElement('div'); d.className = 'pt-ban ' + cls; d.textContent = txt; host.appendChild(d); setTimeout(() => d.remove(), 2700); }

/* ---------- baza ---------- */
class Base {
  constructor(host, cx) {
    this.host = host; this.cx = cx; this.g = null; this.busy = 0; this.dead = 0; this.ended = null; this.barKey = '';
    host.innerHTML = '<div class="pt"><div class="pt-bar"></div><div class="pt-stage"></div><div class="pt-msg"></div></div>';
    this.bar = host.querySelector('.pt-bar'); this.stage = host.querySelector('.pt-stage'); this.msgEl = host.querySelector('.pt-msg');
    this.build();
  }
  me() { return this.g.me; }
  nm(id) { const p = this.g.players.find(x => x.id == id); return p ? p.username : '?'; }
  pg() { return (this.g.state && this.g.state.pg) || null; }
  say(t, c) { if (this.msgEl.textContent !== t) this.msgEl.textContent = t; this.msgEl.className = 'pt-msg' + (c ? ' ' + c : ''); }
  pills(extra, turnId, swatch) {
    const g = this.g, key = JSON.stringify([g.players.map(p => [p.id, p.left]), turnId, g.players.map(p => extra ? extra(p) : '')]);
    if (key === this.barKey) return; this.barKey = key;
    this.bar.innerHTML = g.players.map(p => '<div class="pt-pl' + (p.id == turnId && g.status == 'active' ? ' turn' : '') + (p.id == g.me ? ' me' : '') + (p.left ? ' out' : '') + '">' +
      (swatch ? '<span class="sw" style="color:' + swatch(p) + '"></span>' : '') + '<span class="av">' + this.cx.avH(p) + '</span><b>' + this.cx.esc(p.username) + (p.id == g.me ? ' (Ty)' : '') + '</b>' + (extra ? '<i>' + extra(p) + '</i>' : '') + '</div>').join('');
  }
  async move(a) {
    if (this.busy || this.dead) return false; this.busy = 1;
    try { await this.cx.rpc('party_move', { p_game: this.g.id, p_a: a }); await this.cx.reload(); return true; }
    catch (e) { const m = String((e && e.message) || ''), k = Object.keys(ERRS).find(z => m.includes(z)); this.cx.toast(k ? ERRS[k] : this.cx.errMsg(e), 1); this.cx.sfx('error'); return false; }
    finally { this.busy = 0; }
  }
  finish() {
    const g = this.g; if (g.status != 'finished') return; const key = g.id + ':' + (g.game_no || 1); if (this.ended === key) return; this.ended = key;
    const me = g.players.find(p => p.id == g.me) || {}, wins = g.players.filter(p => p.result == 'win'), draw = wins.length > 1 && wins.length == g.players.filter(p => !p.left).length;
    if (draw) { banner(this.stage, 'REMIS', 'draw'); this.cx.sfx('flip'); }
    else if (me.result == 'win') { banner(this.stage, 'WYGRANA!', 'win'); confetti(this.stage, 170); this.cx.sfx('success'); }
    else { banner(this.stage, 'PORAŻKA', 'lose'); this.cx.sfx('error'); }
  }
  update(g) { const first = !this.g; this.g = g; this.sync(first); this.finish(); }
  destroy() { this.dead = 1; }
}

/* =====================================================================
   CZWÓRKA
   ===================================================================== */
class C4 extends Base {
  build() {
    this.stage.innerHTML = '<div class="c4"><div class="c4-top"><div class="c4-ghost"><i></i></div></div><div class="c4-wrap"><svg class="c4-line" viewBox="0 0 700 600" preserveAspectRatio="none"></svg><div class="c4-discs"></div><div class="c4-frame"></div><div class="c4-cols">' +
      [0, 1, 2, 3, 4, 5, 6].map(c => '<button type="button" data-c="' + c + '" aria-label="Kolumna ' + (c + 1) + '"></button>').join('') + '</div></div></div>';
    this.discs = this.stage.querySelector('.c4-discs'); this.ghost = this.stage.querySelector('.c4-ghost'); this.line = this.stage.querySelector('.c4-line'); this.cols = [...this.stage.querySelectorAll('.c4-cols button')]; this.have = new Map(); this.lineFor = '';
    this.cols.forEach(b => { const c = +b.dataset.c; b.onclick = () => this.move({ c }); b.onmouseenter = () => this.hover(c); b.onfocus = () => this.hover(c); });
    this.stage.querySelector('.c4-cols').onmouseleave = () => this.ghost.classList.remove('on');
  }
  seat(id) { const pg = this.pg(); return pg && pg.seat ? +pg.seat[id] : 0; }
  hover(c) { const pg = this.pg(), my = pg && pg.turn == this.g.me && this.g.status == 'active'; this.ghost.classList.toggle('on', !!my); this.ghost.style.left = (c * 100 / 7) + '%'; this.ghost.className = 'c4-ghost p' + this.seat(this.g.me) + (my ? ' on' : ''); }
  sync(first) {
    const g = this.g, pg = this.pg(); if (!pg) { this.say('Przygotowuję planszę…'); return; }
    const b = pg.b, last = pg.last && pg.last.r != null ? pg.last : null, win = new Set(pg.win || []);
    const col = id => this.seat(id) == 1 ? '#ef4444' : '#facc15';
    this.pills(p => '', pg.turn, p => col(p.id));
    for (let i = 0; i < 42; i++) {
      const v = +b[i]; if (!v || this.have.has(i)) continue;
      const r = (i / 7) | 0, c = i % 7, d = document.createElement('div'), isLast = last && last.r == r && last.c == c;
      d.className = 'c4-disc p' + v + (isLast && !first && !reduce() ? ' drop' : ''); d.style.cssText = 'left:' + (c * 100 / 7) + '%;top:' + (r * 100 / 6) + '%;--r:' + r + ';--t:' + (.42 + r * .06) + 's';
      d.innerHTML = '<i></i>'; this.discs.appendChild(d); this.have.set(i, d);
      if (isLast && !first) { this.cx.sfx('tick'); setTimeout(() => { if (!this.dead) this.cx.sfx('flip'); }, (.42 + r * .06) * 600); }
    }
    for (const [i, d] of this.have) { d.classList.toggle('win', win.has(i)); d.classList.toggle('last', !!last && last.r * 7 + last.c == i && !win.has(i)); }
    const wk = [...win].join(',');
    if (wk !== this.lineFor) {
      this.lineFor = wk;
      if (win.size) { const a = [...win].sort((x, y) => x - y), p = i => [(i % 7 + .5) * 100, ((i / 7 | 0) + .5) * 100]; const s = p(a[0]), e = p(a[a.length - 1]);
        setTimeout(() => { if (!this.dead) this.line.innerHTML = '<line x1="' + s[0] + '" y1="' + s[1] + '" x2="' + e[0] + '" y2="' + e[1] + '" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".9" style="filter:drop-shadow(0 0 10px #fff)"/>'; }, first ? 0 : 700); }
      else this.line.innerHTML = '';
    }
    const my = g.status == 'active' && pg.turn == g.me;
    this.cols.forEach((bt, c) => { bt.disabled = !my || b[c] != '0'; });
    this.say(g.status != 'active' ? (pg.draw ? 'Remis: plansza pełna.' : 'Koniec gry.') : my ? 'Twoja kolej: wybierz kolumnę.' : 'Ruch przeciwnika: ' + this.nm(pg.turn) + '…', my ? 'go' : '');
  }
}

/* =====================================================================
   WARCABY
   ===================================================================== */
class Checkers extends Base {
  build() {
    this.stage.innerHTML = '<div class="ck"><div class="ck-board"></div></div>'; this.board = this.stage.querySelector('.ck-board'); this.pcs = new Map(); this.sel = -1; this.part = []; this.lastN = -1; this.q = Promise.resolve(); this.flip = false;
    let h = ''; for (let i = 0; i < 100; i++) h += '<div class="ck-sq ' + (((i / 10 | 0) + i % 10) % 2 ? 'd' : 'l') + '" data-i="' + i + '"></div>'; this.board.innerHTML = h;
    this.board.onclick = e => { const el = e.target.closest('[data-i]'); if (el) this.click(+el.dataset.i); };
  }
  pos(i) { let r = i / 10 | 0, c = i % 10; if (this.flip) { r = 9 - r; c = 9 - c; } return 'left:' + c * 10 + '%;top:' + r * 10 + '%'; }
  legal() { return (this.g.priv && this.g.priv.legal) || []; }
  mk(i, ch) {
    const el = document.createElement('div'); el.className = 'ck-pc ' + ch.toLowerCase() + (ch != ch.toLowerCase() ? ' k' : ''); el.style.cssText = this.pos(i);
    el.innerHTML = '<i>' + (ch != ch.toLowerCase() ? '♛' : '') + '</i>'; el.onclick = () => this.click(i); this.pcs.set(i, el); this.board.appendChild(el); return el;
  }
  draw(b) {
    for (const [i, el] of [...this.pcs]) { const ch = b[i]; if (ch == '.' || el.dataset.ch != ch) { el.remove(); this.pcs.delete(i); } }
    for (let i = 0; i < 100; i++) { const ch = b[i]; if (ch == '.') continue; let el = this.pcs.get(i); if (!el) { el = this.mk(i, ch); el.dataset.ch = ch; } else el.style.cssText = this.pos(i); }
  }
  marks() {
    const g = this.g, pg = this.pg(), my = g.status == 'active' && pg.turn == g.me, L = my ? this.legal() : [], froms = new Set(L.map(m => m.f));
    const cand = this.sel >= 0 ? L.filter(m => m.f == this.sel && this.part.every((s, k) => m.p[k] == s)) : [], next = new Set(cand.map(m => m.p[this.part.length]).filter(x => x != null)), caps = new Set(cand.flatMap(m => m.c));
    this.board.querySelectorAll('.ck-sq').forEach(sq => { const i = +sq.dataset.i; sq.classList.toggle('dest', next.has(i)); sq.classList.toggle('sel', i == this.sel); sq.classList.toggle('lm', !!(pg.last && pg.last.f != null && (i == pg.last.f || (pg.last.p || []).includes(i)))); });
    for (const [i, el] of this.pcs) { el.classList.toggle('can', my && froms.has(i) && this.sel < 0); el.classList.toggle('sel', i == this.sel); el.classList.toggle('cap', caps.has(i)); if (my && froms.has(i)) el.classList.add('can'); else el.classList.remove('can'); }
  }
  click(i) {
    const g = this.g, pg = this.pg(); if (!pg || g.status != 'active' || pg.turn != g.me || this.busy || this.anim) return;
    const L = this.legal(), froms = new Set(L.map(m => m.f));
    if (this.sel >= 0) {
      const cand = L.filter(m => m.f == this.sel && this.part.every((s, k) => m.p[k] == s)), next = cand.map(m => m.p[this.part.length]);
      if (next.includes(i)) { this.part.push(i); const done = cand.find(m => m.p.length == this.part.length); this.cx.sfx('click');
        if (done) { const a = { f: this.sel, p: this.part.slice() }; this.sel = -1; this.part = []; this.marks(); this.move(a); return; } this.marks(); return; }
      if (this.part.length == 0 && froms.has(i) && i != this.sel) { this.sel = i; this.marks(); return; }
      this.sel = -1; this.part = []; this.marks(); return;
    }
    if (froms.has(i)) { this.sel = i; this.part = []; this.cx.sfx('flip'); this.marks(); }
  }
  async animate(last, b) {
    this.anim = 1;
    try {
      let el = this.pcs.get(last.f); if (!el) { this.draw(b); return; }
      el.classList.add('mv'); const path = last.p, caps = new Set(last.c); let cur = last.f;
      for (const to of path) {
        const r0 = cur / 10 | 0, c0 = cur % 10, r1 = to / 10 | 0, c1 = to % 10, dr = Math.sign(r1 - r0), dc = Math.sign(c1 - c0);
        el.style.cssText = this.pos(to); this.cx.sfx('flip');
        for (let k = 1; k < Math.abs(r1 - r0); k++) { const s = (r0 + dr * k) * 10 + c0 + dc * k; if (caps.has(s)) { const ce = this.pcs.get(s); if (ce) { setTimeout(() => { ce.classList.add('gone'); this.cx.sfx('hit'); }, 150); } } }
        await wait(reduce() ? 60 : 340); cur = to;
      }
      await wait(150);
    } finally { this.anim = 0; this.draw(b); this.marks(); }
  }
  sync(first) {
    const g = this.g, pg = this.pg(); if (!pg) { this.say('Przygotowuję planszę…'); return; }
    this.flip = pg.k == g.me; this.board.parentNode.dataset.f = this.flip ? 1 : 0;
    const cnt = (b, u) => [...b].filter(ch => ch.toLowerCase() == u).length;
    this.pills(p => cnt(pg.b, p.id == pg.w ? 'w' : 'b') + ' 🔘', pg.turn, p => p.id == pg.w ? '#f3e6c4' : '#1f2937');
    const n = pg.n || 0, last = pg.last && pg.last.f != null ? pg.last : null;
    if (first || this.lastN < 0) { this.draw(pg.b); this.lastN = n; }
    else if (n != this.lastN && last) { this.lastN = n; this.sel = -1; this.part = []; this.q = this.q.then(() => this.animate(last, pg.b)).then(() => { if (!this.dead) this.msg(); }); }
    else if (!this.anim) this.draw(pg.b);
    if (!this.anim) { this.marks(); this.msg(); }
  }
  msg() {
    const g = this.g, pg = this.pg(), my = g.status == 'active' && pg.turn == g.me, L = my ? this.legal() : [], cap = L.length && L[0].c.length;
    this.say(g.status != 'active' ? (pg.draw ? 'Remis: 50 ruchów bez bicia.' : 'Koniec gry.') : my ? (cap ? 'Bicie jest obowiązkowe! Wybierz pionek.' : 'Twoja kolej: wybierz pionek.') : 'Ruch przeciwnika: ' + this.nm(pg.turn) + '…', my ? 'go' : '');
  }
}

/* =====================================================================
   STATKI
   ===================================================================== */
const FLEET = [5, 4, 3, 3, 2];
class Ships extends Base {
  build() {
    this.mine = []; this.dir = 0; this.cur = 0; this.hover = -1; this.seenMine = -1; this.seenRad = -1; this.phaseKey = '';
    this.stage.innerHTML = '<div class="sh"></div>'; this.root = this.stage.firstChild;
  }
  cells(s) { const o = []; for (let j = 0; j < s.l; j++) o.push(s.d == 0 ? s.r * 10 + s.c + j : (s.r + j) * 10 + s.c); return o; }
  fits(s, ignore) { if (s.d == 0 ? s.c + s.l > 10 : s.r + s.l > 10) return false; const occ = new Set(this.mine.filter((_, k) => k != ignore).flatMap(x => this.cells(x))); return !this.cells(s).some(c => occ.has(c)); }
  grid(cls, id) { let h = '<div class="sh-grid ' + cls + '" id="' + id + '">'; for (let i = 0; i < 100; i++) h += '<div class="sh-c" data-i="' + i + '"></div>'; return h + '</div>'; }
  randomFleet() {
    const out = []; for (const l of FLEET) { for (let t = 0; t < 400; t++) { const s = { r: Math.floor(Math.random() * 10), c: Math.floor(Math.random() * 10), l, d: Math.random() < .5 ? 0 : 1 }; const sv = this.mine; this.mine = out; const ok = this.fits(s); this.mine = sv; if (ok) { out.push(s); break; } } }
    return out;
  }
  setup() {
    const placed = this.mine.length, key = 'setup' + this.g.id + this.g.game_no;
    if (this.phaseKey !== key) { this.phaseKey = key; this.mine = []; this.cur = 0; this.dir = 0;
      this.root.innerHTML = '<div class="sh-b"><h4>Rozstaw swoją flotę</h4>' + this.grid('', 'gm') + '</div><div class="sh-tools" id="tl"></div><div class="sh-tools" id="ac"></div>';
      const gm = this.root.querySelector('#gm');
      gm.onmousemove = e => { const el = e.target.closest('[data-i]'); this.hover = el ? +el.dataset.i : -1; this.paintSetup(); };
      gm.onmouseleave = () => { this.hover = -1; this.paintSetup(); };
      gm.onclick = e => { const el = e.target.closest('[data-i]'); if (!el || this.ready()) return; const i = +el.dataset.i; this.hover = i; this.place(i); };
      this.root.querySelector('#ac').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id == 'rot') { this.dir ^= 1; this.paintSetup(); } else if (b.id == 'rnd') { this.mine = this.randomFleet(); this.cur = 5; this.paintSetup(); this.cx.sfx('flip'); } else if (b.id == 'clr') { this.mine = []; this.cur = 0; this.paintSetup(); } else if (b.id == 'ok') this.move({ a: 'place', ships: this.mine }); };
      this.root.querySelector('#tl').onclick = e => { const s = e.target.closest('[data-s]'); if (s && !this.ready()) { this.cur = +s.dataset.s; this.paintSetup(); } };
    }
    this.paintSetup();
  }
  ready() { const pg = this.pg(); return pg && pg.ready && pg.ready[this.g.me]; }
  place(i) {
    if (this.cur >= 5) return; const l = FLEET[this.cur], s = { r: i / 10 | 0, c: i % 10, l, d: this.dir };
    if (!this.fits(s)) { this.cx.sfx('error'); return; } this.mine.push(s); this.cx.sfx('flip');
    const used = new Set(this.mine.map(x => x.l + ':' + this.mine.filter(y => y.l == x.l).length)); this.cur = FLEET.findIndex((l2, k) => this.mine.filter(y => y.l == l2).length <= FLEET.slice(0, k).filter(z => z == l2).length); if (this.cur < 0) this.cur = 5;
    this.paintSetup();
  }
  paintSetup() {
    const gm = this.root.querySelector('#gm'); if (!gm) return; const rd = this.ready(), occ = new Set(this.mine.flatMap(x => this.cells(x)));
    let pv = new Set(), ok = true; if (!rd && this.hover >= 0 && this.cur < 5) { const s = { r: this.hover / 10 | 0, c: this.hover % 10, l: FLEET[this.cur], d: this.dir }; ok = this.fits(s); const w = s.d == 0 ? s.c + s.l > 10 : s.r + s.l > 10; if (!w) pv = new Set(this.cells(s)); else { const t = { ...s }; t.l = s.d == 0 ? 10 - s.c : 10 - s.r; pv = new Set(this.cells(t)); ok = false; } }
    gm.querySelectorAll('.sh-c').forEach(c => { const i = +c.dataset.i; c.className = 'sh-c' + (occ.has(i) ? ' s' : '') + (pv.has(i) ? (ok ? ' pv' : ' pb') : ''); });
    const left = FLEET.map((l, k) => ({ l, k })), cnt = {}; this.mine.forEach(s => cnt[s.l] = (cnt[s.l] || 0) + 1);
    const tl = this.root.querySelector('#tl'), used = {}; tl.innerHTML = FLEET.map((l, k) => { used[l] = (used[l] || 0) + 1; const done = (cnt[l] || 0) >= used[l]; return '<div class="sh-ship' + (k == this.cur && !done ? ' on' : '') + (done ? ' done' : '') + '" data-s="' + k + '">' + '<i></i>'.repeat(l) + '</div>'; }).join('');
    const all = this.mine.length == 5;
    this.root.querySelector('#ac').innerHTML = rd ? '' : '<button class="btn2 gh" id="rot" type="button">⟳ Obróć (' + (this.dir ? 'pion' : 'poziom') + ')</button><button class="btn2 gh" id="rnd" type="button">🎲 Losuj</button><button class="btn2 gh" id="clr" type="button">Wyczyść</button><button class="btn2" id="ok" type="button"' + (all ? '' : ' disabled') + '>✔ Gotowe</button>';
    this.say(rd ? 'Czekam, aż przeciwnik rozstawi flotę…' : all ? 'Flota gotowa. Zatwierdź albo popraw.' : 'Kliknij na planszy, aby postawić statek (' + FLEET[this.cur] + ' pól).', rd ? '' : 'go');
  }
  battle(first) {
    const g = this.g, pg = this.pg(), me = g.me, opp = (pg.order || []).find(u => u != me), key = 'bt' + g.id + g.game_no;
    if (this.phaseKey !== key) { this.phaseKey = key; this.seenMine = first ? (((pg.shots || {})[opp] || []).length) : 0; this.seenRad = first ? (((pg.shots || {})[me] || []).length) : 0;
      this.root.innerHTML = '<div class="sh-boards"><div class="sh-b"><h4>Radar wroga · celuj tutaj</h4>' + this.grid('', 'gr') + '<div class="sh-fleet" id="fo"></div></div><div class="sh-b me"><h4>Twoja flota</h4>' + this.grid('', 'gm') + '<div class="sh-fleet" id="fm"></div></div></div>';
      this.root.querySelector('#gr').onclick = e => { const el = e.target.closest('[data-i]'); if (!el) return; const i = +el.dataset.i; this.shoot(i / 10 | 0, i % 10); };
    }
    const shotsMe = (pg.shots || {})[me] || [], shotsOpp = (pg.shots || {})[opp] || [], sunk = (pg.sunk || {})[me] || [], ships = (g.priv && g.priv.ships) || [];
    const myturn = g.status == 'active' && pg.turn == me;
    this.pills(p => p.id == me ? (shotsOpp.filter(s => s[2] >= 1).length) + '/17 🔥' : (shotsMe.filter(s => s[2] >= 1).length) + '/17 🎯', pg.turn);
    const gr = this.root.querySelector('#gr'), gm = this.root.querySelector('#gm'); gr.classList.toggle('fire', myturn);
    const sunkCells = new Set(sunk.flatMap(s => this.cells(s))), hitMap = new Map(shotsMe.map(s => [s[0] * 10 + s[1], s[2]]));
    gr.querySelectorAll('.sh-c').forEach(c => { const i = +c.dataset.i, v = hitMap.get(i); c.className = 'sh-c' + (v === undefined ? '' : ' x ' + (v == 0 ? 'm' : 'h')) + (sunkCells.has(i) ? ' s sk' : ''); });
    const mineCells = new Set(ships.flatMap(s => this.cells(s))), oppMap = new Map(shotsOpp.map(s => [s[0] * 10 + s[1], s[2]]));
    gm.querySelectorAll('.sh-c').forEach(c => { const i = +c.dataset.i, v = oppMap.get(i); c.className = 'sh-c' + (mineCells.has(i) ? ' s' : '') + (v === undefined ? '' : v == 0 ? ' m' : ' h'); });
    const fl = (shipsList, shots) => FLEET.map((l, k) => l).map(() => '').join('');
    const mineSunk = ships.map(s => this.cells(s).every(c => oppMap.get(c) >= 1)), oppSunkLens = sunk.map(s => s.l);
    this.root.querySelector('#fm').innerHTML = ships.map((s, k) => '<span class="' + (mineSunk[k] ? 'dead' : '') + '">' + '<i></i>'.repeat(s.l) + '</span>').join('');
    const left = FLEET.slice(); oppSunkLens.forEach(l => { const k = left.indexOf(l); if (k >= 0) left.splice(k, 1); });
    this.root.querySelector('#fo').innerHTML = FLEET.map(l => { const k = oppSunkLens.indexOf(l); return '<span class="' + (k >= 0 && FLEET.filter(x => x == l).length <= oppSunkLens.filter(x => x == l).length + 0 ? 'dead' : (oppSunkLens.filter(x => x == l).length >= 1 ? 'dead' : '')) + '">' + '<i></i>'.repeat(l) + '</span>'; }).join('');
    // animacje nowych strzałów
    if (!first) {
      for (let k = this.seenRad; k < shotsMe.length; k++) this.fx(gr, shotsMe[k]);
      for (let k = this.seenMine; k < shotsOpp.length; k++) this.fx(gm, shotsOpp[k], true);
    }
    this.seenRad = shotsMe.length; this.seenMine = shotsOpp.length;
    const lastShot = pg.last;
    this.say(g.status != 'active' ? 'Koniec bitwy.' : myturn ? (lastShot && lastShot.u == me && lastShot.res >= 1 ? 'Trafiony! Strzelasz jeszcze raz.' : 'Twoja kolej: kliknij pole na radarze.') : 'Strzela ' + this.nm(pg.turn) + '…', myturn ? 'go' : '');
  }
  fx(grid, s, mine) {
    const [r, c, res] = s, d = document.createElement('div'); d.className = 'sh-fx ' + (res == 0 ? 'miss' : res == 1 ? 'hit' : 'sunk'); d.style.left = c * 10 + '%'; d.style.top = r * 10 + '%'; d.innerHTML = '<i></i>';
    grid.appendChild(d); setTimeout(() => d.remove(), 1400);
    this.cx.sfx(res == 0 ? 'tick' : res == 1 ? 'hit' : 'boom');
    if (res >= 1 && !reduce()) { grid.classList.remove('sh-shake'); void grid.offsetWidth; grid.classList.add('sh-shake'); }
    if (res == 2) { banner(this.stage, mine ? 'TWÓJ STATEK ZATOPIONY' : 'ZATOPIONY!', mine ? 'lose' : 'win'); }
  }
  shoot(r, c) {
    const g = this.g, pg = this.pg(); if (!pg || g.status != 'active' || pg.phase != 'battle' || pg.turn != g.me) return;
    if (((pg.shots || {})[g.me] || []).some(s => s[0] == r && s[1] == c)) return; this.move({ a: 'shoot', r, c });
  }
  sync(first) {
    const pg = this.pg(); if (!pg) { this.say('Przygotowuję plansze…'); return; }
    if (pg.phase == 'setup') { this.pills(p => (pg.ready && pg.ready[p.id]) ? '✔ gotowy' : '…', null); this.setup(); }
    else this.battle(first);
  }
}

/* =====================================================================
   KOŚCI OSZUSTA
   ===================================================================== */
const die = (n, cls, extra) => '<div class="ld-die o' + n + (cls ? ' ' + cls : '') + '"' + (extra || '') + '>' + '<u></u>'.repeat(9) + '</div>';
const hidDie = () => '<div class="ld-die hid" style="--s:26px">' + '<u></u>'.repeat(9) + '</div>';
class Liar extends Base {
  build() {
    this.qv = 1; this.fv = 2; this.rnd = -1; this.revShown = -1; this.myKey = ''; this.revBusy = 0;
    this.stage.innerHTML = '<div class="ld"><div class="ld-row" id="ops"></div><div class="ld-table"><div class="ld-bid" id="bd"></div></div><div class="ld-me"><small>TWOJE KOŚCI</small><div class="ld-row" id="mine"></div></div><div class="ld-ctl" id="ct"></div></div>';
    this.ops = this.stage.querySelector('#ops'); this.bd = this.stage.querySelector('#bd'); this.mineEl = this.stage.querySelector('#mine'); this.ct = this.stage.querySelector('#ct'); this.table = this.stage.querySelector('.ld-table');
    this.ct.onclick = e => { const b = e.target.closest('button'); if (!b) return; const pg = this.pg(), tot = Object.values(pg.dice).reduce((a, x) => a + x, 0);
      if (b.dataset.q) { this.qv = clamp(this.qv + +b.dataset.q, this.minQ(), tot); this.ctl(); this.cx.sfx('click'); }
      else if (b.dataset.f) { this.fv = +b.dataset.f; this.fixQ(); this.ctl(); this.cx.sfx('click'); }
      else if (b.id == 'bid') this.move({ a: 'bid', q: this.qv, f: this.fv }); else if (b.id == 'liar') this.move({ a: 'liar' }); };
  }
  minQ() { const pg = this.pg(), bid = pg.bid; if (!bid) return 1; return this.fv > bid.f ? bid.q : bid.q + 1; }
  fixQ() { const tot = Object.values(this.pg().dice).reduce((a, x) => a + x, 0); this.qv = clamp(Math.max(this.qv, this.minQ()), 1, tot); }
  ctl() {
    const g = this.g, pg = this.pg(), my = g.status == 'active' && pg.turn == g.me && !this.revBusy, tot = Object.values(pg.dice).reduce((a, x) => a + x, 0), alive = (pg.dice[g.me] || 0) > 0;
    this.fixQ(); const minq = this.minQ(), can = my && this.qv <= tot && (this.qv > minq - 1);
    this.ct.innerHTML = !alive || g.status != 'active' ? '' : '<div class="ld-q"><button data-q="-1" type="button"' + (my ? '' : ' disabled') + '>−</button><b>' + this.qv + '×</b><button data-q="1" type="button"' + (my ? '' : ' disabled') + '>+</button></div>' +
      '<div class="ld-f">' + [1, 2, 3, 4, 5, 6].map(f => '<button data-f="' + f + '" type="button" class="' + (this.fv == f ? 'on' : '') + '"' + (my ? '' : ' disabled') + '>' + die(f, '', ' style="--s:34px"') + '</button>').join('') + '</div>' +
      '<button class="btn2" id="bid" type="button"' + (can ? '' : ' disabled') + '>Licytuj ' + this.qv + '× ' + this.fv + '</button><button class="btn2 red" id="liar" type="button"' + (my && pg.bid ? '' : ' disabled') + '>KŁAMIESZ!</button>';
  }
  async reveal(pg) {
    const res = pg.res, rev = pg.rev; if (!res || !rev) return; this.revBusy = 1; const me = this.g.me;
    const ov = document.createElement('div'); ov.className = 'ld-rev'; this.table.parentNode.style.position = 'relative'; this.stage.appendChild(ov);
    const rows = Object.keys(rev).map(u => '<div class="rw"><b>' + this.cx.esc(this.nm(u)) + '</b><div class="ld-row">' + rev[u].map((v, k) => die(v, 'flip' + (v == res.f || (res.f != 1 && v == 1) ? ' match' : ' dim'), ' style="--d:' + (k * .12) + 's;--s:34px"')).join('') + '</div></div>').join('');
    ov.innerHTML = '<div style="font-weight:800;color:#cfe3f5">' + this.cx.esc(this.nm(res.challenger)) + ' mówi: kłamiesz! Licytacja: ' + res.q + '× ' + res.f + '</div>' + rows + '<div class="tot"></div><div class="vd"></div>';
    this.cx.sfx('flip'); await wait(1300);
    const tot = ov.querySelector('.tot'); for (let i = 1; i <= res.cnt; i++) { tot.textContent = 'Razem: ' + i; this.cx.sfx('tick'); await wait(170); }
    const vd = ov.querySelector('.vd'); vd.className = 'vd ' + (res.loser == me ? 'no' : 'ok');
    vd.textContent = (res.ok ? 'Licytacja była prawdziwa' : 'Blef wyszedł na jaw') + ' · −1 kość: ' + this.nm(res.loser); this.cx.sfx(res.loser == me ? 'error' : 'success');
    if (res.loser != me && !reduce()) confetti(this.stage, 50);
    await wait(2600); ov.remove(); this.revBusy = 0; this.ctl();
  }
  sync(first) {
    const g = this.g, pg = this.pg(); if (!pg) { this.say('Przygotowuję stół…'); return; }
    this.pills(p => (pg.dice[p.id] || 0) + ' 🎲', pg.turn);
    this.ops.innerHTML = g.players.filter(p => p.id != g.me).map(p => '<div style="display:grid;gap:4px;justify-items:center;opacity:' + ((pg.dice[p.id] || 0) ? 1 : .35) + '"><small style="font-size:11px;font-weight:800">' + this.cx.esc(p.username) + '</small><div class="ld-row">' + Array.from({ length: pg.dice[p.id] || 0 }, hidDie).join('') + '</div></div>').join('');
    const dice = (g.priv && g.priv.dice) || [], mk = pg.rnd + ':' + dice.join('');
    if (mk !== this.myKey) { const roll = pg.rnd !== this.rnd && !first && !reduce(); this.myKey = mk; this.mineEl.innerHTML = dice.map((v, k) => die(v, roll ? 'roll' : '', roll ? ' style="--d:' + (.15 + k * .1) + 's"' : '')).join('') || '<span style="color:#9fb8cc;font-size:13px">Odpadłeś z gry</span>'; if (roll) this.cx.sfx('roll'); }
    if (pg.bid) { const k = pg.bid.q + 'x' + pg.bid.f + pg.rnd; if (this.bidKey !== k) { this.bidKey = k; this.bd.innerHTML = '<small>' + this.cx.esc(this.nm(pg.bid.u)).toUpperCase() + ' LICYTUJE</small><b>' + pg.bid.q + '× ' + die(pg.bid.f, '', ' style="--s:46px"') + '</b><span>' + (pg.bid.f == 1 ? 'tylko jedynki' : 'jedynki są dzikie') + '</span>'; this.bd.classList.remove('pop'); void this.bd.offsetWidth; if (!first) { this.bd.classList.add('pop'); this.cx.sfx('gem'); } } }
    else if (this.bidKey !== 'none' + pg.rnd) { this.bidKey = 'none' + pg.rnd; this.bd.innerHTML = '<small>NOWA RUNDA</small><b>Zacznij licytację</b><span>' + this.cx.esc(this.nm(pg.turn)) + ' otwiera</span>'; }
    if (pg.rnd !== this.rnd) { if (!first && pg.res && this.revShown !== pg.rnd) { this.revShown = pg.rnd; this.reveal(pg); } this.rnd = pg.rnd; if (pg.bid == null) { this.qv = 1; } }
    else if (first && pg.res) this.revShown = pg.rnd;
    this.ctl();
    const my = g.status == 'active' && pg.turn == g.me;
    this.say(g.status != 'active' ? 'Koniec gry.' : this.revBusy ? 'Odsłaniamy kości…' : my ? (pg.bid ? 'Twoja kolej: podbij licytację albo krzyknij „Kłamiesz!”.' : 'Twoja kolej: otwórz licytację.') : 'Licytuje ' + this.nm(pg.turn) + '…', my && !this.revBusy ? 'go' : '');
  }
}

/* ---------- API ---------- */
const CLS = { c4_duel: C4, checkers_duel: Checkers, ships_duel: Ships, liar_duel: Liar };
let cur = null;
window.AstraParty = {
  types: Object.keys(CLS),
  mount(host, type, cx) { this.unmount(); const K = CLS[type]; if (K) cur = new K(host, cx); },
  update(g) { if (cur) cur.update(g); },
  unmount() { if (cur) { cur.destroy(); cur = null; } }
};
})();
