import {
  Address, BASE_FEE, Contract, contract, nativeToScVal, rpc, StrKey, TransactionBuilder,
} from "@stellar/stellar-sdk";
import * as freighter from "@stellar/freighter-api";
import { CONTRACT_ID, NETWORK_PASSPHRASE, RPC_URL, TOKEN_ID } from "./config";

export { CONTRACT_ID, RPC_URL };
export const NETWORK = NETWORK_PASSPHRASE;
export const UNIT = "XLM";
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
}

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
  const v = unwrap((await c.get_invoice({ invoice_id: BigInt(id) })).result);
  return {
    id: BigInt(v.id),
    merchant: String(v.merchant),
    amount: BigInt(v.amount),
    paid: BigInt(v.paid),
    reference: String(v.reference),
    due_date: BigInt(v.due_date),
    created_at: BigInt(v.created_at),
    status: statusOf(v.status),
  };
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

export const createInvoice = (amount: bigint, reference: string, dueDate: bigint) =>
  send("create_invoice", { merchant: wallet, amount, reference, due_date: dueDate });
export const payInvoice = (id: bigint, amount: bigint) =>
  send("pay", { payer: wallet, invoice_id: id, amount });
export const cancelInvoice = (id: bigint) => send("cancel", { invoice_id: id });

// Pays like any outside wallet would: a plain token transfer to the invoice's
// own W... address. The contract is not called; the reconciler picks it up.
export async function payToDepositAddress(id: bigint, amount: bigint): Promise<void> {
  if (!wallet) throw new Error("no wallet");
  const server = new rpc.Server(RPC_URL);
  const account = await server.getAccount(wallet);
  const op = new Contract(TOKEN_ID).call(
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
export function toUnits(str: string): bigint {
  const [w = "0", f = ""] = str.trim().replace(",", ".").split(".");
  if (!/^\d*$/.test(w) || !/^\d*$/.test(f)) throw new Error("bad amount");
  const d = Number(DECIMALS);
  return BigInt(w || "0") * 10n ** DECIMALS + BigInt((f + "0".repeat(d)).slice(0, d));
}
