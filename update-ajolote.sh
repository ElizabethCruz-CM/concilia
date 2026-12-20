#!/bin/bash
# Concilia: interactive ajolote (turns on hover, peeks at fields, stands facing you on the left field).
set -e
cd "$(dirname "$0")/web"
[ -f src/main.ts ] || { echo "Primero corre: bash setup-web.sh"; exit 1; }

cat > src/axolotl.ts <<'CONCILIA_EOF'
// Ajolote pixel-art: an original 40x24 sprite with two swim frames.
// Each letter is a color; "." is empty.

const COLORS: Record<string, string> = {
  P: "#ff9ccf", L: "#ffd6ea", S: "#f77fbd", T: "#ffb3d9", G: "#e4007c",
  Y: "#ffc72c", K: "#24152f", W: "#ffffff", C: "#ff5fa8", M: "#24152f", O: "#7a1048",
};

const FRAMES: string[][] = [
  [
    ".....................OYO...OGYO.........",
    "......................OYO.OGGGO.........",
    "......................OGO..OGO..........",
    ".....................OGGGOOGGGO.........",
    "......................OGGGOOGOO.........",
    "................O..O...OGOOOGOPOOOO.....",
    "...............OYOOGO...OGPPGPPPPPPO....",
    "................OYGGGO..OGPPPPPPPPPPO...",
    ".................OOGGGOOPPPPPPPPPPPPPO..",
    "...........OO..OOOOOGOGGPPPPPPPPKWKPPPO.",
    ".........OOTTOOPPPPPPPPPPPPPPPPPKKKPPPO.",
    ".......OOTTTPPPPPSPPPPPPPPPPPPPPKKKPPPO.",
    "..OOOOOTTTTPPPSPPPPPPPPPPPPPPPPPKKKPPPPO",
    ".OTTTTTTTTPPPPPPPPPPPSPPPPPPPLLLLPPPPPO.",
    ".OTTTTTTTTPPPPPPPPPPPPPPPPPLLLLLLLLCCPO.",
    "..OTTTTTTTPPSPPPLLLLLLPPPPLLLLLLLMLLMPO.",
    "...OTTTTTTPPLLLLLLLLLLLLPPLLLLLLLLMMPO..",
    "....OOOOOOOLLLLLLLLLLLLLLPPLLLLLLLLPO...",
    "...........OLLLLLLLLLLLLLLPPPLLLLPPO....",
    "............OOOPSSLLLLPOOOSSOOPOOOO.....",
    "...............OSSOOOOO..OSSO.O.........",
    "...............OSSO......OSSO...........",
    "................OSSO....OSSO............",
    ".................OO......OO.............",
  ],
  [
    ".....................O.......OYO........",
    "....................OYOO.....OYO........",
    "....................OYGGO...OGGGO.......",
    ".....................OGGGO.OGGGO........",
    ".................OO.OGOGOGO.OGO.........",
    "................OYYOGOGGGOOOGOPOOOO.....",
    ".................OGGOGOGGGPPGPPPPPPO....",
    ".................OGGGGGOOGPPPPPPPPPPO...",
    "..................OGOGGOPPPPPPPPPPPPPO..",
    "...........OO..OOOOOGOGGPPPPPPPPKWKPPPO.",
    "....OOOOOOOTTOOPPPPPPPPPPPPPPPPPKKKPPPO.",
    "...OTTTTTTTTPPPPPSPPPPPPPPPPPPPPKKKPPPO.",
    "..OTTTTTTTTPPPSPPPPPPPPPPPPPPPPPKKKPPPPO",
    ".OTTTTTTTTPPPPPPPPPPPSPPPPPPPLLLLPPPPPO.",
    ".OTTTTTTTTPPPPPPPPPPPPPPPPPLLLLLLLLCCPO.",
    "..OOOOOTTTPPSPPPLLLLLLPPPPLLLLLLLMLLMPO.",
    ".......OOTPPLLLLLLLLLLLLPPLLLLLLLLMMPO..",
    ".........OOLLLLLLLLLLLLLLPPLLLLLLLLPO...",
    "...........OLLLLLLLLLLLLLLPPPLLLLPPO....",
    "............OOOPSSLLLLPOOOSSOOPOOOO.....",
    "...............OSSOOOOO..OSSO.O.........",
    "...............OSSO......OSSO...........",
    "..............OSSO........OSSO..........",
    "...............OO..........OO...........",
  ],
];
const W = 40;
const H = FRAMES[0].length;

// Standing, facing the viewer: full face and chest. Frame 2 waves.
const FRONT: string[][] = [
  [
    "..............................",
    "..O........................O..",
    ".OYOO.....OOOOOOOOOO.....OOYO.",
    "..OGGO..OOPPPPPPPPPPOO..OGGO..",
    "...OGO.OPPPPPPPPPPPPPPO.OGO...",
    "....OGOPPPPPPPPPPPPPPPPOGO....",
    ".OOO.OPPPPPPPPPPPPPPPPPPO.OOO.",
    "OYGGOPPPPPPPPPPPPPPPPPPPPOGGYO",
    ".OOGGPPPPPKWPPPPPPKWPPPPPGGOO.",
    "...OOPPPPPKKPPPPPPKKPPPPPOO...",
    "...OPPPPPPKKPPPPPPKKPPPPPPO...",
    "..OGGPPPPPPPPLLLLPPPPPPPPGGO..",
    ".OOGOPPCCPLLLLLLLLLLPCCPPOGOO.",
    "OYGOOPPPPLLLLMLLMLLLLPPPPOOGYO",
    ".OO..OPPPLLLLLMMLLLLLPPPO..OO.",
    "......OPPPLLLLLLLLLLPPPO......",
    ".......OPPPPPLLLLPPPPPO.......",
    "........OOPPPPPPPPPPOO........",
    "........OPPPPPPPPPPPPO........",
    ".......OOPPPLLLLLLPPPOO.......",
    "......OSSPPLLLLLLLLPPSSO.O....",
    ".....OSSPPPLLLLLLLLPPPSSOTO...",
    ".....OSSPPPLLLLLLLLPPPSSOTO...",
    "......OOPPPLLLLLLLLPPPOOTTO...",
    ".......OPPPLLLLLLLLPPPOTTO....",
    "........OPPLLLLLLLLPPOTTO.....",
    "........OPPPLLLLLLPPPTTO......",
    ".........OSPPPPPPPPSOTO.......",
    ".........OSSPPPPPPSSOO........",
    ".........OSSOOOOOOSSO.........",
    "..........OO......OO..........",
  ],
  [
    "..O........................O..",
    ".OYO......................OYO.",
    "..OGO.....OOOOOOOOOO.....OGO..",
    "...OGO..OOPPPPPPPPPPOO..OGO...",
    "...OGO.OPPPPPPPPPPPPPPO.OGO...",
    "....OGOPPPPPPPPPPPPPPPPOGO....",
    "...O.OPPPPPPPPPPPPPPPPPPO.O...",
    ".OOGOPPPPPPPPPPPPPPPPPPPPOGOO.",
    "OYGGGPPPPPKWPPPPPPKWPPPPPGGGYO",
    ".OOOOPPPPPKKPPPPPPKKPPPPPOOOO.",
    "...OPPPPPPKKPPPPPPKKPPPPPPO...",
    "..OGGPPPPPPPPLLLLPPPPPPPPGGO..",
    "..OGOPPCCPLLLLLLLLLLPCCPPOGO..",
    ".OOOOPPPPLLLLMLLMLLLLPPPPOOOO.",
    "OYGO.OPPPLLLLLMMLLLLLPPPO.OGYO",
    ".OO...OPPPLLLLLLLLLLPPPOO..OO.",
    ".......OPPPPPLLLLPPPPPOSSO....",
    "........OOPPPPPPPPPPOOOSSO....",
    "........OPPPPPPPPPPPPOSSO.....",
    ".......OOPPPLLLLLLPPPSSO......",
    "......OSSPPLLLLLLLLPPPO..O....",
    ".....OSSPPPLLLLLLLLPPPO.OTO...",
    ".....OSSPPPLLLLLLLLPPPO.OTO...",
    "......OOPPPLLLLLLLLPPPOOTTO...",
    ".......OPPPLLLLLLLLPPPOTTO....",
    "........OPPLLLLLLLLPPOTTO.....",
    "........OPPPLLLLLLPPPTTO......",
    ".........OSPPPPPPPPSOTO.......",
    ".........OSSPPPPPPSSOO........",
    ".........OSSOOOOOOSSO.........",
    "..........OO......OO..........",
  ],
];
const FW = FRONT[0][0].length;
const FH = FRONT[0].length;

// Merge horizontal runs of the same color into one rect.
function frameRects(frame: string[]): string {
  let out = "";
  frame.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (c !== ".") out += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${COLORS[c]}"/>`;
      x = end;
    }
  });
  return out;
}
const RECTS = FRAMES.map(frameRects);
const FRONT_RECTS = FRONT.map(frameRects);

export type Mood = "idle" | "happy";

// The mascot as an inline SVG. CSS swaps the two frames so it paddles.
export function axolotl(className = "", mood: Mood = "idle"): string {
  return `<svg class="axo ${mood} ${className}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="Ajolote">
    <g class="f0">${RECTS[0]}</g><g class="f1">${RECTS[1]}</g></svg>`;
}

// The mascot standing and facing you.
export function axolotlFront(className = ""): string {
  return `<svg class="axo front ${className}" viewBox="0 0 ${FW} ${FH}" shape-rendering="crispEdges" role="img" aria-label="Ajolote">
    <g class="f0">${FRONT_RECTS[0]}</g><g class="f1">${FRONT_RECTS[1]}</g></svg>`;
}

// The mascot swims across the whole screen on a wavy path, leaving bubbles.
let swimming = 0;
export function swimAcross(): void {
  if (swimming >= 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  swimming++;
  const toRight = Math.random() > 0.35;
  const wrap = document.createElement("div");
  wrap.className = "swimmer";
  wrap.innerHTML = axolotl("swim", "happy");
  document.body.appendChild(wrap);

  const vw = window.innerWidth, vh = window.innerHeight;
  const size = Math.min(220, vw * 0.32);
  wrap.style.width = `${size}px`;
  const startX = toRight ? -size : vw + size * 0.1;
  const endX = toRight ? vw + size * 0.1 : -size;
  const baseY = vh * (0.25 + Math.random() * 0.45);
  const amp = vh * 0.07, waves = 1.5 + Math.random();
  const steps = 40, frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const x = startX + (endX - startX) * k;
    const y = baseY + Math.sin(k * Math.PI * 2 * waves) * amp;
    const slope = Math.cos(k * Math.PI * 2 * waves) * amp * Math.PI * 2 * waves / Math.abs(endX - startX);
    const angle = Math.atan(slope) * 180 / Math.PI;
    const squash = 1 + Math.sin(k * Math.PI * 16) * 0.05;
    frames.push({
      transform: `translate(${x}px, ${y}px) rotate(${toRight ? angle : -angle}deg) scale(${toRight ? squash : -squash}, ${1 / squash})`,
    });
  }
  const duration = 4200 + Math.random() * 1500;
  const anim = wrap.animate(frames, { duration, easing: "ease-in-out" });

  const bubbles = window.setInterval(() => {
    const r = wrap.getBoundingClientRect();
    const b = document.createElement("i");
    b.className = "bubble";
    const s = 6 + Math.random() * 12;
    b.style.cssText = `left:${toRight ? r.left + 10 : r.right - 10}px;top:${r.top + r.height * 0.4}px;width:${s}px;height:${s}px`;
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 1600);
  }, 140);

  anim.onfinish = () => {
    clearInterval(bubbles);
    wrap.remove();
    swimming--;
  };
}
CONCILIA_EOF

cat > src/interactions.ts <<'CONCILIA_EOF'
// Playful mascot interactions:
// - Hover the big ajolote: it turns to follow the cursor and blows bubbles. Click: it spins.
// - Focus a form field: a small ajolote peeks over the field, and nods while you type.
import { axolotl, axolotlFront } from "./axolotl";

function bubbleAt(x: number, y: number, big = false): void {
  const b = document.createElement("i");
  b.className = "bubble";
  const s = (big ? 10 : 6) + Math.random() * (big ? 16 : 10);
  b.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px`;
  b.style.setProperty("--bx", `${(Math.random() - 0.5) * 60}px`);
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1600);
}

function setupHeroTurn(): void {
  let lastBubble = 0;
  const center = (turn: HTMLElement) => {
    const r = turn.parentElement!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: turn.offsetWidth };
  };

  // Hover: it turns around 180° (left-right) and blows bubbles while you stay on it.
  document.addEventListener("pointerover", (e) => {
    const turn = (e.target as Element).closest<HTMLElement>(".axo-turn");
    if (turn && !turn.classList.contains("turned")) turn.classList.add("turned");
  });

  document.addEventListener("pointermove", (e) => {
    const turn = (e.target as Element).closest<HTMLElement>(".axo-turn");
    if (!turn) return;
    const now = performance.now();
    if (now - lastBubble < 90) return;
    lastBubble = now;
    // Once turned, the mouth is on the left side of the sprite.
    const c = center(turn);
    const mouthX = (15 / 40) * c.w * (turn.classList.contains("turned") ? -1 : 1);
    bubbleAt(c.x + mouthX, c.y + (3 / 40) * c.w);
  });

  document.addEventListener("pointerout", (e) => {
    const turn = (e.target as Element).closest<HTMLElement>(".axo-turn");
    if (turn && !turn.contains(e.relatedTarget as Node)) turn.classList.remove("turned");
  });

  // Click: a full turn with a burst of bubbles.
  document.addEventListener("click", (e) => {
    const turn = (e.target as Element).closest<HTMLElement>(".axo-turn");
    if (!turn) return;
    turn.classList.remove("spin");
    void turn.offsetWidth; // restart the animation
    turn.classList.add("spin");
    const c = center(turn);
    for (let i = 0; i < 14; i++) setTimeout(() => bubbleAt(c.x + (Math.random() - 0.5) * c.w * 0.6, c.y, true), i * 45);
  });
}

// Fields alternate sides: right, left, right…
// Right: it peeks over the field. Left: it swims in, then stands facing you.
function setupPeeker(): void {
  const peek = document.createElement("div");
  peek.className = "peeker";
  peek.innerHTML = `<div class="peek-side">${axolotl("peek")}</div><div class="peek-front">${axolotlFront("peek")}</div>`;
  let hideTimer = 0, standTimer = 0;
  let current: HTMLElement | null = null;
  let lastName = "", lastSeen = 0;

  document.addEventListener("focusin", (e) => {
    const input = e.target as HTMLElement;
    if (!input.matches("form.card input")) return;
    const form = input.closest("form")!;
    const idx = [...form.querySelectorAll("input")].indexOf(input as HTMLInputElement);
    const side = idx % 2 === 0 ? "right" : "left";
    // Same field refocused right after a page refresh: no need to replay the entrance.
    const name = (input as HTMLInputElement).name;
    const instant = name === lastName && performance.now() - lastSeen < 400;
    lastName = name;
    lastSeen = performance.now();
    clearTimeout(hideTimer);
    clearTimeout(standTimer);
    current = input;
    if (peek.parentElement !== form) form.appendChild(peek);
    peek.className = `peeker ${side}${instant ? " instant" : ""}`;
    void peek.offsetWidth;

    if (side === "right") {
      peek.style.left = "";
      peek.style.top = `${input.offsetTop - 52}px`;
    } else {
      // Stand to the left of the field, feet at its bottom, without leaving the screen.
      const formLeft = form.getBoundingClientRect().left;
      peek.style.left = `${Math.max(-60, 6 - formLeft)}px`;
      peek.style.top = `${input.offsetTop + input.offsetHeight - 68}px`;
      // Make room in the field if the ajolote has to stand over its edge.
      if (6 - formLeft > -40) input.classList.add("room-left");
      if (instant) peek.classList.add("stand");
      else standTimer = window.setTimeout(() => {
        if (current === input) peek.classList.add("stand");
      }, 800);
    }
    peek.classList.add("show");
  });

  document.addEventListener("focusout", (e) => {
    if (!(e.target as HTMLElement).matches("form.card input")) return;
    current = null;
    lastSeen = performance.now();
    (e.target as HTMLElement).classList.remove("room-left");
    hideTimer = window.setTimeout(() => peek.classList.remove("show", "stand"), 120);
  });

  document.addEventListener("input", (e) => {
    if (!(e.target as HTMLElement).matches("form.card input")) return;
    peek.classList.remove("nod");
    void peek.offsetWidth;
    peek.classList.add("nod");
  });
}

export function setupInteractions(): void {
  setupHeroTurn();
  setupPeeker();
}
CONCILIA_EOF

cat > src/style.css <<'CONCILIA_EOF'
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

/* ---------- Ajolote (pixel art) ---------- */
.axo { image-rendering: pixelated; overflow: visible; }
.axo .f1 { visibility: hidden; }
.axo .f0 { animation: frameA .5s steps(1) infinite; }
.axo .f1 { animation: frameB .5s steps(1) infinite; }
.axo.happy .f0, .axo.happy .f1 { animation-duration: .25s; }
@keyframes frameA { 0% { visibility: visible; } 50% { visibility: hidden; } }
@keyframes frameB { 0% { visibility: hidden; } 50% { visibility: visible; } }
.axo.hero, .axo.small, .axo.pay, .axo.mini { animation: float 3.6s ease-in-out infinite; }
.axo.hero:hover { animation: wiggle .5s ease-in-out infinite; cursor: pointer; }
.axo.mini { width: 70px; animation-duration: 2.8s; }
@keyframes float { 0%, 100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-12px) rotate(2deg); } }
@keyframes wiggle { 0%, 100% { transform: rotate(-6deg) scale(1.03); } 50% { transform: rotate(6deg) scale(.97); } }
.swimmer { position: fixed; left: 0; top: 0; z-index: 40; pointer-events: none; will-change: transform; }
.swimmer .axo { width: 100%; display: block; filter: drop-shadow(0 8px 10px rgba(36, 21, 47, .18)); }
.bubble {
  position: fixed; z-index: 39; pointer-events: none; border-radius: 50%;
  border: 2px solid #0066cc99; background: radial-gradient(circle at 30% 30%, #fff, #d9ecff66);
  animation: rise-bubble 1.6s ease-out forwards;
}
@keyframes rise-bubble { to { transform: translate(var(--bx, 0), -90px) scale(1.4); opacity: 0; } }

/* ---------- Interactive ajolote ---------- */
.axo-turn { position: relative; width: min(420px, 100%); cursor: pointer; perspective: 900px; }
.axo-turn .axo.hero { width: 100%; }
.axo-turn .axo-flip { transition: transform .7s cubic-bezier(.3, 1.3, .5, 1); transform-style: preserve-3d; }
.axo-turn.turned .axo-flip { transform: rotateY(180deg); }
.axo-turn.turned .axo .f0, .axo-turn.turned .axo .f1 { animation-duration: .2s; }
.axo-turn.spin .axo-flip { animation: spinY 1s cubic-bezier(.3, 1.3, .5, 1); }
@keyframes spinY { from { transform: rotateY(0); } to { transform: rotateY(360deg); } }
form.card { overflow: visible; }
.peeker {
  position: absolute; width: 110px; z-index: 5; pointer-events: none; opacity: 0;
  transition: opacity .2s, top .35s ease;
}
.peeker.show { opacity: 1; }
.peeker .peek-front { display: none; }
/* Right side: peeks over the field, facing it */
.peeker.right { right: -34px; transform: translateY(30px) scale(.3); transition: transform .45s cubic-bezier(.2, 1.6, .4, 1), opacity .2s, top .35s ease; }
.peeker.right.show { transform: translateY(0) scale(1); }
.peeker.right .axo { display: block; width: 100%; transform: scaleX(-1) rotate(-12deg); animation: look 2.2s ease-in-out infinite; }
.peeker.right.nod .axo { animation: nod .35s ease-in-out; }
/* Left side: swims in, then stands facing you */
.peeker.left { width: 64px; }
form input.room-left { padding-left: 52px; transition: padding .3s, border-color .2s, box-shadow .2s; }
.peeker.left .peek-side .axo { display: block; width: 120%; margin-top: 40px; }
.peeker.left.show .peek-side { animation: swim-in .8s cubic-bezier(.2, .9, .3, 1) both; }
.peeker.left .peek-side .axo .f0, .peeker.left .peek-side .axo .f1 { animation-duration: .2s; }
.peeker.left.stand .peek-side { display: none; }
.peeker.left.stand .peek-front { display: block; animation: hop .45s cubic-bezier(.2, 1.6, .4, 1); }
.peeker.left .peek-front .axo { display: block; width: 100%; }
.peeker.left .peek-front .axo .f0, .peeker.left .peek-front .axo .f1 { animation-duration: .7s; }
.peeker.left.nod .peek-front .axo { animation: bounce-front .3s ease-in-out; }
/* Restored after a refresh: show at once */
.peeker.instant, .peeker.instant * { transition: none !important; }
.peeker.instant .peek-front { animation: none !important; }
@keyframes swim-in { 0% { transform: translateX(-160px) rotate(-8deg); opacity: 0; } 30% { opacity: 1; } 70% { transform: translateX(6px) rotate(4deg); } 100% { transform: translateX(0) rotate(0); } }
@keyframes hop { 0% { transform: translateY(14px) scale(.85, 1.1); } 60% { transform: translateY(-10px) scale(1.05, .95); } 100% { transform: none; } }
@keyframes bounce-front { 50% { transform: translateY(-6px); } }
@keyframes look { 0%, 100% { transform: scaleX(-1) rotate(-12deg) translateX(0); } 50% { transform: scaleX(-1) rotate(-4deg) translateX(-4px); } }
@keyframes nod { 0%, 100% { transform: scaleX(-1) rotate(-12deg); } 50% { transform: scaleX(-1) rotate(-24deg) translateY(4px); } }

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

python3 - <<'PY'
m = open("src/main.ts").read()
if "swimAcross" not in m:
    m = m.replace('import { axolotl, followCursor } from "./axolotl";', 'import { axolotl, swimAcross } from "./axolotl";')
    m = m.replace("followCursor();\n", "")
    m = m.replace('    setLang(b.dataset.lang as Lang);\n    paintShell();\n    render();', '    setLang(b.dataset.lang as Lang);\n    paintShell();\n    render();\n    swimAcross();')
    m = m.replace("    await connectWallet();\n", "    await connectWallet();\n    swimAcross();\n")
    m = m.replace("    toast(okMsg);\n    return true;", "    toast(okMsg);\n    swimAcross();\n    return true;")
    m = m.replace('    toast(t("copied"));\n', '    toast(t("copied"));\n    swimAcross();\n')
    m = m.replace('$("#refresh")!.onclick = () => void load();', '$("#refresh")!.onclick = () => { swimAcross(); void load(); };')
    m = m.replace('$("#export")!.onclick = () => exportCsv(list);', '$("#export")!.onclick = () => { swimAcross(); exportCsv(list); };')
    m = m.rstrip() + "\nsetTimeout(swimAcross, 900);\n"
if "setupInteractions" not in m:
    m = m.replace('import { axolotl, swimAcross } from "./axolotl";', 'import { axolotl, swimAcross } from "./axolotl";\nimport { setupInteractions } from "./interactions";')
    m = m.replace("setTimeout(swimAcross, 900);", "setTimeout(swimAcross, 900);\nsetupInteractions();")
m = m.replace('        ${axolotl("hero")}\n', '        <div class="axo-turn"><div class="axo-flip">${axolotl("hero")}</div></div>\n')
m = m.replace('<div class="axo-turn">${axolotl("hero")}</div>', '<div class="axo-turn"><div class="axo-flip">${axolotl("hero")}</div></div>')
if "saveForm" not in m:
    m = m.replace("""function render(): void {
  if (payId) return renderPay();
  const app = $("#app")!;""", """// Re-rendering replaces the page, so keep whatever the user is typing.
function saveForm(): { values: Record<string, string>; focus: string | null } {
  const values: Record<string, string> = {};
  document.querySelectorAll<HTMLInputElement>("#new input").forEach((i) => (values[i.name] = i.value));
  const a = document.activeElement as HTMLInputElement | null;
  return { values, focus: a?.closest("#new") ? a.name : null };
}
function restoreForm(state: ReturnType<typeof saveForm>): void {
  document.querySelectorAll<HTMLInputElement>("#new input").forEach((i) => {
    if (state.values[i.name] !== undefined) i.value = state.values[i.name];
  });
  if (state.focus) document.querySelector<HTMLInputElement>(`#new input[name="${state.focus}"]`)?.focus({ preventScroll: true });
}

function render(): void {
  if (payId) return renderPay();
  const app = $("#app")!;
  const formState = saveForm();""")
    m = m.replace("    </section>`;\n  firstPaint = false;\n", "    </section>`;\n  firstPaint = false;\n  restoreForm(formState);\n", 1)
open("src/main.ts", "w").write(m)
PY
npx tsc && echo "✅ Ajolote interactivo listo. Recarga la página."