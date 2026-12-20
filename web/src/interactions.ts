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
