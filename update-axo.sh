#!/bin/bash
# Concilia: pixel-art ajolote that swims across the screen.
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

export type Mood = "idle" | "happy";

// The mascot as an inline SVG. CSS swaps the two frames so it paddles.
export function axolotl(className = "", mood: Mood = "idle"): string {
  return `<svg class="axo ${mood} ${className}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="Ajolote">
    <g class="f0">${RECTS[0]}</g><g class="f1">${RECTS[1]}</g></svg>`;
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

cat > /tmp/axo.css <<'CONCILIA_EOF'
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

CONCILIA_EOF

python3 - <<'PY'
import re
css = open("src/style.css").read()
start = css.index("/* ---------- Ajolote")
end = css.index("@media (prefers-reduced-motion")
open("src/style.css", "w").write(css[:start] + open("/tmp/axo.css").read() + css[end:])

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
    open("src/main.ts", "w").write(m)
PY
npx tsc && echo "✅ Ajolote nuevo listo. Recarga la página (o corre: npm run dev)"