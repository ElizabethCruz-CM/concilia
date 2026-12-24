// The ajolote guide: offers help the first time a wallet connects, and again
// whenever someone clicks the big ajolote. A short tour points at each part of
// the dashboard. It only lives in the browser; nothing touches the contract.
import { axolotl } from "./axolotl";
import { tr } from "./report";

const SEEN = "concilia.guide.seen";

type Step = { target: string[]; title: () => string; text: () => string };

// Each step points at the first target that exists on the page.
export const STEPS: Step[] = [
  {
    target: ["#profile", "#connect"],
    title: () => tr("1 · Register your business once", "1 · Registra tu negocio una vez"),
    text: () => tr(
      "Connect your wallet and save your business tax data. It stays with your wallet, so you never fill it in again. Only your wallet can create or cancel your invoices.",
      "Conecta tu wallet y guarda los datos fiscales de tu negocio. Se quedan con tu wallet y no los vuelves a llenar. Solo tu wallet puede crear o cancelar tus facturas.",
    ),
  },
  {
    target: ["#new", "#profile"],
    title: () => tr("2 · Create an invoice", "2 · Crea una factura"),
    text: () => tr(
      "Write what it is for, the amount and your client's data. The contract gives it a number and its own payment address.",
      "Escribe el concepto, el monto y los datos de tu cliente. El contrato le da un folio y su propia dirección de pago.",
    ),
  },
  {
    target: [".inv .actions", ".list"],
    title: () => tr("3 · Share the link", "3 · Comparte el enlace"),
    text: () => tr(
      "Copy the pay link or send it by WhatsApp. Your client pays from any Stellar wallet, with no reference to type.",
      "Copia el enlace de pago o mándalo por WhatsApp. Tu cliente paga desde cualquier wallet de Stellar, sin escribir referencias.",
    ),
  },
  {
    target: [".inv .badge", "#export"],
    title: () => tr("4 · It reconciles itself", "4 · Se concilia sola"),
    text: () => tr(
      "When the payment lands, the invoice turns Paid. Download the receipt, or export everything to Excel for your accountant.",
      "Cuando llega el pago, la factura cambia a Pagada. Descarga el comprobante o exporta todo a Excel para tu contador.",
    ),
  },
  {
    target: ["#footAudit"],
    title: () => tr("5 · Check it yourself", "5 · Compruébalo"),
    text: () => tr(
      "In Public audit, anyone can check on the blockchain that every payment was reconciled correctly.",
      "En Auditoría pública, cualquiera puede revisar en la blockchain que cada pago se concilió bien.",
    ),
  },
];

// null: closed · "offer": asking if help is needed · number: tour step.
let state: null | "offer" | number = null;

export function guideSeen(): boolean {
  try { return localStorage.getItem(SEEN) === "1"; } catch { return false; }
}
function markSeen(): void {
  try { localStorage.setItem(SEEN, "1"); } catch { /* private mode: it will ask again */ }
}

export function findTarget(step: Step): HTMLElement | null {
  for (const sel of step.target) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el) return el;
  }
  return null;
}

function panel(): HTMLElement {
  let el = document.getElementById("guide");
  if (!el) {
    el = document.createElement("div");
    el.id = "guide";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      const act = (e.target as Element).closest<HTMLElement>("[data-g]")?.dataset.g;
      if (act === "yes" || act === "first") go(0);
      else if (act === "next") go(typeof state === "number" ? state + 1 : 0);
      else if (act === "back") go(typeof state === "number" ? state - 1 : 0);
      else if (act === "no" || act === "close") closeGuide();
    });
  }
  return el;
}

function clearFocus(): void {
  document.querySelectorAll(".guide-focus").forEach((el) => el.classList.remove("guide-focus"));
}

function go(n: number): void {
  if (n >= STEPS.length) return closeGuide();
  state = Math.max(0, n);
  markSeen();
  refreshGuide(true);
}

export function offerGuide(): void {
  state = "offer";
  refreshGuide();
  panel().querySelector<HTMLButtonElement>("[data-g=yes]")?.focus({ preventScroll: true });
}

export function closeGuide(): void {
  state = null;
  markSeen();
  clearFocus();
  document.getElementById("guide")?.remove();
}

export function guideState(): null | "offer" | number {
  return state;
}

// Draws the panel and highlights the step's target. Called again after every
// render, because rendering replaces the page.
export function refreshGuide(scroll = false): void {
  if (state === null) return;
  const el = panel();
  clearFocus();
  // Background re-renders shouldn't rebuild the panel (that would drop focus);
  // only a new step or a language change does.
  const key = `${tr("en", "es")}:${state}`;
  const same = el.dataset.key === key;
  el.dataset.key = key;
  const face = axolotl("guide-axo", "happy");
  if (state === "offer") {
    if (same) return;
    el.className = "offer";
    el.setAttribute("aria-label", tr("Help", "Ayuda"));
    el.innerHTML = `${face}
      <div class="g-body">
        <p class="g-say">${tr("Hi! I'm the Concilia ajolote. Do you need help using me?", "¡Hola! Soy el ajolote de Concilia. ¿Necesitas ayuda para usarme?")}</p>
        <div class="g-btns">
          <button class="btn primary sm" data-g="yes">${tr("Yes, show me", "Sí, enséñame")}</button>
          <button class="btn ghost sm" data-g="no">${tr("I know how", "Ya sé")}</button>
        </div>
      </div>`;
    return;
  }
  const step = STEPS[state];
  const last = state === STEPS.length - 1;
  if (!same) {
    el.className = "tour";
    el.setAttribute("aria-label", step.title());
    el.innerHTML = `${face}
      <div class="g-body">
        <button class="g-x" data-g="close" aria-label="${tr("Close", "Cerrar")}">×</button>
        <h4>${step.title()}</h4>
        <p>${step.text()}</p>
        <div class="g-btns">
          <span class="g-dots">${STEPS.map((_, i) => `<i class="${i === state ? "on" : ""}"></i>`).join("")}</span>
          ${state > 0 ? `<button class="btn ghost sm" data-g="back">← ${tr("Back", "Atrás")}</button>` : ""}
          <button class="btn primary sm" data-g="next">${last ? tr("Done!", "¡Listo!") : `${tr("Next", "Siguiente")} →`}</button>
        </div>
      </div>`;
  }
  const target = findTarget(step);
  if (target) {
    target.classList.add("guide-focus");
    if (scroll) {
      // A tall part (the form) shows from its top; a small one goes to the middle.
      const tall = target.offsetHeight > window.innerHeight * 0.6;
      target.scrollIntoView({ behavior: "smooth", block: tall ? "start" : "center" });
    }
    // Once the page settles, move the panel off the part it points at.
    setTimeout(() => dodge(el, target), scroll ? 600 : 0);
  }
  if (scroll) el.querySelector<HTMLButtonElement>("[data-g=next]")?.focus({ preventScroll: true });
}

// If the panel covers the highlighted part, move it to the other side
// (left on wide screens, top on phones).
export function dodge(el: HTMLElement, target: HTMLElement): void {
  el.classList.remove("flip");
  const a = el.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  el.classList.toggle("flip", overlap);
}

// Clicking (or pressing Enter on) the big ajolote offers help; Escape closes it.
export function setupGuide(): void {
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest(".axo-turn") && state === null) offerGuide();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state !== null) closeGuide();
    const t = e.target as Element;
    if ((e.key === "Enter" || e.key === " ") && t.classList?.contains("axo-turn")) {
      e.preventDefault();
      (t as HTMLElement).click();
    }
  });
}
