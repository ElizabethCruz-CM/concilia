import {
  Address, Asset, BASE_FEE, Contract, contract, Horizon, nativeToScVal, Operation, rpc, scValToNative, StrKey,
  TransactionBuilder, xdr,
} from "@stellar/stellar-sdk";
import * as freighter from "@stellar/freighter-api";
import { CONTRACT_ID, NETWORK_PASSPHRASE, RPC_URL, TOKEN_ID, USDC_ID, USDC_ISSUER } from "./config";

export { CONTRACT_ID, RPC_URL };
export const NETWORK = NETWORK_PASSPHRASE;
export const UNIT = "XLM";
export type Currency = "USDC" | "XLM";
export const TOKENS: Record<Currency, string> = { USDC: USDC_ID, XLM: TOKEN_ID };
export const unitOf = (token: string): Currency => (token === USDC_ID ? "USDC" : "XLM");
const HORIZON = "https://horizon-testnet.stellar.org";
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
  client: Party;
  token: string;
  unit: Currency;
}

// Fiscal data as a CFDI 4.0 needs it (emisor or receptor).
export interface Party {
  name: string;
  rfc: string;
  regime: string; // SAT catalog code, e.g. "601"
  zip: string; // fiscal address postal code
}
export type Profile = Party;

export type PayMethod = "Direct" | "Deposit";

export interface Payment {
  invoice: bigint;
  amount: bigint;
  at: bigint;
  method: PayMethod;
  txHash?: string;
}

// RFC: 3 (company) or 4 (person) letters, 6 digits, 3 alphanumerics.
export const RFC_RE = /^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/;
export const RFC_PUBLIC = "XAXX010101000";
export const RFC_FOREIGN = "XEXX010101000";
export const ZIP_RE = /^\d{5}$/;

// SAT tax regimes (c_RegimenFiscal) most small businesses use.
export const REGIMES: [string, string][] = [
  ["601", "General de Ley Personas Morales"],
  ["603", "Personas Morales con Fines no Lucrativos"],
  ["605", "Sueldos y Salarios e Ingresos Asimilados a Salarios"],
  ["606", "Arrendamiento"],
  ["612", "Personas Físicas con Actividades Empresariales y Profesionales"],
  ["616", "Sin obligaciones fiscales"],
  ["621", "Incorporación Fiscal"],
  ["625", "Actividades Empresariales con ingresos a través de Plataformas Tecnológicas"],
  ["626", "Régimen Simplificado de Confianza"],
];
export const regimeName = (code: string) => REGIMES.find(([c]) => c === code)?.[1] ?? code;

export const validParty = (p: Party) =>
  p.name.trim().length > 0 && RFC_RE.test(p.rfc) && /^\d{3}$/.test(p.regime) && ZIP_RE.test(p.zip);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const partyOf = (v: any): Party => ({
  name: String(v?.name ?? ""),
  rfc: String(v?.rfc ?? ""),
  regime: String(v?.regime ?? ""),
  zip: String(v?.zip ?? ""),
});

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
  const [r, t] = await Promise.all([
    c.get_invoice({ invoice_id: BigInt(id) }),
    c.get_invoice_token ? c.get_invoice_token({ invoice_id: BigInt(id) }) : null,
  ]);
  const v = unwrap(r.result);
  const token = t ? String(unwrap(t.result)) : TOKEN_ID;
  return {
    id: BigInt(v.id),
    merchant: String(v.merchant),
    amount: BigInt(v.amount),
    paid: BigInt(v.paid),
    reference: String(v.reference),
    due_date: BigInt(v.due_date),
    created_at: BigInt(v.created_at),
    status: statusOf(v.status),
    client: partyOf(v.client),
    token,
    unit: unitOf(token),
  };
}

const profiles = new Map<string, Profile | null>();

export async function getProfile(merchant: string, fresh = false): Promise<Profile | null> {
  if (!fresh && profiles.has(merchant)) return profiles.get(merchant)!;
  const c = await readClient();
  const v = (await c.get_profile({ merchant })).result;
  const p = v ? partyOf(v) : null;
  profiles.set(merchant, p);
  return p;
}

export async function setProfile(profile: Party): Promise<void> {
  await send("set_profile", { merchant: wallet, profile });
  profiles.set(wallet!, profile);
}

export async function getPayments(id: bigint): Promise<Payment[]> {
  const c = await readClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const list: any[] = (await c.get_payments({ invoice_id: id })).result ?? [];
  return list.map((p) => ({
    invoice: id,
    amount: BigInt(p.amount),
    at: BigInt(p.at),
    method: (typeof p.method === "string" ? p.method : p.method?.tag) as PayMethod,
  }));
}

// Finds the transaction of each payment from the contract's InvoicePaid events
// (best effort: the RPC keeps about a week of events). Payments of an invoice
// and its InvoicePaid events are in the same order.
export async function attachTxHashes(payments: Payment[], sinceSecs: number): Promise<void> {
  if (!payments.length) return;
  const server = new rpc.Server(RPC_URL);
  const latest = (await server.getLatestLedger()).sequence;
  const back = Math.ceil((Date.now() / 1000 - sinceSecs) / 5) + 200;
  const window = 5_000;
  const topics = [[xdr.ScVal.scvSymbol("invoice_paid").toXDR("base64"), "*"]];
  const filters: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [CONTRACT_ID], topics }];
  const hashes = new Map<string, string[]>();
  const keep = (events: rpc.Api.EventResponse[]) => {
    for (const ev of events) {
      const id = String(scValToNative(ev.topic[1]));
      if (!hashes.has(id)) hashes.set(id, []);
      hashes.get(id)!.push(ev.txHash);
    }
  };
  // Windows older than the RPC's history fail; skip them and keep going.
  for (let start = Math.max(1, latest - Math.min(back, 120_000)); start <= latest; start += window) {
    try {
      let res = await server.getEvents({ startLedger: start, endLedger: Math.min(start + window, latest + 1), filters, limit: 100 });
      keep(res.events);
      while (res.events.length === 100) {
        res = await server.getEvents({ cursor: res.cursor, filters, limit: 100 });
        keep(res.events);
      }
    } catch (e) {
      console.warn("tx lookup", start, e);
    }
  }
  const seen = new Map<string, number>();
  for (const p of payments) {
    const id = p.invoice.toString();
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    p.txHash = hashes.get(id)?.[n];
  }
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

export const createInvoice = (amount: bigint, reference: string, dueDate: bigint, client: Party, unit: Currency) =>
  send("create_invoice", { merchant: wallet, amount, reference, due_date: dueDate, client, token: TOKENS[unit] });
export const payInvoice = (id: bigint, amount: bigint) =>
  send("pay", { payer: wallet, invoice_id: id, amount });
export const cancelInvoice = (id: bigint) => send("cancel", { invoice_id: id });

// Pays like any outside wallet would: a plain token transfer to the invoice's
// own W... address. The contract is not called; the reconciler picks it up.
export async function payToDepositAddress(id: bigint, amount: bigint, token = TOKEN_ID): Promise<void> {
  if (!wallet) throw new Error("no wallet");
  const server = new rpc.Server(RPC_URL);
  const account = await server.getAccount(wallet);
  const op = new Contract(token).call(
    "transfer",
    new Address(wallet).toScVal(),
    Address.fromString(depositAddress(id)).toScVal(),
    nativeToScVal(amount, { type: "i128" }),
  );
  const built = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK })
    .addOperation(op)
    .setTimeout(120)
    .build();
  const prepared = await server.prepareTransaction(built);
  const { signedTxXdr } = await signTransaction(prepared.toXDR());
  const sent = await server.sendTransaction(TransactionBuilder.fromXDR(signedTxXdr, NETWORK));
  if (sent.status === "ERROR") throw new Error("transaction rejected");
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== "SUCCESS") throw new Error(`transaction ${done.status}`);
}

export interface ReconcileResult {
  reconciled: { invoice: string; amount: string }[];
  pending: number;
}

// Asks the reconciler to process deposits that arrived at W... addresses.
// Best effort: returns null where the reconciler is not available (local dev).
export async function reconcileNow(): Promise<ReconcileResult | null> {
  try {
    const r = await fetch("/api/reconcile", { method: "POST" });
    if (!r.ok) return null;
    return (await r.json()) as ReconcileResult;
  } catch {
    return null;
  }
}

// ---------- USDC (a classic Stellar asset: accounts need a trustline) ----------
const usdcAsset = () => new Asset("USDC", USDC_ISSUER);

export interface UsdcState { trust: boolean; balance: bigint }

export async function usdcState(account = wallet): Promise<UsdcState> {
  if (!account) return { trust: false, balance: 0n };
  const r = await fetch(`${HORIZON}/accounts/${account}`);
  if (!r.ok) return { trust: false, balance: 0n };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const b = ((await r.json()).balances as any[]).find((x) => x.asset_code === "USDC" && x.asset_issuer === USDC_ISSUER);
  return b ? { trust: true, balance: toUnits(String(b.balance)) } : { trust: false, balance: 0n };
}

async function submitClassic(ops: xdr.Operation[]): Promise<void> {
  const horizon = new Horizon.Server(HORIZON);
  const account = await horizon.loadAccount(wallet!);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK });
  ops.forEach((op) => tx.addOperation(op));
  const { signedTxXdr } = await signTransaction(tx.setTimeout(120).build().toXDR());
  await horizon.submitTransaction(TransactionBuilder.fromXDR(signedTxXdr, NETWORK));
}

// Lets the wallet hold USDC (a one-time "trustline" the network asks for).
export const enableUsdc = () => submitClassic([Operation.changeTrust({ asset: usdcAsset() })]);

// Test USDC: swaps test XLM for USDC on the testnet exchange.
export async function getTestUsdc(usdc = "10"): Promise<void> {
  const state = await usdcState();
  const ops: xdr.Operation[] = state.trust ? [] : [Operation.changeTrust({ asset: usdcAsset() })];
  const r = await fetch(`${HORIZON}/paths/strict-receive?source_assets=native&destination_asset_type=credit_alphanum4&destination_asset_code=USDC&destination_asset_issuer=${USDC_ISSUER}&destination_amount=${usdc}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const path = r.ok ? ((await r.json())._embedded?.records?.[0] as any) : null;
  if (!path) throw new Error("NO_USDC_MARKET");
  const sendMax = (Number(path.source_amount) * 1.05).toFixed(7);
  ops.push(Operation.pathPaymentStrictReceive({
    sendAsset: Asset.native(), sendMax, destination: wallet!, destAsset: usdcAsset(), destAmount: usdc,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    path: (path.path as any[]).map((a) => (a.asset_type === "native" ? Asset.native() : new Asset(a.asset_code, a.asset_issuer))),
  }));
  await submitClassic(ops);
}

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
// Accepts "1250.5", "1,250.50" (comma as thousands) and "1250,5" (comma as decimal).
export function toUnits(str: string): bigint {
  let v = str.trim().replace(/\s/g, "");
  if (v.includes(".")) v = v.replace(/,(?=\d{3}(\D|$))/g, "");
  else if (/^\d{1,3}(,\d{3})+$/.test(v)) v = v.replace(/,/g, "");
  else v = v.replace(",", ".");
  const parts = v.split(".");
  if (parts.length > 2) throw new Error("bad amount");
  const [w = "0", f = ""] = parts;
  if (!/^\d*$/.test(w) || !/^\d*$/.test(f) || f.length > Number(DECIMALS) || !(w + f)) throw new Error("bad amount");
  const d = Number(DECIMALS);
  return BigInt(w || "0") * 10n ** DECIMALS + BigInt((f + "0".repeat(d)).slice(0, d));
}
