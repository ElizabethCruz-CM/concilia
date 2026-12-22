// Public auditor. Anyone can open ?audit and check, straight from the chain,
// that every reconciliation the operator signed matches a real deposit: same
// invoice (the W... address it was sent to), same amount, same currency.
// It trusts no server: it reads the token transfers and the contract events
// from Stellar RPC in the visitor's browser and recomputes the references.
import { hash, rpc, scValToNative, xdr, Address } from "@stellar/stellar-sdk";
import { CONTRACT_ID, RPC_URL, TOKEN_ID, USDC_ID } from "./config";

/** A token transfer that landed on an invoice's W... address. */
export interface Deposit { ref: string; invoice: bigint; amount: bigint; token: string; tx: string; ledger: number; at: string }
/** A `deposit_reconciled` event emitted by the contract. */
export interface Reconciliation { ref: string; invoice: bigint; amount: bigint; tx: string; ledger: number; at: string }

export type Check =
  | "ok" // matches a real deposit on the same invoice, amount and currency
  | "wrong_invoice" // the deposit went to another invoice's address
  | "wrong_amount" // the amount differs from the deposit
  | "wrong_token" // the deposit was in another currency
  | "no_deposit" // no transfer has this reference
  | "unverifiable" // the deposit may be older than the RPC history
  | "pending" // deposit not reconciled yet
  | "dust"; // deposit below the reconciler's minimum, ignored on purpose

export interface Row { check: Check; invoice: bigint; amount: bigint; deposit?: Deposit; reconciliation?: Reconciliation }

// Same limits as api/reconcile.ts.
export const MIN_DEPOSIT = 100_000n;
const RECONCILER_LOOKBACK = 17_280 * 2;
const WINDOW = 5_000;

const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
/** The reference the reconciler uses for a deposit: sha256 of the event id (same bytes as api/reconcile.ts). */
export const refOf = (eventId: string): string => hex(hash(new TextEncoder().encode(eventId) as never));

/**
 * Matches reconciliations with deposits. Pure, so it is unit-tested.
 * `tokenOf` gives the currency (asset contract) of an invoice.
 */
export function audit(deposits: Deposit[], recs: Reconciliation[], tokenOf: (invoice: bigint) => string | undefined, oldestLedger: number): Row[] {
  const byRef = new Map(deposits.map((d) => [d.ref, d]));
  const used = new Set<string>();
  const rows: Row[] = recs.map((r) => {
    const d = byRef.get(r.ref);
    if (!d) {
      // The reconciler looks back about two days, so a deposit can be older than what the RPC still keeps.
      const check: Check = r.ledger - oldestLedger < RECONCILER_LOOKBACK ? "unverifiable" : "no_deposit";
      return { check, invoice: r.invoice, amount: r.amount, reconciliation: r };
    }
    used.add(d.ref);
    const check: Check =
      d.invoice !== r.invoice ? "wrong_invoice"
      : d.amount !== r.amount ? "wrong_amount"
      : tokenOf(r.invoice) !== undefined && tokenOf(r.invoice) !== d.token ? "wrong_token"
      : "ok";
    return { check, invoice: r.invoice, amount: r.amount, deposit: d, reconciliation: r };
  });
  for (const d of deposits) {
    if (used.has(d.ref)) continue;
    rows.push({ check: d.amount < MIN_DEPOSIT ? "dust" : "pending", invoice: d.invoice, amount: d.amount, deposit: d });
  }
  // Problems first, then newest first.
  const rank: Record<Check, number> = { no_deposit: 0, wrong_invoice: 0, wrong_amount: 0, wrong_token: 0, unverifiable: 1, pending: 2, ok: 3, dust: 4 };
  const ledgerOf = (r: Row) => r.reconciliation?.ledger ?? r.deposit?.ledger ?? 0;
  return rows.sort((a, b) => rank[a.check] - rank[b.check] || ledgerOf(b) - ledgerOf(a));
}

export const isProblem = (c: Check) => c === "no_deposit" || c === "wrong_invoice" || c === "wrong_amount" || c === "wrong_token";

/** Reads every deposit and reconciliation the RPC still has. */
export async function readChain(onProgress?: (done: number, total: number) => void): Promise<{ deposits: Deposit[]; recs: Reconciliation[]; oldest: number; latest: number }> {
  const server = new rpc.Server(RPC_URL);
  const health = await server.getHealth();
  const latest = health.latestLedger;
  const oldest = health.oldestLedger;
  const filters: rpc.Api.EventFilter[] = [
    {
      type: "contract",
      contractIds: [TOKEN_ID, USDC_ID],
      topics: [[xdr.ScVal.scvSymbol("transfer").toXDR("base64"), "*", new Address(CONTRACT_ID).toScVal().toXDR("base64"), "*"]],
    },
    { type: "contract", contractIds: [CONTRACT_ID], topics: [[xdr.ScVal.scvSymbol("deposit_reconciled").toXDR("base64"), "*"]] },
  ];
  const deposits: Deposit[] = [];
  const recs: Reconciliation[] = [];
  const seen = new Set<string>();
  const take = (events: rpc.Api.EventResponse[]) => {
    for (const ev of events) {
      if (seen.has(ev.id)) continue;
      seen.add(ev.id);
      const data = scValToNative(ev.value);
      const emitter = ev.contractId?.contractId() ?? "";
      if (emitter === CONTRACT_ID) {
        recs.push({
          ref: hex(data.payment_ref),
          invoice: BigInt(scValToNative(ev.topic[1])),
          amount: BigInt(data.amount),
          tx: ev.txHash, ledger: ev.ledger, at: ev.ledgerClosedAt,
        });
      } else if (data && typeof data === "object" && data.to_muxed_id !== undefined) {
        deposits.push({ ref: refOf(ev.id), invoice: BigInt(data.to_muxed_id), amount: BigInt(data.amount), token: emitter, tx: ev.txHash, ledger: ev.ledger, at: ev.ledgerClosedAt });
      }
    }
  };
  // The oldest ledger keeps moving while we read, so start a little later and,
  // if the RPC says a window is out of its range, retry from the range it gives.
  let first = oldest + 100;
  // The public RPC answers "processing limit" when busy: wait and try again.
  const ask = async (req: rpc.Server.GetEventsRequest): Promise<rpc.Api.GetEventsResponse> => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await server.getEvents(req);
      } catch (e) {
        if (attempt >= 4 || !/limit|429|timeout/i.test((e as Error).message ?? "")) throw e;
        await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
      }
    }
  };
  const scan = async (start: number): Promise<void> => {
    const end = Math.min(start + WINDOW, latest + 1);
    if (start >= end) return;
    try {
      let res = await ask({ startLedger: start, endLedger: end, filters, limit: 100 });
      take(res.events);
      while (res.events.length === 100) {
        res = await ask({ cursor: res.cursor, filters, limit: 100 });
        take(res.events);
      }
    } catch (e) {
      const range = /range:\s*(\d+)\s*-\s*(\d+)/.exec((e as Error).message ?? String(e));
      const lo = range ? Number(range[1]) : NaN;
      if (!(lo > start)) throw e;
      first = Math.max(first, lo);
      await scan(lo + 10);
    }
  };
  const windows: number[] = [];
  for (let s = first; s <= latest; s += WINDOW) windows.push(s);
  // One window at a time keeps the public RPC happy.
  for (let i = 0; i < windows.length; i++) {
    await scan(windows[i]);
    onProgress?.(i + 1, windows.length);
  }
  return { deposits, recs, oldest: first, latest };
}
