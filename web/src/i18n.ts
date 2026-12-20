export type Lang = "en" | "es";

const en = {
  tagline: "Invoices that reconcile themselves",
  connect: "Sign in with wallet",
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
  needWallet: "Connect your wallet first.",
  noFreighter: "Install the Varial (Freighter) wallet extension and set it to Testnet.",
  sending: "Confirm in your wallet…",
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
  payOther: "Send from any Stellar wallet to this invoice's own address:",
  or: "or",
  payAnyWallet: "Pay to this address",
  autoNote: "Concilia detects the payment and marks the invoice by itself.",
  reconciling: "Payment received at the invoice address. Reconciling…",
  sentToW: "Sent to the invoice's own address ✨",
  payDone: "This invoice is settled. Thank you!",
  back: "← My invoices",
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
  connect: "Iniciar sesión con wallet",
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
  needWallet: "Primero conecta tu wallet.",
  noFreighter: "Instala la extensión de la wallet Varial (Freighter) y ponla en Testnet.",
  sending: "Confirma en tu wallet…",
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
  payOther: "Envía desde cualquier wallet de Stellar a la dirección propia de esta factura:",
  or: "o",
  payAnyWallet: "Pagar a esta dirección",
  autoNote: "Concilia detecta el pago y marca la factura solita.",
  reconciling: "Llegó un pago a la dirección de la factura. Conciliando…",
  sentToW: "Enviado a la dirección propia de la factura ✨",
  payDone: "Esta factura ya está liquidada. ¡Gracias!",
  back: "← Mis facturas",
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
