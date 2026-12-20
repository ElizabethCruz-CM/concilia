// Ajolote pixel-art: an original 40x24 sprite with two swim frames.
// Each letter is a color; "." is empty.

const COLORS: Record<string, string> = {
  P: "#ff9ccf", L: "#ffd6ea", S: "#f77fbd", T: "#ffb3d9", G: "#ff0080",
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
