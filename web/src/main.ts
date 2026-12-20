import "./style.css";
import { axolotl, swimAcross } from "./axolotl";
import { setupInteractions } from "./interactions";
import { csvHead, lang, locale, setLang, t, type Lang } from "./i18n";
import {
  cancelInvoice, connectWallet, createInvoice, DECIMALS, depositAddress, EXPLORER, fundWithFriendbot,
  getInvoice, hasFreighter, type Invoice, listInvoices, payInvoice, payToDepositAddress, reconcileNow,
  restoreWallet, toUnits, UNIT, wallet,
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
    swimAcross();
  } catch {
    prompt("", text);
  }
}

// Confetti in the four colors.
function confetti(): void {
  const colors = ["#ff0080", "#ffc72c", "#0066cc", "#9ade1e"];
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
    swimAcross();
  };
});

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

// Re-rendering replaces the page, so keep whatever the user is typing.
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
  const formState = saveForm();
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
        <div class="axo-turn"><div class="axo-flip">${axolotl("hero")}</div></div>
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
  restoreForm(formState);

  const isMoney = [true, true, true, false];
  [...totals.map(unitsToNumber), list.length].forEach((v, n) => {
    const el = app.querySelector<HTMLElement>(`[data-stat="${n}"]`)!;
    el.dataset.v = String(lastStats[n] ?? 0);
    countUp(el, v, isMoney[n]);
    lastStats[n] = v;
  });

  $<HTMLFormElement>("#new")!.onsubmit = onCreate;
  $("#refresh")!.onclick = () => { swimAcross(); void load(); };
  $("#export")!.onclick = () => { swimAcross(); exportCsv(list); };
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
let reconciling = false;
const isOpen = (i: Invoice) => i.status === "Pending" || i.status === "Partial";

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
      ${reconciling ? `<div class="reconciling">${t("reconciling")}</div>` : ""}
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
  const payW = $<HTMLButtonElement>("#payW");
  if (payW) payW.onclick = async () => {
    if (!(await run(() => payToDepositAddress(i.id, left), t("sentToW"), payW))) return;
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

// ---------- Start ----------
setLang(lang);
paintShell();
void restoreWallet().then(() => { paintShell(); render(); });
void (payId ? loadPay() : load());
if (payId) watchPay();
// Deposits made from other wallets get reconciled when the dashboard opens.
else void reconcileNow().then((r) => { if (r?.reconciled.length) void load(); });
setTimeout(swimAcross, 900);
setupInteractions();
