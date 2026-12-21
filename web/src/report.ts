// Reconciliation report (.xlsx) and the printable payment receipt.
import writeXlsxFile, { type Cell, type Row } from "write-excel-file/browser";
import { lang, locale } from "./i18n";
import {
  attachTxHashes, CONTRACT_ID, DECIMALS, depositAddress, getPayments, getProfile, type Invoice,
  type Party, type Payment, regimeName, type Currency,
} from "./stellar";

export const tr = (en: string, es: string) => (lang === "es" ? es : en);
export const folio = (id: bigint) => `CONC-${String(id).padStart(6, "0")}`;
export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
const units = (v: bigint) => Number(v) / 10 ** Number(DECIMALS);
// Excel has no time zones: write the local wall-clock time.
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000);
const dateOf = (secs: bigint) => (Number(secs) ? local(new Date(Number(secs) * 1000)) : null);
export const receiptUrl = (id: bigint) => `${location.origin}${location.pathname}?receipt=${id}`;

export function statusName(s: Invoice["status"]): string {
  const es = { Pending: "Pendiente", Partial: "Parcial", Paid: "Pagada", Overpaid: "Sobrepagada", Cancelled: "Cancelada" };
  return lang === "es" ? es[s] : s;
}
export const methodName = (m: Payment["method"]) =>
  m === "Direct" ? tr("Direct payment", "Pago directo") : tr("Deposit to W… address", "Depósito a dirección W…");

export function daysLate(i: Invoice): number {
  const open = i.status === "Pending" || i.status === "Partial";
  const due = Number(i.due_date);
  if (!open || !due) return 0;
  return Math.max(0, Math.floor((Date.now() / 1000 - due) / 86400));
}

// Payments of many invoices, with their transaction hashes when still findable.
export async function paymentsOf(list: Invoice[]): Promise<Payment[]> {
  const all: Payment[] = [];
  for (let n = 0; n < list.length; n += 6) {
    const chunk = await Promise.all(list.slice(n, n + 6).map((i) => getPayments(i.id).catch(() => [])));
    chunk.forEach((p) => all.push(...p));
  }
  const oldest = Math.min(...list.map((i) => Number(i.created_at) || Date.now() / 1000));
  await attachTxHashes(all, oldest);
  return all;
}

// ---------- Excel ----------
const PINK = "#ff0080";
const head = (value: string): Cell => ({
  value, fontWeight: "bold", textColor: "#ffffff", backgroundColor: PINK, align: "center", alignVertical: "center", wrap: true, height: 30,
});
const money = (v: bigint): Cell => ({ type: Number, value: units(v), format: "#,##0.00" });
const when = (secs: bigint, time = false): Cell => {
  const d = dateOf(secs);
  return d ? { type: Date, value: d, format: time ? "yyyy-mm-dd hh:mm" : "yyyy-mm-dd" } : { value: "—" };
};
const link = (url: string, text: string): Cell => ({
  type: "Formula", value: `HYPERLINK("${url}","${text.replace(/"/g, "'")}")`, textColor: "#0066cc",
});

export async function exportXlsx(list: Invoice[]): Promise<void> {
  const payments = await paymentsOf(list);
  const byId = new Map(list.map((i) => [i.id.toString(), i]));
  const issuers = new Map<string, Party | null>();
  for (const m of new Set(list.map((i) => i.merchant))) issuers.set(m, await getProfile(m).catch(() => null));

  const invoices: Row[] = [
    [
      "Folio", tr("Reference", "Referencia"), tr("Status", "Estado"),
      tr("Issuer", "Emisor"), tr("Issuer RFC", "RFC emisor"), tr("Issuer tax regime", "Régimen emisor"),
      tr("Client", "Cliente (receptor)"), tr("Client RFC", "RFC receptor"), tr("Client tax regime", "Régimen receptor"),
      tr("Client ZIP", "CP receptor"), tr("Amount", "Monto"), tr("Paid", "Pagado"), tr("Balance", "Saldo"),
      tr("Currency", "Moneda"), tr("Payments", "Pagos"), tr("Created", "Creada"), tr("Due", "Vence"),
      tr("Days overdue", "Días de atraso"), tr("Deposit address (W…)", "Dirección de depósito (W…)"),
      tr("Receipt", "Comprobante"),
    ].map(head),
    ...list.map((i): Row => {
      const e = issuers.get(i.merchant);
      const late = daysLate(i);
      return [
        { value: folio(i.id), fontWeight: "bold" },
        i.reference,
        { value: statusName(i.status), textColor: i.status === "Paid" ? "#3d7a00" : i.status === "Cancelled" ? "#888888" : "#b35c00" },
        e?.name ?? "—",
        e?.rfc ?? "—",
        e ? `${e.regime} · ${regimeName(e.regime)}` : "—",
        i.client.name,
        i.client.rfc,
        `${i.client.regime} · ${regimeName(i.client.regime)}`,
        i.client.zip,
        money(i.amount),
        money(i.paid),
        money(i.amount > i.paid && i.status !== "Cancelled" ? i.amount - i.paid : 0n),
        i.unit,
        { type: Number, value: payments.filter((p) => p.invoice === i.id).length },
        when(i.created_at),
        when(i.due_date),
        late ? { type: Number, value: late, textColor: "#cc0000", fontWeight: "bold" } : { type: Number, value: 0 },
        depositAddress(i.id),
        i.paid > 0n ? link(receiptUrl(i.id), tr("View receipt", "Ver comprobante")) : { value: "—" },
      ];
    }),
  ];

  const pays: Row[] = [
    [
      "Folio", tr("Reference", "Referencia"), tr("Client", "Cliente"), tr("Client RFC", "RFC receptor"),
      tr("Date and time", "Fecha y hora"), tr("Method", "Método"), tr("Amount", "Monto"), tr("Currency", "Moneda"),
      tr("Transaction", "Transacción"), tr("Verify", "Verificar"),
    ].map(head),
    ...payments.map((p): Row => {
      const i = byId.get(p.invoice.toString())!;
      return [
        { value: folio(p.invoice), fontWeight: "bold" },
        i.reference,
        i.client.name,
        i.client.rfc,
        when(p.at, true),
        methodName(p.method),
        money(p.amount),
        i.unit,
        p.txHash ?? tr("(older than the RPC history)", "(fuera del historial del RPC)"),
        p.txHash ? link(txUrl(p.txHash), "Stellar Expert ↗") : { value: "—" },
      ];
    }),
  ];

  const live = list.filter((i) => i.status !== "Cancelled");
  const units: Currency[] = (["USDC", "XLM"] as Currency[]).filter((u) => live.some((i) => i.unit === u));
  const total = (u: Currency, f: (i: Invoice) => bigint) => live.filter((i) => i.unit === u).reduce((a, i) => a + f(i), 0n);
  const perUnit = (name: string, f: (i: Invoice) => bigint): Row[] =>
    units.map((u) => [label(`${name} (${u})`), money(total(u, f))]);
  const label = (v: string): Cell => ({ value: v, fontWeight: "bold" });
  const summary: Row[] = [
    [{ value: tr("Concilia · Reconciliation report", "Concilia · Reporte de conciliación"), fontWeight: "bold", fontSize: 16, textColor: PINK, columnSpan: 2 }, null],
    [label(tr("Generated", "Generado")), { type: Date, value: local(new Date()), format: "yyyy-mm-dd hh:mm" }],
    [label(tr("Network", "Red")), "Stellar testnet"],
    [label(tr("Contract", "Contrato")), CONTRACT_ID],
    [],
    ...perUnit(tr("Billed", "Facturado"), (i) => i.amount),
    ...perUnit(tr("Collected", "Cobrado"), (i) => i.paid),
    ...perUnit(tr("Outstanding", "Por cobrar"), (i) => (i.amount > i.paid ? i.amount - i.paid : 0n)),
    [label(tr("Invoices", "Facturas")), { type: Number, value: list.length }],
    [label(tr("Paid", "Pagadas")), { type: Number, value: list.filter((i) => i.status === "Paid" || i.status === "Overpaid").length }],
    [label(tr("Overdue", "Vencidas")), { type: Number, value: list.filter((i) => daysLate(i) > 0).length }],
    [label(tr("Payments by deposit (auto-reconciled)", "Pagos por depósito (conciliados solos)")), { type: Number, value: payments.filter((p) => p.method === "Deposit").length }],
    [label(tr("Direct payments", "Pagos directos")), { type: Number, value: payments.filter((p) => p.method === "Direct").length }],
    [],
    [{ value: tr(
      "Payment record from a Stellar smart contract. It is not a CFDI and does not replace the invoice stamped by a PAC.",
      "Registro de pagos de un contrato inteligente en Stellar. No es un CFDI ni sustituye a la factura timbrada por un PAC.",
    ), textColor: "#666666", columnSpan: 2, wrap: true, height: 32 }, null],
  ];

  const w = (...widths: number[]) => widths.map((width) => ({ width }));
  const file = await writeXlsxFile([
    { sheet: tr("Summary", "Resumen"), data: summary, columns: w(42, 60) },
    { sheet: tr("Invoices", "Facturas"), data: invoices, stickyRowsCount: 1, columns: w(14, 18, 12, 24, 16, 30, 24, 16, 30, 11, 13, 13, 13, 9, 8, 12, 12, 10, 60, 18) },
    { sheet: tr("Payments", "Pagos"), data: pays, stickyRowsCount: 1, columns: w(14, 18, 24, 16, 17, 26, 13, 9, 66, 18) },
  ]).toBlob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = `concilia-${tr("reconciliation", "conciliacion")}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export { locale };

// ---------- Files to send: PDF and XML ----------
const xa = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (v: bigint) => units(v).toFixed(2);
const iso = (secs: bigint) => (Number(secs) ? new Date(Number(secs) * 1000).toISOString().slice(0, 19) : "");
const partyXml = (tag: string, p: Party | null) =>
  p ? `  <concilia:${tag} Rfc="${xa(p.rfc)}" Nombre="${xa(p.name)}" RegimenFiscal="${xa(p.regime)}" CodigoPostal="${xa(p.zip)}"/>` : "";

// Concilia's own payment record. Field names follow the SAT's so an accounting
// system can map them, but it is not a CFDI: it has no SAT stamp.
export function receiptXml(i: Invoice, issuer: Party | null, payments: Payment[]): string {
  const balance = i.amount > i.paid && i.status !== "Cancelled" ? i.amount - i.paid : 0n;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Registro de pago de Concilia. NO es un CFDI ni sustituye a la factura timbrada por un PAC. -->
<concilia:Comprobante xmlns:concilia="https://concilia-kappa.vercel.app/xml/v1" Version="1.0" Folio="${folio(i.id)}" Referencia="${xa(i.reference)}" Estado="${i.status}" Fecha="${iso(i.created_at)}" Vence="${iso(i.due_date)}" Moneda="${i.unit}" Total="${num(i.amount)}" Pagado="${num(i.paid)}" Saldo="${num(balance)}">
${partyXml("Emisor", issuer)}
${partyXml("Receptor", i.client)}
${payments.length ? `  <concilia:Pagos>
${payments.map((p) => `    <concilia:Pago Fecha="${iso(p.at)}" Metodo="${p.method === "Direct" ? "PagoDirecto" : "DepositoDireccionW"}" Monto="${num(p.amount)}"${p.txHash ? ` Transaccion="${p.txHash}"` : ""}/>`).join("\n")}
  </concilia:Pagos>` : "  <concilia:Pagos/>"}
  <concilia:Verificacion Red="stellar:testnet" Contrato="${CONTRACT_ID}" DireccionDeposito="${depositAddress(i.id)}" Url="${xa(receiptUrl(i.id))}"/>
</concilia:Comprobante>
`;
}

// Renders the on-screen receipt into an A4 PDF.
export async function receiptPdf(el: HTMLElement): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 10;
  const w = 210 - margin * 2;
  const pageH = 297 - margin * 2;
  const h = (canvas.height * w) / canvas.width;
  const img = canvas.toDataURL("image/jpeg", 0.92);
  for (let y = 0; y < h; y += pageH) {
    if (y) pdf.addPage();
    pdf.addImage(img, "JPEG", margin, margin - y, w, h);
  }
  return pdf.output("blob");
}
