import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-600.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./style.css";
import { axolotl, swimAcross } from "./axolotl";
import { applyTheme, currentTheme, savedTheme, toggleTheme } from "./theme";
import { guideSeen, offerGuide, refreshGuide, setupGuide } from "./guide";
import { setupInteractions } from "./interactions";
import { lang, locale, setLang, t, type Lang } from "./i18n";
import {
  cancelInvoice, connectWallet, createInvoice, DECIMALS, depositAddress, EXPLORER, fundWithFriendbot,
  getInvoice, getProfile, hasFreighter, type Invoice, listInvoices, type Party, type Payment, payInvoice,
  payToDepositAddress, reconcileNow, REGIMES, regimeName, restoreWallet, RFC_FOREIGN, RFC_PUBLIC, RFC_RE,
  setProfile, toUnits, validParty, wallet, ZIP_RE, CONTRACT_ID, type Currency, usdcState, enableUsdc, getTestUsdc,
  unitOf,
} from "./stellar";
import { audit, type Check, isProblem, readChain, type Row } from "./audit";
import { exportXlsx, folio, methodName, paymentsOf, receiptPdf, receiptUrl, receiptXml, statusName, tr, txUrl } from "./report";

// ---------- Helpers ----------
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s);
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const short = (a: string) => (a ? `${a.slice(0, 5)}…${a.slice(-4)}` : "");
const unitsToNumber = (v: bigint) => Number(v) / 10 ** Number(DECIMALS);

function fmt(v: bigint, unit: Currency = "XLM"): string {
  return unitsToNumber(v).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 7 }) + " " + unit;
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
    swimAcross();
  } catch {
    prompt("", text);
  }
}

// Confetti in the four colors.
function confetti(): void {
  const colors = ["#ff2e93", "#ffb627", "#22e4d9", "#b6ff3b", "#4d7dff"];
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
function countUp(el: HTMLElement, to: number, isMoney: boolean, unit = "XLM"): void {
  const from = Number(el.dataset.v ?? 0);
  el.dataset.v = String(to);
  const start = performance.now(), dur = 900;
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
    const v = from + (to - from) * e;
    el.textContent = isMoney
      ? v.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + unit
      : String(Math.round(v));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- Shell ----------
// Papel picado in pixel art: three cut-out patterns, coloured by CSS (currentColor).
const FLAGS = [
  ["XXXXXXXXXXX", "XXXXXXXXXXX", "X.XXXXXXX.X", "XXXX...XXXX", "XXX.XXX.XXX", "XX.XX.XX.XX", "XX.X...X.XX", "XX.XX.XX.XX",
   "XXX.XXX.XXX", "XXXX...XXXX", "X.XXXXXXX.X", "XXXXXXXXXXX", "X.X.X.X.X.X", "XXXXXXXXXXX", "XXX.XXX.XXX", ".X...X...X."],
  ["XXXXXXXXXXX", "XXXXXXXXXXX", "XXXXXXXXXXX", "XX..XXX..XX", "X....X....X", "X.........X", "XX.......XX", "XXX.....XXX",
   "XXXX...XXXX", "XXXXX.XXXXX", "XXXXXXXXXXX", "X.X.X.X.X.X", "XXXXXXXXXXX", "XXXXXXXXXXX", "XXX.XXX.XXX", ".X...X...X."],
  ["XXXXXXXXXXX", "XXXXXXXXXXX", "XXXXX.XXXXX", "XXXX...XXXX", "XXX..X..XXX", "XX..XXX..XX", "X..XX.XX..X", "XX..XXX..XX",
   "XXX..X..XXX", "XXXX...XXXX", "XXXXX.XXXXX", "XXXXXXXXXXX", "X.X.X.X.X.X", "XXXXXXXXXXX", "XXX.XXX.XXX", ".X...X...X."],
].map((rows) => {
  let r = "";
  rows.forEach((row, y) => row.replace(/X+/g, (m, x: number) => ((r += `<rect x="${x}" y="${y}" width="${m.length}" height="1"/>`), m)));
  return `<svg viewBox="0 0 11 16" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${r}</svg>`;
});
const picado = Array.from({ length: 40 }, (_, i) => `<span style="--i:${i}">${FLAGS[i % 3]}</span>`).join("");
document.querySelector<HTMLDivElement>("#root")!.innerHTML = `
  <div class="picado" aria-hidden="true">${picado}</div>
  <header class="top">
    <a class="brand" href="./">${axolotl("mini")}<div><h1>Concilia</h1><small id="tagline"></small></div></a>
    <div class="lang"><button data-lang="en">EN</button><button data-lang="es">ES</button></div>
    <button id="theme" class="theme-btn" type="button"></button>
    <button id="connect" class="btn primary"></button>
    <span id="hello" class="kicker hello" hidden></span>
  </header>
  <main id="app"></main>
  <footer class="site-foot">
    <div class="foot-brand">${axolotl("mini")}<b>CONCILIA</b><small id="foot"></small></div>
    <nav class="foot-links">
      <a href="https://github.com/ElizabethCruz-CM/concilia" target="_blank" rel="noopener">GitHub</a>
      <a href="${EXPLORER}" target="_blank" rel="noopener" id="footContract"></a>
      <a href="https://developers.stellar.org/docs/build/guides/transactions/pooled-accounts-muxed-accounts-memos" target="_blank" rel="noopener" id="footMux"></a>
      <a href="?audit" id="footAudit"></a>
      <a href="https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail" target="_blank" rel="noopener">Stellar Hacks: Full Orbit</a>
    </nav>
    <p class="foot-copy">© 2026 Concilia · <span id="footVer"></span> 1.0.0</p>
    <p class="foot-made"><span id="footMade"></span> <span class="heart">♥</span> <span id="footBy"></span> <b>Elizabeth Cruz</b></p>
  </footer>
  <div id="toast"></div>`;

function paintShell(): void {
  $("#tagline")!.textContent = t("tagline");
  $("#foot")!.textContent = t("footer");
  $("#footContract")!.textContent = tr("Smart contract", "Contrato inteligente");
  $("#footMux")!.textContent = tr("How W… addresses work", "Cómo funcionan las direcciones W…");
  $("#footAudit")!.textContent = tr("Public audit", "Auditoría pública");
  $("#footVer")!.textContent = tr("Version", "Versión");
  $("#footMade")!.textContent = tr("Made with", "Hecho con");
  $("#footBy")!.textContent = tr("by", "por");
  document.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
  const th = $("#theme")!;
  const light = currentTheme() === "light";
  th.textContent = light ? "🌙" : "☀️";
  th.title = light ? tr("Dark theme", "Tema oscuro") : tr("Light theme", "Tema claro");
  th.setAttribute("aria-label", th.title);
  const c = $("#connect")!;
  c.textContent = wallet ? `✓ ${profile ? profile.name : short(wallet)}` : t("connect");
  c.title = wallet ? `${wallet}${profile ? ` · RFC ${profile.rfc}` : ""}` : "";
  // On narrow screens the greeting sits in the header, next to the business button.
  const hello = $("#hello")!;
  hello.hidden = !(wallet && profile);
  if (wallet && profile) hello.textContent = `${tr("Hi", "¡Hola")}, ${profile.name}!`;
  c.className = `btn ${wallet ? "green" : "primary"}`;
}
document.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((b) => {
  b.onclick = () => {
    setLang(b.dataset.lang as Lang);
    paintShell();
    render();
    swimAcross();
  };
});

$("#theme")!.onclick = () => {
  toggleTheme();
  paintShell();
};

// ---------- Client emails ----------
// Kept only in this browser, never on the blockchain: everything on-chain is public.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailKey = (id: bigint) => `concilia:email:${CONTRACT_ID}:${id}`;
function getEmail(id: bigint): string {
  try { return localStorage.getItem(emailKey(id)) ?? ""; } catch { return ""; }
}
function setEmail(id: bigint, email: string): void {
  try {
    if (email) localStorage.setItem(emailKey(id), email);
    else localStorage.removeItem(emailKey(id));
  } catch { /* storage not available */ }
}

// ---------- Business profile (CFDI emisor) ----------
let profile: Party | null | undefined; // undefined: not loaded yet
let editingProfile = false;

async function loadProfile(): Promise<void> {
  if (!wallet) return;
  try {
    profile = await getProfile(wallet, true);
  } catch (e) {
    console.error(e);
    profile = null;
  }
  paintShell();
  render();
}

const regimeOptions = (sel: string) =>
  `<option value="" disabled ${sel ? "" : "selected"}>${tr("Choose…", "Elige…")}</option>` +
  REGIMES.map(([c, n]) => `<option value="${c}" ${c === sel ? "selected" : ""}>${c} · ${n}</option>`).join("");

function profileForm(): string {
  const p = profile ?? { name: "", rfc: "", regime: "", zip: "" };
  return `
    <form class="card" id="profile">
      <h3>${profile ? tr("Your business", "Tu negocio") : tr("First, your business", "Primero, tu negocio")}</h3>
      <p class="meta">${tr(
        "The fiscal data that appears on every invoice and receipt you issue (CFDI issuer).",
        "Los datos fiscales que salen en cada factura y comprobante que emitas (emisor del CFDI).",
      )}</p>
      <label>${tr("Business or legal name", "Nombre o razón social")}<input name="pname" required maxlength="120" value="${esc(p.name)}" placeholder="Abarrotes Lupita" /></label>
      <label>RFC<input name="prfc" required maxlength="13" class="upper" value="${esc(p.rfc)}" placeholder="LUPA850101AB1" /></label>
      <label>${tr("Tax regime", "Régimen fiscal")}<select name="pregime" required>${regimeOptions(p.regime)}</select></label>
      <label>${tr("Fiscal address ZIP code", "Código postal del domicilio fiscal")}<input name="pzip" required inputmode="numeric" maxlength="5" value="${esc(p.zip)}" placeholder="53100" /></label>
      <button class="btn primary wide" type="submit">${tr("Save business", "Guardar negocio")}</button>
      ${profile ? `<button class="btn ghost wide" type="button" id="cancelProfile">${tr("Cancel", "Cancelar")}</button>` : ""}
    </form>`;
}

async function onSaveProfile(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const f = new FormData(form);
  const p: Party = {
    name: String(f.get("pname") ?? "").trim(),
    rfc: String(f.get("prfc") ?? "").trim().toUpperCase(),
    regime: String(f.get("pregime") ?? ""),
    zip: String(f.get("pzip") ?? "").trim(),
  };
  const bad = partyError(p);
  if (bad) return toast(`❌ ${bad}`, 5000);
  const ok = await run(() => setProfile(p), tr("Business saved", "Negocio guardado"), form.querySelector<HTMLButtonElement>("button[type=submit]")!);
  if (ok) {
    profile = p;
    editingProfile = false;
    confetti();
    paintShell();
    render();
  }
}

function partyError(p: Party): string | null {
  if (!p.name) return tr("Write the name.", "Escribe el nombre.");
  if (!RFC_RE.test(p.rfc)) return tr("That RFC doesn't look right (12 or 13 characters).", "Ese RFC no se ve bien (12 o 13 caracteres).");
  if (!p.regime) return tr("Choose the tax regime.", "Elige el régimen fiscal.");
  if (!ZIP_RE.test(p.zip)) return tr("The ZIP code has 5 digits.", "El código postal lleva 5 dígitos.");
  return validParty(p) ? null : tr("Check the fiscal data.", "Revisa los datos fiscales.");
}

async function connect(): Promise<boolean> {
  if (!(await hasFreighter())) {
    toast(t("noFreighter"), 5000);
    return false;
  }
  try {
    await connectWallet();
    swimAcross();
    paintShell();
    render();
    void loadProfile();
    // First wallet on this browser: the ajolote offers a short tour.
    if (!guideSeen() && !payId && !receiptId && !auditPage) setTimeout(offerGuide, 1200);
    return true;
  } catch (e) {
    toast(`❌ ${(e as Error).message}`);
    return false;
  }
}
$("#connect")!.onclick = () => {
  if (!wallet) return void connect();
  if (payId || receiptId || auditPage) return;
  editingProfile = true;
  render();
  $("#profile")?.scrollIntoView({ behavior: "smooth", block: "center" });
};

async function run(task: () => Promise<unknown>, okMsg: string, btn?: HTMLButtonElement): Promise<boolean> {
  if (!wallet && !(await connect())) return false;
  if (btn) btn.disabled = true;
  try {
    toast(t("sending"), 60000);
    await task();
    toast(okMsg);
    swimAcross();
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
const receiptId = new URLSearchParams(location.search).get("receipt");
const auditPage = new URLSearchParams(location.search).has("audit");

async function load(): Promise<void> {
  loadErr = null;
  // First load: show the skeleton. A refresh keeps the page and only spins the button.
  if (!invoices) render();
  const btn = $<HTMLButtonElement>("#refresh");
  if (btn) { btn.disabled = true; btn.classList.add("spinning"); }
  try {
    invoices = await listInvoices();
  } catch (e) {
    console.error(e);
    loadErr = (e as Error).message;
  }
  render();
}

// Re-rendering replaces the page, so keep whatever the user is typing.
function saveForm(): { values: Record<string, string>; focus: string | null } {
  const values: Record<string, string> = {};
  document.querySelectorAll<HTMLInputElement>("#new input, #new select").forEach((i) => (values[i.name] = i.value));
  const a = document.activeElement as HTMLInputElement | null;
  return { values, focus: a?.closest("#new") ? a.name : null };
}
function restoreForm(state: ReturnType<typeof saveForm>): void {
  document.querySelectorAll<HTMLInputElement>("#new input, #new select").forEach((i) => {
    if (state.values[i.name] !== undefined) i.value = state.values[i.name];
  });
  if (state.focus) document.querySelector<HTMLInputElement>(`#new input[name="${state.focus}"]`)?.focus({ preventScroll: true });
}

function render(): void {
  if (auditPage) return renderAudit();
  if (receiptId) return renderReceipt();
  if (payId) return renderPay();
  const app = $("#app")!;
  const formState = saveForm();
  const list = (invoices ?? []).filter((i) => !onlyMine || !wallet || i.merchant === wallet);
  const live = list.filter((i) => i.status !== "Cancelled");
  // Money tiles: the main currency big, the other one below when it has invoices.
  const main: Currency = live.some((i) => i.unit === "USDC") || !live.length ? "USDC" : "XLM";
  const other: Currency = main === "USDC" ? "XLM" : "USDC";
  const sum = (u: Currency, f: (i: Invoice) => bigint) => live.filter((i) => i.unit === u).reduce((a, i) => a + f(i), 0n);
  const fields: ((i: Invoice) => bigint)[] = [(i) => i.amount, (i) => i.paid, balanceOf];
  const totals = fields.map((f) => sum(main, f));
  const extra = live.some((i) => i.unit === other) ? fields.map((f) => sum(other, f)) : null;

  app.innerHTML = `
    <section class="hero ${firstPaint ? "enter" : ""}">
      <div class="hero-copy">
        <span class="kicker ${profile ? "greet" : ""}">${profile ? `${tr("Hi", "¡Hola")}, ${esc(profile.name)}${tr("!", "!")}` : t("heroKicker")}</span>
        <h2>${t("heroTitle")}</h2>
        <p>${t("heroText")}</p>
        <a class="btn primary big" href="#new">${t("heroCta")} →</a>
      </div>
      <div class="hero-art">
        <div class="blob"></div>
        <div class="axo-turn" role="button" tabindex="0" aria-label="${tr("Need help? Ask the ajolote", "¿Necesitas ayuda? Pregúntale al ajolote")}"><div class="axo-flip">${axolotl("hero")}</div></div>
        <span class="axo-ask" aria-hidden="true">${tr("Need help?", "¿Ayuda?")}</span>
      </div>
    </section>

    <section class="how">
      ${[1, 2, 3].map((n) => `<div class="step" style="--d:${n}"><b>${n}</b><h4>${t(`how${n}t`)}</h4><p>${t(`how${n}`)}</p></div>`).join("")}
    </section>

    <section class="stats">
      ${["stTotal", "stPaid", "stDue", "stCount"].map((k, n) => `<div class="stat s${n}" style="--d:${n}"><span>${t(k)}</span><b data-stat="${n}">—</b>${extra && n < 3 ? `<small class="stat-extra">+ ${fmt(extra[n], other)}</small>` : ""}</div>`).join("")}
    </section>

    <section class="grid">
      ${wallet && (profile === null || editingProfile) ? profileForm() : `
      <form class="card" id="new">
        <h3>${t("newInvoice")}</h3>
        <label>${t("reference")}<input name="ref" required maxlength="40" placeholder="F-2026-001" /></label>
        <div class="amt-row">
          <label>${t("amount")}<input name="amt" required inputmode="decimal" placeholder="250.00" /></label>
          <label>${tr("Currency", "Moneda")}<select name="cur"><option value="USDC">USDC · ${tr("dollar", "dólar")}</option><option value="XLM">XLM</option></select></label>
        </div>
        <label>${t("due")}<input name="due" type="date" /></label>
        <fieldset class="client">
          <legend>${tr("Client (receiver)", "Cliente (receptor)")}</legend>
          <div class="quick">
            <button type="button" class="chip" data-quick="public">${tr("Public in general", "Público en general")}</button>
            <button type="button" class="chip" data-quick="foreign">${tr("Foreign", "Extranjero")}</button>
          </div>
          <label>${tr("Name or legal name", "Nombre o razón social")}<input name="cname" required maxlength="120" placeholder="Taquería El Güero" /></label>
          <label>RFC<input name="crfc" required maxlength="13" class="upper" placeholder="XAXX010101000" /></label>
          <label>${tr("Tax regime", "Régimen fiscal")}<select name="cregime" required>${regimeOptions("")}</select></label>
          <label>${tr("Fiscal ZIP code", "Código postal fiscal")}<input name="czip" required inputmode="numeric" maxlength="5" placeholder="53100" /></label>
          <label>${tr("Client email (optional)", "Correo del cliente (opcional)")}<input name="cemail" type="email" maxlength="120" placeholder="cliente@correo.com" />
            <small class="hint">🔒 ${tr("Saved only in this browser, never on the blockchain.", "Se guarda solo en tu navegador, nunca en la blockchain.")}</small></label>
        </fieldset>
        <button class="btn primary wide" type="submit">${t("create")}</button>
        ${wallet ? `<div class="fund-row"><button class="btn ghost" type="button" id="fund" title="${t("fund")}">＋ ${tr("Test XLM", "XLM de prueba")}</button><button class="btn ghost" type="button" id="fundUsdc" title="${tr("Get test USDC", "Obtener USDC de prueba")}">＋ ${tr("Test USDC", "USDC de prueba")}</button></div>` : ""}
      </form>`}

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
  // Entrance animations only on the first paint; later renders just update.
  app.classList.toggle("calm", !firstPaint);
  firstPaint = false;
  restoreForm(formState);
  refreshGuide();

  const isMoney = [true, true, true, false];
  [...totals.map(unitsToNumber), list.length].forEach((v, n) => {
    const el = app.querySelector<HTMLElement>(`[data-stat="${n}"]`)!;
    el.dataset.v = String(lastStats[n] ?? 0);
    countUp(el, v, isMoney[n], main);
    lastStats[n] = v;
  });

  const newForm = $<HTMLFormElement>("#new");
  if (newForm) {
    newForm.onsubmit = onCreate;
    newForm.querySelectorAll<HTMLButtonElement>("[data-quick]").forEach((b) => (b.onclick = () => quickClient(newForm, b.dataset.quick!)));
  }
  const pForm = $<HTMLFormElement>("#profile");
  if (pForm) pForm.onsubmit = onSaveProfile;
  const cancelP = $("#cancelProfile");
  if (cancelP) cancelP.onclick = () => { editingProfile = false; render(); };
  $("#refresh")!.onclick = () => { swimAcross(); void load(); };
  const exp = $<HTMLButtonElement>("#export")!;
  exp.onclick = async () => {
    swimAcross();
    exp.disabled = true;
    toast(tr("Preparing your Excel…", "Preparando tu Excel…"), 60000);
    try {
      await exportXlsx(list);
      toast(tr("Excel downloaded", "Excel descargado"));
    } catch (e) {
      console.error(e);
      toast(`❌ ${(e as Error).message}`, 6000);
    } finally {
      exp.disabled = false;
    }
  };
  const mine = $<HTMLInputElement>("#mine");
  if (mine) mine.onchange = () => { onlyMine = mine.checked; render(); };
  const fund = $<HTMLButtonElement>("#fund");
  if (fund) fund.onclick = async () => { await fundWithFriendbot(); toast(t("funded")); };
  const fundUsdc = $<HTMLButtonElement>("#fundUsdc");
  if (fundUsdc) fundUsdc.onclick = () => void getUsdc(fundUsdc, "10");
  app.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) => {
    b.onclick = () => void onAction(b, b.dataset.act!, BigInt(b.dataset.id!));
  });
}
const lastStats: number[] = [];

function invoiceCard(i: Invoice, n: number): string {
  const pct = i.amount ? Number((i.paid * 100n) / i.amount) : 0;
  const mine = wallet && i.merchant === wallet;
  const msg = t("waMsg").replace("{ref}", i.reference).replace("{amt}", fmt(i.amount, i.unit));
  const wa = `https://wa.me/?text=${encodeURIComponent(`${msg} ${payLink(i.id)}`)}`;
  return `
    <article class="inv st-${i.status}" style="--d:${Math.min(n, 8)}">
      <div class="inv-head">
        <div>
          <div class="ref">#${i.id} · ${esc(i.reference)} <span class="badge">${t(i.status)}</span></div>
          <div class="client-line">${esc(i.client.name)} · <span class="mono-in">${esc(i.client.rfc)}</span></div>
          <div class="meta">${folio(i.id)} · ${t("created")} ${fmtDate(i.created_at)} · ${t("dueOn")} ${fmtDate(i.due_date)}</div>
        </div>
        <div class="amt">${fmt(i.amount, i.unit)}<small>${fmt(i.paid, i.unit)} ${t("paid")}</small></div>
      </div>
      <div class="bar"><i style="--w:${Math.min(pct, 100)}%"></i></div>
      <div class="actions">
        <a href="?pay=${i.id}" target="_blank">${t("open")} ↗</a>
        <button data-act="link" data-id="${i.id}">${t("copyLink")}</button>
        <a class="wa" href="${wa}" target="_blank" rel="noopener">${t("whatsapp")}</a>
        <button data-act="addr" data-id="${i.id}">${t("copyAddr")}</button>
        <a href="?receipt=${i.id}" target="_blank">${i.paid > 0n ? tr("Receipt", "Comprobante") : tr("Invoice", "Factura")} ↗</a>
        <a class="mail" href="?receipt=${i.id}#mail" target="_blank">${tr("Email", "Correo")} ✉</a>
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
  const client: Party = {
    name: String(f.get("cname") ?? "").trim(),
    rfc: String(f.get("crfc") ?? "").trim().toUpperCase(),
    regime: String(f.get("cregime") ?? ""),
    zip: String(f.get("czip") ?? "").trim(),
  };
  const bad = partyError(client);
  if (bad) return toast(`❌ ${tr("Client", "Cliente")}: ${bad}`, 5000);
  const email = String(f.get("cemail") ?? "").trim();
  if (email && !EMAIL_RE.test(email)) return toast(`❌ ${tr("That email doesn't look right.", "Ese correo no se ve bien.")}`, 5000);
  let newId: bigint | null = null;
  const unit = (String(f.get("cur") ?? "USDC") as Currency);
  const submit = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  // To receive USDC the business's wallet needs a USDC trustline (one time).
  if (unit === "USDC" && !(await usdcState()).trust) {
    toast(tr("First, let your wallet receive USDC (one time)", "Primero activa USDC en tu wallet (solo una vez)"), 5000);
    if (!(await run(enableUsdc, tr("USDC enabled", "USDC activado"), submit))) return;
  }
  const ok = await run(
    async () => {
      const id = await createInvoice(amount, String(f.get("ref")).trim(), due, client, unit);
      if (id !== undefined && id !== null) newId = BigInt(id as bigint);
    },
    t("createdOk"),
    submit,
  );
  if (ok) {
    if (newId !== null && email) setEmail(newId, email);
    form.reset();
    confetti();
    await load();
  }
}

// Test USDC for the connected wallet (swap of test XLM on the testnet exchange).
async function getUsdc(btn: HTMLButtonElement, amount: string): Promise<boolean> {
  btn.disabled = true;
  toast(tr("Getting test USDC…", "Consiguiendo USDC de prueba…"), 20000);
  try {
    await getTestUsdc(amount);
    toast(`✅ ${tr(`You got ${amount} test USDC`, `Recibiste ${amount} USDC de prueba`)}`);
    confetti();
    return true;
  } catch (e) {
    console.error(e);
    const noMarket = (e as Error).message === "NO_USDC_MARKET";
    toast(noMarket
      ? tr("No USDC market right now: get it at faucet.circle.com (Stellar testnet)", "Ahorita no hay mercado de USDC: pídelo en faucet.circle.com (Stellar testnet)")
      : `❌ ${(e as Error).message}`, 8000);
    if (noMarket) window.open("https://faucet.circle.com/", "_blank", "noopener");
    return false;
  } finally {
    btn.disabled = false;
  }
}

// Generic RFCs from the SAT: public in general and foreign clients. Their fiscal
// address is the place of issue, so they take the business's own ZIP code.
function quickClient(form: HTMLFormElement, kind: string): void {
  const set = (name: string, v: string) => {
    const el = form.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
    el.value = v;
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
  };
  if (kind === "public") set("cname", tr("PUBLIC IN GENERAL", "PÚBLICO EN GENERAL"));
  else if (!form.querySelector<HTMLInputElement>('[name="cname"]')!.value) form.querySelector<HTMLInputElement>('[name="cname"]')!.focus();
  set("crfc", kind === "public" ? RFC_PUBLIC : RFC_FOREIGN);
  set("cregime", "616");
  set("czip", profile?.zip ?? "");
  swimAcross();
}

async function onAction(btn: HTMLButtonElement, act: string, id: bigint): Promise<void> {
  if (act === "link") return copy(payLink(id));
  if (act === "addr") return copy(depositAddress(id));
  if (act === "cancel" && (await run(() => cancelInvoice(id), t("cancelledOk"), btn))) await load();
}

// ---------- Pay page ----------
let payInv: Invoice | null = null;
let payIssuer: Party | null = null;
let payUsdc: { trust: boolean; balance: bigint } | null = null; // payer's USDC, for USDC invoices
let payErr: string | null = null;
let reconciling = false;
const isOpen = (i: Invoice) => i.status === "Pending" || i.status === "Partial";

async function loadPay(): Promise<void> {
  try {
    payInv = await getInvoice(BigInt(payId!));
    payIssuer = await getProfile(payInv.merchant).catch(() => null);
    payUsdc = payInv.unit === "USDC" && wallet ? await usdcState().catch(() => null) : null;
  } catch (e) {
    console.error(e);
    payErr = t("notFound");
  }
  render();
}

function renderPay(): void {
  const app = $("#app")!;
  if (!payInv) {
    app.innerHTML = `<div class="card pay">${axolotl("pay")}<p>${payErr ?? "…"}</p><a class="btn ghost back" href="./">${t("back")}</a></div>`;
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
      <div class="total">${fmt(open ? left : i.amount, i.unit)}</div>
      <dl>
        <dt>${t("payTo")}</dt><dd>${payIssuer ? `<b>${esc(payIssuer.name)}</b> · RFC ${esc(payIssuer.rfc)}` : ""}<div class="mono small">${i.merchant}</div></dd>
        <dt>${tr("Client", "Cliente")}</dt><dd>${esc(i.client.name)} · RFC ${esc(i.client.rfc)}</dd>
        <dt>Folio</dt><dd>${folio(i.id)}</dd>
        <dt>${t("amount")}</dt><dd>${fmt(i.amount, i.unit)}</dd>
        <dt>${t("balance")}</dt><dd>${fmt(left, i.unit)}</dd>
        <dt>${t("dueOn")}</dt><dd>${fmtDate(i.due_date)}</dd>
      </dl>
      ${reconciling ? `<div class="reconciling">${t("reconciling")}</div>` : ""}
      ${open && i.unit === "USDC" && payUsdc && payUsdc.balance < left ? `
        <div class="need-usdc">
          <b>${tr("This invoice is in USDC (digital dollars)", "Esta factura es en USDC (dólares digitales)")}</b>
          <span>${tr("Your wallet has", "Tu wallet tiene")} ${fmt(payUsdc.balance, "USDC")}. ${tr("For this test you can get some:", "Para la prueba puedes conseguir:")}</span>
          <button class="btn green sm" id="getUsdc">${tr("Get", "Conseguir")} ${((left - payUsdc.balance + 9_999_999n) / 10_000_000n).toString()} USDC ${tr("for testing", "de prueba")}</button>
        </div>` : ""}
      ${open ? `
        <button class="btn primary big wide" id="payBtn">${t("payNow")}</button>
        <div class="or"><span>${t("or")}</span></div>
        <p class="meta">${t("payOther")}</p>
        <div class="mono">${depositAddress(i.id)}</div>
        <div class="pay-row">
          <button class="btn ghost sm" id="copyW">${t("copyAddr")}</button>
          <button class="btn green sm" id="payW">${t("payAnyWallet")}</button>
        </div>
        <p class="meta auto">${t("autoNote")}</p>`
      : `<p class="done">${t("payDone")}</p>`}
      ${i.paid > 0n ? `<a class="btn ghost wide" href="?receipt=${i.id}">${tr("See payment receipt", "Ver comprobante de pago")} →</a>` : ""}
      <p><a class="btn ghost back" href="./">${t("back")}</a></p>
    </div>`;
  const getBtn = $<HTMLButtonElement>("#getUsdc");
  if (getBtn && payUsdc) {
    const need = left - payUsdc.balance;
    const whole = (need + 9_999_999n) / 10_000_000n; // round up to whole USDC
    getBtn.onclick = async () => {
      if (await getUsdc(getBtn, String(whole))) await loadPay();
    };
  }
  const payBtn = $<HTMLButtonElement>("#payBtn");
  if (payBtn) payBtn.onclick = async () => {
    if (await run(() => payInvoice(i.id, left), t("paidOk"), payBtn)) {
      confetti();
      await loadPay();
    }
  };
  const copyW = $("#copyW");
  if (copyW) copyW.onclick = () => void copy(depositAddress(i.id));
  const payW = $<HTMLButtonElement>("#payW");
  if (payW) payW.onclick = async () => {
    if (!(await run(() => payToDepositAddress(i.id, left, i.token), t("sentToW"), payW))) return;
    reconciling = true;
    renderPay();
    await reconcileNow();
    await refreshPay();
  };
}

// Re-read the invoice (after asking the reconciler) and celebrate when it settles.
async function refreshPay(): Promise<void> {
  const before = payInv;
  try {
    payInv = await getInvoice(BigInt(payId!));
  } catch {
    return;
  }
  const changed = !before || before.paid !== payInv.paid || before.status !== payInv.status;
  if (changed) reconciling = false;
  if (changed || !reconciling) renderPay();
  if (changed && before && isOpen(before) && !isOpen(payInv)) confetti();
}

// While a pay page is open, check every few seconds for payments from any wallet.
function watchPay(): void {
  window.setInterval(async () => {
    if (!payInv || !isOpen(payInv) || document.hidden) return;
    await reconcileNow();
    await refreshPay();
  }, 12000);
}

// ---------- Receipt page ----------
let rc: { inv: Invoice; issuer: Party | null; payments: Payment[] } | null = null;
let rcErr: string | null = null;

async function loadReceipt(): Promise<void> {
  try {
    const inv = await getInvoice(BigInt(receiptId!));
    const [issuer, payments] = await Promise.all([getProfile(inv.merchant).catch(() => null), paymentsOf([inv])]);
    rc = { inv, issuer, payments };
  } catch (e) {
    console.error(e);
    rcErr = t("notFound");
  }
  render();
}

const partyBlock = (title: string, p: Party | null) => `
  <div class="party">
    <h4>${title}</h4>
    ${p ? `<b>${esc(p.name)}</b>
      <div><span>RFC</span> ${esc(p.rfc)}</div>
      <div><span>${tr("Tax regime", "Régimen fiscal")}</span> ${esc(p.regime)} · ${esc(regimeName(p.regime))}</div>
      <div><span>${tr("ZIP code", "Código postal")}</span> ${esc(p.zip)}</div>` : `<div>—</div>`}
  </div>`;

function renderReceipt(): void {
  const app = $("#app")!;
  if (!rc) {
    app.innerHTML = `<div class="card pay">${axolotl("pay")}<p>${rcErr ?? "…"}</p><a class="btn ghost back" href="./">${t("back")}</a></div>`;
    return;
  }
  const { inv: i, issuer, payments } = rc;
  const dt = (secs: bigint) =>
    new Date(Number(secs) * 1000).toLocaleString(locale(), { dateStyle: "medium", timeStyle: "short" });
  app.innerHTML = `
    <div class="receipt-tools no-print">
      <a class="btn ghost back" href="./">${t("back")}</a>
      <div class="r-actions">
        <input class="r-email" id="mailTo" type="email" placeholder="${tr("client@email.com", "correo@cliente.com")}" value="${esc(getEmail(i.id))}" title="${tr("Saved only in this browser", "Se guarda solo en tu navegador")}" />
        <button class="btn mailbtn" id="mailBtn">✉ ${tr("Send by email", "Enviar por correo")}</button>
        <button class="btn primary" id="printBtn">${tr("Download PDF", "Descargar PDF")}</button>
      </div>
    </div>
    <article class="receipt st-${i.status}">
      <header>
        <div class="r-brand">${axolotl("mini")}<div><b>Concilia</b><small>${t("tagline")}</small></div></div>
        <div class="r-title">
          <h2>${i.paid > 0n ? tr("Payment receipt", "Comprobante de pago") : tr("Payment request", "Aviso de cobro")}</h2>
          <div class="r-folio">${folio(i.id)}</div>
          <span class="badge">${statusName(i.status)}</span>
        </div>
      </header>
      <div class="parties">
        ${partyBlock(tr("Issuer", "Emisor"), issuer)}
        ${partyBlock(tr("Client (receiver)", "Cliente (receptor)"), i.client)}
      </div>
      <table class="r-table">
        <thead><tr><th>${tr("Reference", "Referencia")}</th><th>${tr("Issued", "Emitida")}</th><th>${tr("Due", "Vence")}</th><th>${tr("Amount", "Monto")}</th><th>${tr("Paid", "Pagado")}</th><th>${tr("Balance", "Saldo")}</th></tr></thead>
        <tbody><tr><td>${esc(i.reference)}</td><td>${fmtDate(i.created_at)}</td><td>${fmtDate(i.due_date)}</td><td>${fmt(i.amount, i.unit)}</td><td>${fmt(i.paid, i.unit)}</td><td>${fmt(balanceOf(i), i.unit)}</td></tr></tbody>
      </table>
      <h3>${tr("Payments", "Pagos")}</h3>
      <table class="r-table">
        <thead><tr><th>${tr("Date", "Fecha")}</th><th>${tr("Method", "Método")}</th><th>${tr("Amount", "Monto")}</th><th>${tr("Stellar transaction", "Transacción en Stellar")}</th></tr></thead>
        <tbody>${payments.length ? payments.map((p) => `<tr><td>${dt(p.at)}</td><td>${methodName(p.method)}</td><td>${fmt(p.amount, i.unit)}</td><td class="mono-in">${p.txHash ? `<a href="${txUrl(p.txHash)}" target="_blank" rel="noopener">${p.txHash.slice(0, 10)}…${p.txHash.slice(-6)} ↗</a>` : "—"}</td></tr>`).join("") : `<tr><td colspan="4">${tr("No payments yet", "Sin pagos todavía")}</td></tr>`}</tbody>
      </table>
      <div class="r-total"><span>${tr("Total paid", "Total pagado")}</span><b>${fmt(i.paid, i.unit)}</b></div>
      ${balanceOf(i) > 0n && i.status !== "Cancelled" ? `<div class="r-pay"><span>${tr("Pay the balance here", "Paga el saldo aquí")}</span><a href="${payLink(i.id)}">${payLink(i.id)}</a></div>` : ""}
      <div class="r-verify">
        <h4>${tr("Verify it yourself", "Verifícalo tú mismo")}</h4>
        <div><span>${tr("Contract", "Contrato")}</span> <a class="mono-in" href="${EXPLORER}" target="_blank" rel="noopener">${CONTRACT_ID}</a></div>
        <div><span>${tr("Deposit address", "Dirección de depósito")}</span> <span class="mono-in">${depositAddress(i.id)}</span></div>
        <div><span>${tr("Network", "Red")}</span> Stellar testnet</div>
      </div>
      <p class="r-legal">${tr(
        "Document issued by Concilia from records on the Stellar network. It is not a CFDI and does not replace the invoice stamped by a PAC.",
        "Documento emitido por Concilia con registros de la red Stellar. No es un CFDI ni sustituye a la factura timbrada por un PAC.",
      )}</p>
    </article>`;
  $("#printBtn")!.onclick = () => {
    document.title = `${folio(i.id)} · Concilia`;
    window.print();
  };
  setupMail(i, issuer, payments);
}

// Prepares the PDF and XML right away, so the click can share them at once
// (browsers only allow sharing files straight after a click).
function setupMail(i: Invoice, issuer: Party | null, payments: Payment[]): void {
  const btn = $<HTMLButtonElement>("#mailBtn")!;
  const name = folio(i.id);
  const xml = new File([receiptXml(i, issuer, payments)], `${name}.xml`, { type: "application/xml" });
  let pdf: File | null = null;
  const ready = new Promise<void>((done) => {
    setTimeout(async () => {
      try {
        const el = document.querySelector<HTMLElement>(".receipt")!;
        pdf = new File([await receiptPdf(el)], `${name}.pdf`, { type: "application/pdf" });
      } catch (e) {
        console.error("pdf", e);
      }
      done();
    }, 900); // after the card's entrance animation
  });
  const owed = balanceOf(i) > 0n && i.status !== "Cancelled";
  const subject = `${name} · ${i.reference}${issuer ? ` · ${issuer.name}` : ""}`;
  const body = [
    `${tr("Hi", "Hola")} ${i.client.name},`,
    "",
    owed
      ? tr(`Here is invoice ${name} (${i.reference}) for ${fmt(i.amount, i.unit)}.`, `Te comparto la factura ${name} (${i.reference}) por ${fmt(i.amount, i.unit)}.`)
      : tr(`Here is the payment receipt ${name} (${i.reference}) for ${fmt(i.paid, i.unit)}. Thank you!`, `Te comparto el comprobante de pago ${name} (${i.reference}) por ${fmt(i.paid, i.unit)}. ¡Gracias!`),
    owed ? `${tr("You can pay it from any wallet here", "Puedes pagarla desde cualquier wallet aquí")}: ${payLink(i.id)}` : "",
    `${tr("See it online", "Velo en línea")}: ${receiptUrl(i.id)}`,
    "",
    tr("PDF and XML attached.", "Adjunto el PDF y el XML."),
    "",
    issuer?.name ?? "",
  ].filter((l, n, a) => l !== "" || a[n - 1] !== "").join("\n");

  const download = (f: File) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const toInput = $<HTMLInputElement>("#mailTo")!;
  toInput.onchange = () => {
    const v = toInput.value.trim();
    if (!v || EMAIL_RE.test(v)) setEmail(i.id, v);
  };

  btn.onclick = async () => {
    const to = toInput.value.trim();
    if (to && !EMAIL_RE.test(to)) {
      toInput.focus();
      return toast(`❌ ${tr("That email doesn't look right.", "Ese correo no se ve bien.")}`, 4000);
    }
    setEmail(i.id, to);
    swimAcross();
    if (!pdf) {
      btn.disabled = true;
      toast(tr("Preparing the PDF…", "Preparando el PDF…"));
      await ready;
      btn.disabled = false;
    }
    const files = pdf ? [pdf, xml] : [xml];
    try {
      if (navigator.canShare?.({ files })) {
        // The share menu cannot fill in "To": copy the address to paste it there.
        if (to) {
          navigator.clipboard?.writeText(to).catch(() => {});
          toast(`📋 ${tr("Client email copied: paste it in “To”", "Correo del cliente copiado: pégalo en “Para”")}`, 6000);
        }
        await navigator.share({ files, title: subject, text: body });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      console.warn("share", e);
    }
    // No file sharing here: download both and open the email ready to attach them.
    files.forEach(download);
    toast(tr("Files downloaded: attach them to the email", "Archivos descargados: adjúntalos al correo"), 6000);
    const note = tr("(Attach the PDF and XML that were just downloaded.)", "(Adjunta el PDF y el XML que se acaban de descargar.)");
    setTimeout(() => {
      location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${body}\n\n${note}`)}`;
    }, 600);
  };

  if (location.hash === "#mail") {
    btn.classList.add("pulse");
    btn.scrollIntoView({ block: "center" });
  }
}

// ---------- Public audit ----------
// Reads the chain in the visitor's browser and checks every reconciliation
// against the real deposit behind it. No server, no keys.
let auditRows: Row[] | null = null;
let auditErr: string | null = null;
let auditRange: { oldest: number; latest: number } | null = null;

async function loadAudit(): Promise<void> {
  auditErr = null;
  render();
  try {
    const chain = await readChain((done, total) => {
      const el = $("#auditProgress");
      if (!el) return;
      el.textContent = `${Math.round((done / total) * 100)}%`;
      $<HTMLElement>("#auditBar")?.style.setProperty("--w", `${(done / total) * 100}%`);
    });
    const ids = [...new Set([...chain.deposits, ...chain.recs].map((x) => x.invoice))];
    const tokens = new Map<bigint, string>();
    await Promise.all(ids.map(async (id) => {
      try { tokens.set(id, (await getInvoice(id)).token); } catch { /* unknown invoice: left without a currency */ }
    }));
    auditRows = audit(chain.deposits, chain.recs, (id) => tokens.get(id), chain.oldest);
    auditRange = { oldest: chain.oldest, latest: chain.latest };
  } catch (e) {
    console.error(e);
    auditErr = (e as Error).message;
  }
  render();
}

const CHECKS: Record<Check, [string, string, string]> = {
  ok: ["Verified", "Verificada", "ok"],
  wrong_invoice: ["Credited to another invoice", "Acreditada a otra factura", "bad"],
  wrong_amount: ["Amount differs from the deposit", "Monto distinto al depósito", "bad"],
  wrong_token: ["Deposit was in another currency", "El depósito fue en otra moneda", "bad"],
  no_deposit: ["No real deposit behind it", "Sin depósito real", "bad"],
  unverifiable: ["Deposit older than the RPC history", "Depósito más viejo que el historial", "muted"],
  pending: ["Deposit not reconciled yet", "Depósito sin conciliar", "warn"],
  dust: ["Dust, ignored on purpose", "Polvo, ignorado a propósito", "muted"],
};

function renderAudit(): void {
  const app = $("#app")!;
  const head = `<a class="btn ghost back" href="./">${t("back")}</a>
    <h2>${tr("Public audit", "Auditoría pública")}</h2>
    <p class="audit-intro">${tr(
      "Every reconciliation the operator signs is checked here against the real transfer behind it: the same W… address (invoice), amount and currency. Your browser reads it straight from Stellar; nothing passes through our server.",
      "Aquí se revisa cada conciliación que firma el operador contra la transferencia real que la respalda: la misma dirección W… (factura), el mismo monto y la misma moneda. Tu navegador lo lee directo de Stellar; nada pasa por nuestro servidor.",
    )}</p>`;
  if (!auditRows) {
    app.innerHTML = `<section class="card audit">${head}
      ${auditErr ? `<p class="audit-bad">❌ ${esc(auditErr)}</p><button class="btn primary" id="auditRetry">${tr("Try again", "Intentar de nuevo")}</button>`
        : `<p class="meta">${tr("Reading about a week of ledgers from the public Stellar RPC… the public RPC can take a couple of minutes.", "Leyendo cerca de una semana de ledgers del RPC público de Stellar… el RPC público puede tardar un par de minutos.")} <b id="auditProgress">0%</b></p>
          <div class="bar audit-bar"><i id="auditBar" style="--w:0%"></i></div><div class="skel"></div>`}
    </section>`;
    $("#auditRetry")?.addEventListener("click", () => void loadAudit());
    return;
  }
  const recs = auditRows.filter((r) => r.reconciliation);
  const ok = recs.filter((r) => r.check === "ok").length;
  const bad = auditRows.filter((r) => isProblem(r.check)).length;
  const pending = auditRows.filter((r) => r.check === "pending").length;
  const days = auditRange ? Math.round(((auditRange.latest - auditRange.oldest) * 5.5) / 86400) : 0;
  const link = (hash?: string) => (hash ? `<a href="${txUrl(hash)}" target="_blank" rel="noopener" class="mono-in">${hash.slice(0, 8)}… ↗</a>` : "—");
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const rows = auditRows.map((r) => {
    const [en, es, tone] = CHECKS[r.check];
    const unit = r.deposit ? unitOf(r.deposit.token) : undefined;
    const detail = r.check === "wrong_invoice" && r.deposit ? ` (${tr("deposit was for", "el depósito era de")} #${r.deposit.invoice})`
      : r.check === "wrong_amount" && r.deposit ? ` (${tr("deposit", "depósito")}: ${fmt(r.deposit.amount, unitOf(r.deposit.token))})` : "";
    return `<tr class="a-${tone}">
      <td><span class="a-badge">${tr(en, es)}</span>${esc(detail)}</td>
      <td><a href="?receipt=${r.invoice}">#${r.invoice}</a></td>
      <td>${unit ? fmt(r.amount, unit) : (Number(r.amount) / 1e7).toFixed(2)}</td>
      <td>${link(r.deposit?.tx)}</td>
      <td>${link(r.reconciliation?.tx)}</td>
      <td>${when(r.reconciliation?.at ?? r.deposit?.at)}</td>
    </tr>`;
  }).join("");
  app.innerHTML = `<section class="card audit">${head}
    <div class="audit-sum ${bad ? "has-bad" : ""}">
      <b>${bad ? "⚠️" : "✅"} ${tr(`${ok} of ${recs.length} reconciliations verified`, `${ok} de ${recs.length} conciliaciones verificadas`)}</b>
      <span>${bad === 1 ? tr("1 problem", "1 problema") : tr(`${bad} problems`, `${bad} problemas`)} · ${pending === 1 ? tr("1 deposit pending", "1 depósito pendiente") : tr(`${pending} deposits pending`, `${pending} depósitos pendientes`)}</span>
    </div>
    <div class="audit-scroll"><table class="r-table audit-table">
      <thead><tr><th>${tr("Check", "Revisión")}</th><th>${tr("Invoice", "Factura")}</th><th>${tr("Amount", "Monto")}</th><th>${tr("Real deposit", "Depósito real")}</th><th>${tr("Reconciliation", "Conciliación")}</th><th>${tr("Date", "Fecha")}</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6">${tr("No deposits in the available history.", "No hay depósitos en el historial disponible.")}</td></tr>`}</tbody>
    </table></div>
    <p class="meta audit-note">${tr(
      `History available from Stellar RPC: ledgers ${auditRange?.oldest} to ${auditRange?.latest} (about ${days} days). Older deposits cannot be re-checked here, but their transactions stay on the chain.`,
      `Historial disponible en Stellar RPC: ledgers ${auditRange?.oldest} a ${auditRange?.latest} (unos ${days} días). Los depósitos más viejos no se pueden volver a revisar aquí, pero sus transacciones siguen en la blockchain.`,
    )} ${tr("If a row turns red, the owner can replace the operator key with", "Si una fila sale en rojo, la dueña puede cambiar la llave del operador con")} <code>set_admin</code>.</p>
    <button class="btn ghost sm" id="auditRetry">↻ ${tr("Check again", "Revisar de nuevo")}</button>
  </section>`;
  $("#auditRetry")?.addEventListener("click", () => void loadAudit());
}

// ---------- Start ----------
applyTheme(savedTheme());
setLang(lang);
paintShell();
void restoreWallet().then(() => { paintShell(); render(); void loadProfile(); });
void (auditPage ? loadAudit() : receiptId ? loadReceipt() : payId ? loadPay() : load());
if (payId) watchPay();
else if (receiptId || auditPage) { /* nothing to watch */ }
// Deposits made from other wallets get reconciled when the dashboard opens.
else void reconcileNow().then((r) => { if (r?.reconciled.length) void load(); });
setTimeout(swimAcross, 900);
setupInteractions();
setupGuide();
