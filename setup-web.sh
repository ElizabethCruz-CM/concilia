#!/bin/bash
# Concilia web app setup: writes the files and installs dependencies.
set -e
cd "$(dirname "$0")"
mkdir -p web/src
cat > web/package.json <<'CONCILIA_EOF'
{
  "name": "concilia-web",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host",
    "build": "tsc && vite build",
    "preview": "vite preview --host"
  },
  "dependencies": {
    "@stellar/freighter-api": "6.0.2",
    "@stellar/stellar-sdk": "17.5.0"
  },
  "devDependencies": {
    "typescript": "~5.9.3",
    "vite": "^8.4.4"
  }
}
CONCILIA_EOF
cat > web/tsconfig.json <<'CONCILIA_EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noUnusedLocals": true
  },
  "include": ["src"]
}
CONCILIA_EOF
cat > web/vite.config.ts <<'CONCILIA_EOF'
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  define: { global: "globalThis" },
  server: { allowedHosts: true },
});
CONCILIA_EOF
cat > web/index.html <<'CONCILIA_EOF'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Concilia · Invoices that reconcile themselves</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;800&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
CONCILIA_EOF
cat > web/src/style.css <<'CONCILIA_EOF'
:root {
  --rosa: #e4007c;
  --amarillo: #ffc72c;
  --azul: #0066cc;
  --verde: #00a76f;
  --tinta: #24152f;
  --gris: #6f6478;
  --linea: #efe9f2;
  --suave: #fbf8fd;
  --radio: 22px;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: "Nunito", system-ui, sans-serif;
  color: var(--tinta);
  background: #fff;
  overflow-x: hidden;
}
h1, h2, h3, h4 { font-family: "Baloo 2", system-ui, sans-serif; margin: 0; line-height: 1.05; }
a { color: var(--azul); }
button, input { font: inherit; }

/* ---------- Papel picado (sways) ---------- */
.picado { display: flex; height: 38px; overflow: hidden; }
.picado span {
  flex: 1; margin: 0 2px; transform-origin: top center;
  clip-path: polygon(0 0, 100% 0, 100% 62%, 85% 78%, 70% 62%, 50% 100%, 30% 62%, 15% 78%, 0 62%);
  animation: sway 3.2s ease-in-out infinite; animation-delay: calc(var(--i) * -0.18s);
}
.picado span:nth-child(4n+1) { background: var(--rosa); }
.picado span:nth-child(4n+2) { background: var(--amarillo); }
.picado span:nth-child(4n+3) { background: var(--azul); }
.picado span:nth-child(4n+4) { background: var(--verde); }
@keyframes sway { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }

/* ---------- Header ---------- */
.top { max-width: 1140px; margin: 0 auto; padding: 16px 22px; display: flex; align-items: center; gap: 14px; }
.brand { display: flex; align-items: center; gap: 8px; margin-right: auto; text-decoration: none; color: inherit; }
.brand h1 { font-size: 2rem; color: var(--rosa); }
.brand small { color: var(--gris); font-weight: 700; }
.axo.mini { width: 74px; }
.lang { display: flex; background: var(--suave); border-radius: 999px; padding: 4px; }
.lang button { border: 0; background: none; padding: 6px 12px; border-radius: 999px; font-weight: 800; color: var(--gris); cursor: pointer; transition: .25s; }
.lang button.on { background: var(--azul); color: #fff; }

/* ---------- Buttons ---------- */
.btn {
  border: 0; border-radius: 999px; padding: 10px 20px; font-weight: 800; cursor: pointer; text-decoration: none;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  transition: transform .18s, box-shadow .18s, filter .18s;
}
.btn:hover { transform: translateY(-2px); }
.btn:active { transform: translateY(1px) scale(.98); }
.btn:disabled { opacity: .55; cursor: wait; transform: none; }
.btn.primary { background: var(--rosa); color: #fff; box-shadow: 0 6px 0 #a8005b; }
.btn.primary:hover { box-shadow: 0 8px 0 #a8005b; }
.btn.green { background: var(--verde); color: #fff; box-shadow: 0 5px 0 #007a51; }
.btn.ghost { background: #fff; color: var(--tinta); border: 2px solid var(--linea); }
.btn.big { font-size: 1.15rem; padding: 14px 28px; }
.btn.sm { padding: 7px 14px; font-size: .9rem; }
.btn.wide { width: 100%; margin-top: 12px; }

main { max-width: 1140px; margin: 0 auto; padding: 0 22px 60px; }

/* ---------- Hero ---------- */
.hero { display: grid; grid-template-columns: 1.1fr 1fr; gap: 30px; align-items: center; padding: 30px 0 10px; }
.kicker { display: inline-block; background: #fff4d1; color: #8a5a00; font-weight: 800; padding: 6px 12px; border-radius: 999px; font-size: .85rem; }
.hero h2 { font-size: clamp(2.4rem, 5vw, 3.8rem); margin: 14px 0; }
.hero h2 em { font-style: normal; background: linear-gradient(90deg, var(--rosa), var(--azul)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.hero p { font-size: 1.15rem; color: var(--gris); max-width: 520px; margin: 0 0 24px; }
.hero-art { position: relative; display: grid; place-items: center; min-height: 320px; }
.blob {
  position: absolute; width: 360px; height: 300px;
  background: radial-gradient(circle at 30% 30%, #ffe6f3, transparent 60%), radial-gradient(circle at 70% 70%, #e0f0ff, transparent 60%), radial-gradient(circle at 70% 20%, #fff2c6, transparent 55%);
  border-radius: 46% 54% 60% 40% / 50% 45% 55% 50%;
  animation: morph 9s ease-in-out infinite;
}
@keyframes morph {
  0%, 100% { border-radius: 46% 54% 60% 40% / 50% 45% 55% 50%; transform: rotate(0deg); }
  50% { border-radius: 60% 40% 42% 58% / 40% 60% 40% 60%; transform: rotate(8deg); }
}
.axo.hero { width: min(420px, 100%); position: relative; }
.hero.enter .hero-copy > * { animation: rise .7s both; }
.hero.enter .hero-copy > *:nth-child(2) { animation-delay: .08s; }
.hero.enter .hero-copy > *:nth-child(3) { animation-delay: .16s; }
.hero.enter .hero-copy > *:nth-child(4) { animation-delay: .24s; }
.hero.enter .hero-art { animation: pop .9s .2s both cubic-bezier(.2, 1.4, .4, 1); }
@keyframes rise { from { opacity: 0; transform: translateY(24px); } }
@keyframes pop { from { opacity: 0; transform: scale(.6) rotate(-6deg); } }

/* ---------- How it works ---------- */
.how { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 20px 0 30px; }
.step { border: 2px dashed var(--linea); border-radius: var(--radio); padding: 18px; animation: rise .6s both; animation-delay: calc(var(--d) * .1s); }
.step b { display: inline-grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; color: #fff; font-family: "Baloo 2"; }
.step:nth-child(1) b { background: var(--rosa); } .step:nth-child(2) b { background: var(--azul); } .step:nth-child(3) b { background: var(--verde); }
.step h4 { font-size: 1.3rem; margin: 8px 0 4px; }
.step p { margin: 0; color: var(--gris); }

/* ---------- Stats ---------- */
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 26px; }
.stat {
  border-radius: var(--radio); padding: 18px; color: #fff; position: relative; overflow: hidden;
  animation: rise .6s both; animation-delay: calc(var(--d) * .08s); transition: transform .2s;
}
.stat:hover { transform: translateY(-4px) rotate(-1deg); }
.stat::after { content: ""; position: absolute; right: -20px; bottom: -30px; width: 90px; height: 90px; border-radius: 50%; background: rgba(255, 255, 255, .18); }
.stat span { font-weight: 700; opacity: .9; }
.stat b { display: block; font-family: "Baloo 2"; font-size: 1.75rem; margin-top: 4px; }
.s0 { background: var(--azul); } .s1 { background: var(--verde); } .s2 { background: var(--rosa); } .s3 { background: var(--amarillo); color: var(--tinta); }

/* ---------- Cards ---------- */
.grid { display: grid; grid-template-columns: 340px 1fr; gap: 22px; align-items: start; }
.card { background: #fff; border: 2px solid var(--linea); border-radius: var(--radio); padding: 22px; box-shadow: 0 10px 30px rgba(36, 21, 47, .05); }
.card h3 { font-size: 1.5rem; }
form.card { position: sticky; top: 16px; scroll-margin-top: 20px; }
form label { display: block; font-weight: 800; margin-top: 14px; font-size: .95rem; }
form input {
  display: block; width: 100%; margin-top: 6px; padding: 11px 14px; border: 2px solid var(--linea); border-radius: 14px;
  background: var(--suave); transition: border-color .2s, box-shadow .2s;
}
form input:focus { outline: none; border-color: var(--azul); box-shadow: 0 0 0 4px #0066cc22; background: #fff; }
.toolbar { display: flex; gap: 10px; align-items: center; margin-bottom: 14px; flex-wrap: wrap; }
.toolbar h3 { margin-right: auto; }
.toggle { font-weight: 700; color: var(--gris); display: flex; gap: 6px; align-items: center; }

/* ---------- Invoice rows ---------- */
.inv {
  --c: var(--azul);
  border: 2px solid var(--linea); border-left: 6px solid var(--c); border-radius: 18px; padding: 14px 16px; margin-bottom: 12px;
  animation: slide .5s both; animation-delay: calc(var(--d) * .06s); transition: transform .2s, box-shadow .2s;
}
.inv:hover { transform: translateX(4px); box-shadow: 0 8px 24px rgba(36, 21, 47, .07); }
@keyframes slide { from { opacity: 0; transform: translateX(-18px); } }
.st-Pending { --c: var(--azul); } .st-Partial { --c: var(--amarillo); } .st-Paid { --c: var(--verde); }
.st-Overpaid { --c: var(--rosa); } .st-Cancelled { --c: #b8aec0; }
.inv-head { display: flex; justify-content: space-between; gap: 10px; }
.ref { font-family: "Baloo 2"; font-size: 1.25rem; }
.meta { color: var(--gris); font-size: .88rem; }
.amt { text-align: right; font-family: "Baloo 2"; font-size: 1.3rem; white-space: nowrap; }
.amt small { display: block; font-family: "Nunito"; font-size: .85rem; color: var(--gris); }
.badge { display: inline-block; background: var(--c); color: #fff; padding: 2px 10px; border-radius: 999px; font: 800 .75rem "Nunito"; vertical-align: middle; }
.st-Partial .badge { color: var(--tinta); }
.st-Paid .badge { animation: bounce 1.6s infinite; }
@keyframes bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
.bar { height: 10px; background: var(--linea); border-radius: 99px; overflow: hidden; margin: 12px 0; }
.bar i { display: block; height: 100%; width: var(--w); background: linear-gradient(90deg, var(--verde), var(--amarillo), var(--rosa)); background-size: 200% 100%; border-radius: 99px; animation: grow 1.1s cubic-bezier(.2, .8, .2, 1) both, shimmer 3s linear infinite; }
@keyframes grow { from { width: 0; } }
@keyframes shimmer { to { background-position: -200% 0; } }
.actions { display: flex; gap: 8px; flex-wrap: wrap; }
.actions a, .actions button {
  font-size: .84rem; padding: 6px 12px; border-radius: 999px; border: 2px solid var(--linea); background: #fff;
  color: var(--tinta); text-decoration: none; font-weight: 800; cursor: pointer; transition: .18s;
}
.actions a:hover, .actions button:hover { border-color: var(--c); color: var(--c); transform: translateY(-1px); }
.actions .wa:hover { border-color: #25d366; color: #128c4a; }
.skel { height: 96px; border-radius: 18px; margin-bottom: 12px; background: linear-gradient(90deg, var(--suave), #f1e9f6, var(--suave)); background-size: 200% 100%; animation: shimmer 1.2s linear infinite; }
.empty { text-align: center; color: var(--gris); padding: 24px 10px; }
.axo.small { width: 200px; }
.mono { font-family: ui-monospace, monospace; font-size: .78rem; word-break: break-all; background: var(--suave); padding: 8px 10px; border-radius: 10px; }

/* ---------- Pay page ---------- */
.pay { --c: var(--azul); max-width: 540px; margin: 30px auto; text-align: center; animation: pop .7s both cubic-bezier(.2, 1.4, .4, 1); }
.axo.pay { width: 260px; }
.pay h2 { font-size: 1.7rem; margin: 10px 0 0; }
.pay .total { font-family: "Baloo 2"; font-size: 3.2rem; color: var(--rosa); margin: 6px 0 14px; }
.pay dl { text-align: left; display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; margin: 0 0 8px; }
.pay dt { font-weight: 800; } .pay dd { margin: 0; }
.pay .done { font-weight: 800; color: var(--verde); font-size: 1.2rem; }

/* ---------- Toast & confetti ---------- */
#toast {
  position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 30px); opacity: 0; pointer-events: none; background: var(--tinta); color: #fff;
  padding: 12px 22px; border-radius: 16px; font-weight: 800; max-width: 90vw; z-index: 20; transition: transform .35s cubic-bezier(.2, 1.4, .4, 1), opacity .25s;
}
#toast.show { transform: translate(-50%, 0); opacity: 1; }
.confetti { position: fixed; inset: 0; pointer-events: none; z-index: 30; overflow: hidden; }
.confetti i { position: absolute; top: -12px; width: 10px; height: 14px; border-radius: 2px; animation: fall linear both; }
@keyframes fall { to { transform: translate(var(--x), 105vh) rotate(var(--r)); } }
footer { text-align: center; color: var(--gris); font-size: .85rem; padding: 26px; }

/* ---------- Ajolote animation ---------- */
.axo * { transform-box: fill-box; }
.axo-swim { animation: float 4s ease-in-out infinite; transform-origin: center; }
.axo-tail { transform-origin: 0% 50%; animation: tail 1.6s ease-in-out infinite; }
.axo-gills path { animation: gill 1.8s ease-in-out infinite; }
.gills-l path { transform-origin: 100% 100%; }
.gills-r path { transform-origin: 0% 100%; }
.axo-gills .g2 { animation-delay: -.3s; } .axo-gills .g3 { animation-delay: -.6s; }
.gills-r path { animation-name: gill-r; }
.axo-leg { transform-origin: 50% 0%; animation: paddle 1.4s ease-in-out infinite; }
.leg-b, .leg-c { animation-delay: -.7s; }
.axo-eyes .eye { transform-origin: center; animation: blink 5s infinite; }
.axo .pupil { transition: transform .12s; }
.axo-fin { transform-origin: 50% 100%; animation: fin 2.4s ease-in-out infinite; }
.axo-bubbles circle { animation: bubble 4s ease-in infinite; transform-origin: center; }
.axo-bubbles .b2 { animation-delay: 1.3s; } .axo-bubbles .b3 { animation-delay: 2.6s; }
.axo.mini .axo-bubbles { display: none; }
.axo.happy .axo-swim { animation: wiggle .6s ease-in-out infinite; }
.axo.happy .axo-tail { animation-duration: .5s; }
.axo.happy .axo-gills path { animation-duration: .6s; }
.axo:hover .axo-swim { animation: wiggle .6s ease-in-out infinite; }
@keyframes float { 0%, 100% { transform: translateY(0) rotate(-1deg); } 50% { transform: translateY(-10px) rotate(1.5deg); } }
@keyframes tail { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(14deg); } }
@keyframes gill { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-10deg); } }
@keyframes gill-r { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(10deg); } }
@keyframes paddle { 0%, 100% { transform: rotate(-14deg); } 50% { transform: rotate(16deg); } }
@keyframes blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
@keyframes fin { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(.85); } }
@keyframes bubble { 0% { transform: translateY(0) scale(.6); opacity: 0; } 20% { opacity: .8; } 100% { transform: translateY(-170px) scale(1.2); opacity: 0; } }
@keyframes wiggle { 0%, 100% { transform: rotate(-4deg) translateY(-4px); } 50% { transform: rotate(4deg) translateY(2px); } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
@media (max-width: 860px) {
  .hero, .grid, .how { grid-template-columns: 1fr; }
  .stats { grid-template-columns: repeat(2, 1fr); }
  .hero-art { min-height: 240px; }
  form.card { position: static; }
  .top { flex-wrap: wrap; }
}
CONCILIA_EOF
cat > web/src/axolotl.ts <<'CONCILIA_EOF'
// Ajolote: full-body, animated with CSS (see .axo rules in style.css).
// mood "happy" makes it wiggle faster; used after a payment.

export type Mood = "idle" | "happy";

export function axolotl(className = "", mood: Mood = "idle"): string {
  return `
<svg class="axo ${mood} ${className}" viewBox="0 0 340 220" role="img" aria-label="Ajolote">
  <g class="axo-swim">
    <g class="axo-tail">
      <path d="M248 120 C 280 100, 300 96, 332 108 C 310 120, 300 140, 252 140 Z" fill="#ffb3d9"/>
      <path d="M250 126 C 280 114, 300 112, 322 112" stroke="#ff8cc6" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
    <g class="axo-leg leg-a"><path d="M150 140 q-6 22 -18 30 q10 4 22 -2 q4 -14 6 -26z" fill="#ff9ccf"/></g>
    <g class="axo-leg leg-b"><path d="M228 140 q-4 22 -16 30 q10 4 22 -2 q4 -14 4 -26z" fill="#ff9ccf"/></g>
    <path class="axo-fin" d="M150 76 C 180 58, 230 60, 262 104 C 230 82, 190 78, 150 86 Z" fill="#ffc2e2"/>
    <ellipse cx="196" cy="118" rx="74" ry="36" fill="#ff9ccf"/>
    <ellipse cx="196" cy="134" rx="56" ry="15" fill="#ffd1e8"/>
    <g fill="#ff7ab8" opacity=".55">
      <circle cx="176" cy="100" r="4"/><circle cx="204" cy="94" r="3"/><circle cx="226" cy="106" r="4"/><circle cx="190" cy="112" r="2.5"/>
    </g>
    <g class="axo-leg leg-c"><path d="M168 146 q-2 22 -14 32 q10 3 20 -4 q2 -14 2 -26z" fill="#ffb3d9"/></g>
    <g class="axo-leg leg-d"><path d="M244 142 q0 20 -10 30 q10 3 18 -4 q0 -14 -2 -24z" fill="#ffb3d9"/></g>

    <g class="axo-gills gills-l" fill="#e4007c">
      <path class="g1" d="M62 70 C 40 50, 26 30, 30 14 C 46 26, 60 44, 74 62 Z"/>
      <path class="g2" d="M52 96 C 26 92, 8 78, 4 62 C 22 66, 42 78, 58 88 Z"/>
      <path class="g3" d="M56 122 C 32 132, 12 130, 2 118 C 20 112, 40 112, 60 114 Z"/>
    </g>
    <g class="axo-gills gills-r" fill="#e4007c">
      <path class="g1" d="M138 70 C 160 50, 174 30, 170 14 C 154 26, 140 44, 126 62 Z"/>
      <path class="g2" d="M148 96 C 174 92, 192 78, 196 62 C 178 66, 158 78, 142 88 Z"/>
      <path class="g3" d="M144 122 C 168 132, 188 130, 198 118 C 180 112, 160 112, 140 114 Z"/>
    </g>
    <ellipse cx="100" cy="100" rx="56" ry="50" fill="#ff9ccf"/>
    <ellipse cx="100" cy="122" rx="36" ry="18" fill="#ffd1e8"/>
    <g class="axo-eyes">
      <g class="eye"><circle cx="76" cy="92" r="10" fill="#2b1838"/><circle class="pupil" cx="79" cy="88" r="3.5" fill="#fff"/></g>
      <g class="eye"><circle cx="124" cy="92" r="10" fill="#2b1838"/><circle class="pupil" cx="127" cy="88" r="3.5" fill="#fff"/></g>
    </g>
    <circle cx="62" cy="112" r="8" fill="#ff6fb5" opacity=".55"/><circle cx="138" cy="112" r="8" fill="#ff6fb5" opacity=".55"/>
    <path class="axo-mouth" d="M86 118 q14 12 28 0" stroke="#2b1838" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  </g>
  <g class="axo-bubbles" fill="none" stroke="#0066cc" stroke-width="2.5" opacity=".7">
    <circle class="b1" cx="40" cy="190" r="6"/><circle class="b2" cx="300" cy="200" r="4"/><circle class="b3" cx="200" cy="205" r="5"/>
  </g>
</svg>`;
}

// Pupils follow the cursor a little. Call once after the page renders.
export function followCursor(): void {
  window.addEventListener("pointermove", (e) => {
    document.querySelectorAll<SVGCircleElement>(".axo .pupil").forEach((p) => {
      const svg = p.ownerSVGElement;
      if (!svg) return;
      const r = svg.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width * 0.3)) / 400));
      const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.42)) / 400));
      p.style.transform = `translate(${dx * 4}px, ${dy * 4}px)`;
    });
  });
}
CONCILIA_EOF
cat > web/src/i18n.ts <<'CONCILIA_EOF'
export type Lang = "en" | "es";

const en = {
  tagline: "Invoices that reconcile themselves",
  connect: "Connect wallet",
  heroKicker: "Built on Stellar Protocol 30",
  heroTitle: "Get paid.<br><em>Stop reconciling.</em>",
  heroText:
    "Every invoice gets its own deposit address on a single Stellar contract. When a payment lands, Concilia knows exactly which invoice it belongs to.",
  heroCta: "Create an invoice",
  stTotal: "Billed",
  stPaid: "Collected",
  stDue: "Outstanding",
  stCount: "Invoices",
  newInvoice: "New invoice",
  reference: "Reference",
  amount: "Amount",
  due: "Due date (optional)",
  create: "Create invoice",
  invoices: "Invoices",
  onlyMine: "Only mine",
  exportBtn: "Export to Excel",
  refresh: "Refresh",
  empty: "No invoices yet. Create the first one!",
  paid: "paid",
  created: "Created",
  dueOn: "Due",
  copyLink: "Copy pay link",
  whatsapp: "WhatsApp",
  copyAddr: "Copy deposit address",
  cancel: "Cancel",
  open: "Open",
  Pending: "Pending",
  Partial: "Partial",
  Paid: "Paid",
  Overpaid: "Overpaid",
  Cancelled: "Cancelled",
  needWallet: "Connect your Freighter wallet first.",
  noFreighter: "Install the Freighter wallet extension and set it to Testnet.",
  sending: "Confirm in Freighter…",
  createdOk: "Invoice created on Stellar ✨",
  paidOk: "Payment confirmed 🎉",
  cancelledOk: "Invoice cancelled",
  badAmount: "Check the amount",
  copied: "Copied!",
  fund: "Get test XLM",
  funded: "Test XLM added to your wallet",
  payTitle: "Invoice",
  payTo: "Pay to",
  balance: "Balance due",
  payNow: "Pay now",
  payOther: "Or send from any Stellar wallet to this invoice's own address:",
  payDone: "This invoice is settled. Thank you!",
  back: "← Dashboard",
  notFound: "Invoice not found.",
  waMsg: "Hi! Here is your invoice {ref} for {amt}. Pay it here:",
  how1t: "Create",
  how1: "Issue an invoice in seconds. It gets its own W… address.",
  how2t: "Share",
  how2: "Send the pay link by WhatsApp. Your client pays from any wallet.",
  how3t: "Done",
  how3: "Payment is matched to the invoice automatically. Export for your accountant.",
  footer: "Stellar Protocol 30 · muxed contract addresses (CAP-84) · Testnet",
  csvHead: ["Invoice", "Reference", "Merchant", "Amount", "Paid", "Balance", "Status", "Created", "Due", "Deposit address"],
};

const es: typeof en = {
  tagline: "Facturas que se concilian solas",
  connect: "Conectar wallet",
  heroKicker: "Hecho sobre Stellar Protocol 30",
  heroTitle: "Cobra.<br><em>Deja de conciliar.</em>",
  heroText:
    "Cada factura tiene su propia dirección de depósito dentro de un solo contrato en Stellar. Cuando llega un pago, Concilia sabe exactamente de qué factura es.",
  heroCta: "Crear una factura",
  stTotal: "Facturado",
  stPaid: "Cobrado",
  stDue: "Por cobrar",
  stCount: "Facturas",
  newInvoice: "Nueva factura",
  reference: "Referencia",
  amount: "Monto",
  due: "Fecha límite (opcional)",
  create: "Crear factura",
  invoices: "Facturas",
  onlyMine: "Solo las mías",
  exportBtn: "Exportar a Excel",
  refresh: "Actualizar",
  empty: "Todavía no hay facturas. ¡Crea la primera!",
  paid: "pagado",
  created: "Creada",
  dueOn: "Vence",
  copyLink: "Copiar link de pago",
  whatsapp: "WhatsApp",
  copyAddr: "Copiar dirección de depósito",
  cancel: "Cancelar",
  open: "Abrir",
  Pending: "Pendiente",
  Partial: "Parcial",
  Paid: "Pagada",
  Overpaid: "Sobrepago",
  Cancelled: "Cancelada",
  needWallet: "Primero conecta tu wallet Freighter.",
  noFreighter: "Instala la extensión Freighter y ponla en Testnet.",
  sending: "Confirma en Freighter…",
  createdOk: "Factura creada en Stellar ✨",
  paidOk: "Pago confirmado 🎉",
  cancelledOk: "Factura cancelada",
  badAmount: "Revisa el monto",
  copied: "¡Copiado!",
  fund: "Obtener XLM de prueba",
  funded: "Se agregaron XLM de prueba a tu wallet",
  payTitle: "Factura",
  payTo: "Pagar a",
  balance: "Saldo pendiente",
  payNow: "Pagar ahora",
  payOther: "O envía desde cualquier wallet de Stellar a la dirección propia de esta factura:",
  payDone: "Esta factura ya está liquidada. ¡Gracias!",
  back: "← Panel",
  notFound: "No se encontró la factura.",
  waMsg: "¡Hola! Te comparto tu factura {ref} por {amt}. Págala aquí:",
  how1t: "Crea",
  how1: "Emite una factura en segundos. Recibe su propia dirección W….",
  how2t: "Comparte",
  how2: "Manda el link de pago por WhatsApp. Tu cliente paga desde cualquier wallet.",
  how3t: "Listo",
  how3: "El pago se liga a la factura solito. Exporta para tu contador.",
  footer: "Stellar Protocol 30 · direcciones muxed de contrato (CAP-84) · Testnet",
  csvHead: ["Factura", "Referencia", "Comercio", "Monto", "Pagado", "Saldo", "Estado", "Creada", "Vence", "Dirección de depósito"],
};

const dict = { en, es };
type Key = Exclude<keyof typeof en, "csvHead">;

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem("concilia-lang");
    if (saved === "en" || saved === "es") return saved;
  } catch {
    /* storage can be unavailable */
  }
  return navigator.language.startsWith("es") ? "es" : "en";
}

export let lang: Lang = initialLang();

export function setLang(l: Lang): void {
  lang = l;
  document.documentElement.lang = l;
  try {
    localStorage.setItem("concilia-lang", l);
  } catch {
    /* ignore */
  }
}

export const t = (k: Key | string): string => (dict[lang] as Record<string, unknown>)[k] as string ?? k;
export const csvHead = (): string[] => dict[lang].csvHead;
export const locale = (): string => (lang === "es" ? "es-MX" : "en-US");
CONCILIA_EOF
cat > web/src/stellar.ts <<'CONCILIA_EOF'
import { contract, Networks, StrKey } from "@stellar/stellar-sdk";
import * as freighter from "@stellar/freighter-api";

export const CONTRACT_ID = "CBBBO7ZZJ63EZ6D4SYFKVYAWNJOHSAUTYGWSCNCKIF3LB5L4X4T7E62I";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK = Networks.TESTNET;
export const UNIT = "XLM";
export const DECIMALS = 7n;
export const EXPLORER = `https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`;

export type Status = "Pending" | "Partial" | "Paid" | "Overpaid" | "Cancelled";

export interface Invoice {
  id: bigint;
  merchant: string;
  amount: bigint;
  paid: bigint;
  reference: string;
  due_date: bigint;
  created_at: bigint;
  status: Status;
}

// ---------- Wallet (Freighter) ----------
export let wallet: string | null = null;

export async function hasFreighter(): Promise<boolean> {
  try {
    return (await freighter.isConnected()).isConnected;
  } catch {
    return false;
  }
}

export async function connectWallet(): Promise<string | null> {
  if (!(await hasFreighter())) return null;
  const res = await freighter.requestAccess();
  if (res.error) throw new Error(String(res.error.message ?? res.error));
  wallet = res.address;
  return wallet;
}

export async function restoreWallet(): Promise<string | null> {
  try {
    if ((await hasFreighter()) && (await freighter.isAllowed()).isAllowed) {
      const r = await freighter.getAddress();
      if (r.address) wallet = r.address;
    }
  } catch {
    /* not connected yet */
  }
  return wallet;
}

async function signTransaction(xdr: string, opts?: { address?: string }) {
  const r = await freighter.signTransaction(xdr, {
    networkPassphrase: NETWORK,
    address: opts?.address ?? wallet ?? undefined,
  });
  if (r.error) throw new Error(String(r.error.message ?? r.error));
  return { signedTxXdr: r.signedTxXdr, signerAddress: r.signerAddress };
}

// ---------- Contract ----------
// The client reads the contract's interface from the chain, so methods are dynamic.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DynClient = any;
const base = { contractId: CONTRACT_ID, networkPassphrase: NETWORK, rpcUrl: RPC_URL };
let reader: Promise<DynClient> | null = null;

const readClient = (): Promise<DynClient> => (reader ??= contract.Client.from(base));
const writeClient = (): Promise<DynClient> => {
  if (!wallet) throw new Error("no wallet");
  return contract.Client.from({ ...base, publicKey: wallet, signTransaction });
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const unwrap = (r: any) => (r && typeof r.unwrap === "function" ? r.unwrap() : r);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const statusOf = (s: any): Status => (typeof s === "string" ? s : s?.tag ?? "Pending") as Status;

export async function getInvoice(id: bigint | number): Promise<Invoice> {
  const c = await readClient();
  const v = unwrap((await c.get_invoice({ invoice_id: BigInt(id) })).result);
  return {
    id: BigInt(v.id),
    merchant: String(v.merchant),
    amount: BigInt(v.amount),
    paid: BigInt(v.paid),
    reference: String(v.reference),
    due_date: BigInt(v.due_date),
    created_at: BigInt(v.created_at),
    status: statusOf(v.status),
  };
}

export async function listInvoices(max = 60): Promise<Invoice[]> {
  const c = await readClient();
  const count = Number((await c.invoice_count()).result);
  const ids: number[] = [];
  for (let i = count; i >= 1 && ids.length < max; i--) ids.push(i);
  const out: Invoice[] = [];
  for (let i = 0; i < ids.length; i += 6) {
    out.push(...(await Promise.all(ids.slice(i, i + 6).map(getInvoice))));
  }
  return out;
}

async function send(method: string, args: Record<string, unknown>): Promise<unknown> {
  const c = await writeClient();
  const tx = await c[method](args);
  const res = await tx.signAndSend();
  return unwrap(res.result);
}

export const createInvoice = (amount: bigint, reference: string, dueDate: bigint) =>
  send("create_invoice", { merchant: wallet, amount, reference, due_date: dueDate });
export const payInvoice = (id: bigint, amount: bigint) =>
  send("pay", { payer: wallet, invoice_id: id, amount });
export const cancelInvoice = (id: bigint) => send("cancel", { invoice_id: id });

export async function fundWithFriendbot(): Promise<void> {
  await fetch(`https://friendbot.stellar.org/?addr=${wallet}`);
}

// The invoice's own deposit address: contract id + invoice id as mux id (CAP-84).
export function depositAddress(id: bigint | number): string {
  const raw = StrKey.decodeContract(CONTRACT_ID);
  const data = new Uint8Array(40);
  data.set(raw, 0);
  new DataView(data.buffer).setBigUint64(32, BigInt(id));
  return StrKey.encodeMuxedContract(data as unknown as Parameters<typeof StrKey.encodeMuxedContract>[0]);
}

// ---------- Amounts ----------
export function toUnits(str: string): bigint {
  const [w = "0", f = ""] = str.trim().replace(",", ".").split(".");
  if (!/^\d*$/.test(w) || !/^\d*$/.test(f)) throw new Error("bad amount");
  const d = Number(DECIMALS);
  return BigInt(w || "0") * 10n ** DECIMALS + BigInt((f + "0".repeat(d)).slice(0, d));
}
CONCILIA_EOF
cat > web/src/main.ts <<'CONCILIA_EOF'
import "./style.css";
import { axolotl, followCursor } from "./axolotl";
import { csvHead, lang, locale, setLang, t, type Lang } from "./i18n";
import {
  cancelInvoice, connectWallet, createInvoice, DECIMALS, depositAddress, EXPLORER, fundWithFriendbot,
  getInvoice, hasFreighter, type Invoice, listInvoices, payInvoice, restoreWallet, toUnits, UNIT, wallet,
} from "./stellar";

// ---------- Helpers ----------
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s);
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const short = (a: string) => (a ? `${a.slice(0, 5)}…${a.slice(-4)}` : "");
const unitsToNumber = (v: bigint) => Number(v) / 10 ** Number(DECIMALS);

function fmt(v: bigint): string {
  return unitsToNumber(v).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 7 }) + " " + UNIT;
}
function fmtDate(secs: bigint): string {
  return Number(secs)
    ? new Date(Number(secs) * 1000).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" })
    : "—";
}
const payLink = (id: bigint) => `${location.origin}${location.pathname}?pay=${id}`;
const balanceOf = (i: Invoice) => (i.amount > i.paid ? i.amount - i.paid : 0n);

let toastTimer = 0;
function toast(msg: string, ms = 3200): void {
  const el = $("#toast")!;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), ms);
}
async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(t("copied"));
  } catch {
    prompt("", text);
  }
}

// Confetti in the four colors.
function confetti(): void {
  const colors = ["#e4007c", "#ffc72c", "#0066cc", "#00a76f"];
  const box = document.createElement("div");
  box.className = "confetti";
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("i");
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % 4];
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    p.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
    p.style.setProperty("--x", `${(Math.random() - 0.5) * 200}px`);
    p.style.setProperty("--r", `${Math.random() * 720}deg`);
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3500);
}

// Numbers that count up.
function countUp(el: HTMLElement, to: number, isMoney: boolean): void {
  const from = Number(el.dataset.v ?? 0);
  el.dataset.v = String(to);
  const start = performance.now(), dur = 900;
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
    const v = from + (to - from) * e;
    el.textContent = isMoney
      ? v.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + UNIT
      : String(Math.round(v));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- Shell ----------
const picado = Array.from({ length: 24 }, (_, i) => `<span style="--i:${i}"></span>`).join("");
document.querySelector<HTMLDivElement>("#root")!.innerHTML = `
  <div class="picado">${picado}</div>
  <header class="top">
    <a class="brand" href="./">${axolotl("mini")}<div><h1>Concilia</h1><small id="tagline"></small></div></a>
    <div class="lang"><button data-lang="en">EN</button><button data-lang="es">ES</button></div>
    <button id="connect" class="btn primary"></button>
  </header>
  <main id="app"></main>
  <footer><span id="foot"></span> · <a href="${EXPLORER}" target="_blank" rel="noopener">Stellar Expert ↗</a></footer>
  <div id="toast"></div>`;

function paintShell(): void {
  $("#tagline")!.textContent = t("tagline");
  $("#foot")!.textContent = t("footer");
  document.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
  const c = $("#connect")!;
  c.textContent = wallet ? `✓ ${short(wallet)}` : t("connect");
  c.className = `btn ${wallet ? "green" : "primary"}`;
}
document.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((b) => {
  b.onclick = () => {
    setLang(b.dataset.lang as Lang);
    paintShell();
    render();
  };
});

async function connect(): Promise<boolean> {
  if (!(await hasFreighter())) {
    toast(t("noFreighter"), 5000);
    return false;
  }
  try {
    await connectWallet();
    paintShell();
    render();
    return true;
  } catch (e) {
    toast(`❌ ${(e as Error).message}`);
    return false;
  }
}
$("#connect")!.onclick = () => void connect();

async function run(task: () => Promise<unknown>, okMsg: string, btn?: HTMLButtonElement): Promise<boolean> {
  if (!wallet && !(await connect())) return false;
  if (btn) btn.disabled = true;
  try {
    toast(t("sending"), 60000);
    await task();
    toast(okMsg);
    return true;
  } catch (e) {
    console.error(e);
    toast(`❌ ${(e as Error).message ?? e}`, 6000);
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------- Dashboard ----------
let invoices: Invoice[] | null = null;
let loadErr: string | null = null;
let onlyMine = true;
let firstPaint = true;
const payId = new URLSearchParams(location.search).get("pay");

async function load(): Promise<void> {
  loadErr = null;
  render();
  try {
    invoices = await listInvoices();
  } catch (e) {
    console.error(e);
    loadErr = (e as Error).message;
  }
  render();
}

function render(): void {
  if (payId) return renderPay();
  const app = $("#app")!;
  const list = (invoices ?? []).filter((i) => !onlyMine || !wallet || i.merchant === wallet);
  const live = list.filter((i) => i.status !== "Cancelled");
  const sum = (f: (i: Invoice) => bigint) => live.reduce((a, i) => a + f(i), 0n);
  const totals = [sum((i) => i.amount), sum((i) => i.paid), sum(balanceOf)];

  app.innerHTML = `
    <section class="hero ${firstPaint ? "enter" : ""}">
      <div class="hero-copy">
        <span class="kicker">${t("heroKicker")}</span>
        <h2>${t("heroTitle")}</h2>
        <p>${t("heroText")}</p>
        <a class="btn primary big" href="#new">${t("heroCta")} →</a>
      </div>
      <div class="hero-art">
        <div class="blob"></div>
        ${axolotl("hero")}
      </div>
    </section>

    <section class="how">
      ${[1, 2, 3].map((n) => `<div class="step" style="--d:${n}"><b>${n}</b><h4>${t(`how${n}t`)}</h4><p>${t(`how${n}`)}</p></div>`).join("")}
    </section>

    <section class="stats">
      ${["stTotal", "stPaid", "stDue", "stCount"].map((k, n) => `<div class="stat s${n}" style="--d:${n}"><span>${t(k)}</span><b data-stat="${n}">—</b></div>`).join("")}
    </section>

    <section class="grid">
      <form class="card" id="new">
        <h3>${t("newInvoice")}</h3>
        <label>${t("reference")}<input name="ref" required maxlength="40" placeholder="F-2026-001" /></label>
        <label>${t("amount")} (${UNIT})<input name="amt" required inputmode="decimal" placeholder="250.00" /></label>
        <label>${t("due")}<input name="due" type="date" /></label>
        <button class="btn primary wide" type="submit">${t("create")}</button>
        ${wallet ? `<button class="btn ghost wide" type="button" id="fund">${t("fund")}</button>` : ""}
      </form>

      <div class="card">
        <div class="toolbar">
          <h3>${t("invoices")}</h3>
          ${wallet ? `<label class="toggle"><input type="checkbox" id="mine" ${onlyMine ? "checked" : ""}/> ${t("onlyMine")}</label>` : ""}
          <button class="btn ghost sm" id="refresh" title="${t("refresh")}">↻</button>
          <button class="btn green sm" id="export" ${list.length ? "" : "disabled"}>${t("exportBtn")}</button>
        </div>
        <div class="list">
          ${invoices === null && !loadErr ? `<div class="skel"></div><div class="skel"></div><div class="skel"></div>` : ""}
          ${loadErr ? `<p class="empty">⚠️ ${esc(loadErr)}</p>` : ""}
          ${invoices && !list.length ? `<div class="empty">${axolotl("small")}<p>${t("empty")}</p></div>` : ""}
          ${list.map((i, n) => invoiceCard(i, n)).join("")}
        </div>
      </div>
    </section>`;
  firstPaint = false;

  const isMoney = [true, true, true, false];
  [...totals.map(unitsToNumber), list.length].forEach((v, n) => {
    const el = app.querySelector<HTMLElement>(`[data-stat="${n}"]`)!;
    el.dataset.v = String(lastStats[n] ?? 0);
    countUp(el, v, isMoney[n]);
    lastStats[n] = v;
  });

  $<HTMLFormElement>("#new")!.onsubmit = onCreate;
  $("#refresh")!.onclick = () => void load();
  $("#export")!.onclick = () => exportCsv(list);
  const mine = $<HTMLInputElement>("#mine");
  if (mine) mine.onchange = () => { onlyMine = mine.checked; render(); };
  const fund = $<HTMLButtonElement>("#fund");
  if (fund) fund.onclick = async () => { await fundWithFriendbot(); toast(t("funded")); };
  app.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) => {
    b.onclick = () => void onAction(b, b.dataset.act!, BigInt(b.dataset.id!));
  });
}
const lastStats: number[] = [];

function invoiceCard(i: Invoice, n: number): string {
  const pct = i.amount ? Number((i.paid * 100n) / i.amount) : 0;
  const mine = wallet && i.merchant === wallet;
  const msg = t("waMsg").replace("{ref}", i.reference).replace("{amt}", fmt(i.amount));
  const wa = `https://wa.me/?text=${encodeURIComponent(`${msg} ${payLink(i.id)}`)}`;
  return `
    <article class="inv st-${i.status}" style="--d:${Math.min(n, 8)}">
      <div class="inv-head">
        <div>
          <div class="ref">#${i.id} · ${esc(i.reference)} <span class="badge">${t(i.status)}</span></div>
          <div class="meta">${t("created")} ${fmtDate(i.created_at)} · ${t("dueOn")} ${fmtDate(i.due_date)} · ${short(i.merchant)}</div>
        </div>
        <div class="amt">${fmt(i.amount)}<small>${fmt(i.paid)} ${t("paid")}</small></div>
      </div>
      <div class="bar"><i style="--w:${Math.min(pct, 100)}%"></i></div>
      <div class="actions">
        <a href="?pay=${i.id}" target="_blank">${t("open")} ↗</a>
        <button data-act="link" data-id="${i.id}">${t("copyLink")}</button>
        <a class="wa" href="${wa}" target="_blank" rel="noopener">${t("whatsapp")}</a>
        <button data-act="addr" data-id="${i.id}">${t("copyAddr")}</button>
        ${mine && i.status === "Pending" ? `<button data-act="cancel" data-id="${i.id}">${t("cancel")}</button>` : ""}
      </div>
    </article>`;
}

async function onCreate(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const f = new FormData(form);
  let amount: bigint;
  try {
    amount = toUnits(String(f.get("amt")));
    if (amount <= 0n) throw new Error();
  } catch {
    toast(`❌ ${t("badAmount")}`);
    return;
  }
  const dueStr = String(f.get("due") ?? "");
  const due = dueStr ? BigInt(Math.floor(new Date(`${dueStr}T23:59:59`).getTime() / 1000)) : 0n;
  const ok = await run(
    () => createInvoice(amount, String(f.get("ref")).trim(), due),
    t("createdOk"),
    form.querySelector<HTMLButtonElement>("button[type=submit]")!,
  );
  if (ok) {
    confetti();
    await load();
  }
}

async function onAction(btn: HTMLButtonElement, act: string, id: bigint): Promise<void> {
  if (act === "link") return copy(payLink(id));
  if (act === "addr") return copy(depositAddress(id));
  if (act === "cancel" && (await run(() => cancelInvoice(id), t("cancelledOk"), btn))) await load();
}

function exportCsv(list: Invoice[]): void {
  const n = (v: bigint) => unitsToNumber(v).toFixed(Number(DECIMALS));
  const rows: (string | bigint)[][] = [
    csvHead(),
    ...list.map((i) => [
      i.id, i.reference, i.merchant, n(i.amount), n(i.paid), n(balanceOf(i)),
      t(i.status), fmtDate(i.created_at), fmtDate(i.due_date), depositAddress(i.id),
    ]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = `concilia-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

// ---------- Pay page ----------
let payInv: Invoice | null = null;
let payErr: string | null = null;

async function loadPay(): Promise<void> {
  try {
    payInv = await getInvoice(BigInt(payId!));
  } catch (e) {
    console.error(e);
    payErr = t("notFound");
  }
  render();
}

function renderPay(): void {
  const app = $("#app")!;
  if (!payInv) {
    app.innerHTML = `<div class="card pay">${axolotl("pay")}<p>${payErr ?? "…"}</p><a href="./">${t("back")}</a></div>`;
    return;
  }
  const i = payInv;
  const left = balanceOf(i);
  const open = i.status === "Pending" || i.status === "Partial";
  app.innerHTML = `
    <div class="card pay st-${i.status}">
      ${axolotl("pay", open ? "idle" : "happy")}
      <span class="badge">${t(i.status)}</span>
      <h2>${t("payTitle")} #${i.id} · ${esc(i.reference)}</h2>
      <div class="total">${fmt(open ? left : i.amount)}</div>
      <dl>
        <dt>${t("payTo")}</dt><dd class="mono">${i.merchant}</dd>
        <dt>${t("amount")}</dt><dd>${fmt(i.amount)}</dd>
        <dt>${t("balance")}</dt><dd>${fmt(left)}</dd>
        <dt>${t("dueOn")}</dt><dd>${fmtDate(i.due_date)}</dd>
      </dl>
      ${open ? `
        <button class="btn primary big wide" id="payBtn">${t("payNow")}</button>
        <p class="meta">${t("payOther")}</p>
        <div class="mono">${depositAddress(i.id)}</div>
        <button class="btn ghost sm" id="copyW">${t("copyAddr")}</button>`
      : `<p class="done">${t("payDone")}</p>`}
      <p><a href="./">${t("back")}</a></p>
    </div>`;
  const payBtn = $<HTMLButtonElement>("#payBtn");
  if (payBtn) payBtn.onclick = async () => {
    if (await run(() => payInvoice(i.id, left), t("paidOk"), payBtn)) {
      confetti();
      await loadPay();
    }
  };
  const copyW = $("#copyW");
  if (copyW) copyW.onclick = () => void copy(depositAddress(i.id));
}

// ---------- Start ----------
setLang(lang);
paintShell();
followCursor();
void restoreWallet().then(() => { paintShell(); render(); });
void (payId ? loadPay() : load());
CONCILIA_EOF
printf "node_modules\ndist\n" > web/.gitignore
cd web && npm install && echo "" && echo "✅ Listo. Ahora corre: cd web && npm run dev"