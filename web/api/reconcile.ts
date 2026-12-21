// Concilia reconciler (Vercel function).
// Finds token transfers that landed on an invoice's W... address (muxed contract
// address, CAP-84) and calls `reconcile` so the invoice is marked and the money
// forwarded to the merchant. Safe to call any time: every deposit has a unique
// reference and the contract refuses to reconcile it twice.
import { basicNodeSigner } from "@stellar/stellar-sdk/contract";
import { Address, contract, hash, Keypair, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
// Copy of src/config.ts: Vercel functions cannot import local TypeScript files here. Keep both in sync.
// Shared by the web app and the reconciler function (api/reconcile.ts).
export const CONTRACT_ID = "CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
// Invoices are paid in native XLM on testnet; this is its Stellar Asset Contract.
export const TOKEN_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
// Circle's USDC on testnet (issuer GBBD47IF…LLFLA5) and its Stellar Asset Contract.
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const USDC_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

const LOOKBACK_LEDGERS = 17_280 * 2; // about two days
const WINDOW = 5_000; // RPC scans a limited ledger range per request
// Anti-abuse: each reconcile costs the operator a fee, so dust deposits are
// ignored and each run reconciles a bounded number of deposits.
const MIN_DEPOSIT = 100_000n; // 0.01 XLM / USDC (7 decimals)
const MAX_PER_RUN = 20;

type Deposit = { ref: Buffer; invoice: bigint; amount: bigint; token: string };
const toBuffer = (u: Uint8Array) => Buffer.from(u);

async function findDeposits(server: rpc.Server): Promise<Deposit[]> {
  const latest = (await server.getLatestLedger()).sequence;
  const topics = [[
    xdr.ScVal.scvSymbol("transfer").toXDR("base64"),
    "*",
    new Address(CONTRACT_ID).toScVal().toXDR("base64"),
    "*",
  ]];
  const filters: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [TOKEN_ID, USDC_ID], topics }];
  const deposits: Deposit[] = [];
  const seen = new Set<string>();
  const collect = (events: rpc.Api.EventResponse[]) => {
    for (const ev of events) {
      if (seen.has(ev.id)) continue;
      seen.add(ev.id);
      const data = scValToNative(ev.value);
      // A muxed destination puts {amount, to_muxed_id} in the event data.
      const id = data && typeof data === "object" ? data.to_muxed_id : undefined;
      if (typeof id === "bigint" || typeof id === "number") {
        // The token is the asset contract that emitted the event.
        deposits.push({ ref: toBuffer(hash(Buffer.from(ev.id))), invoice: BigInt(id), amount: BigInt(data.amount), token: ev.contractId?.contractId() ?? "" });
      }
    }
  };
  // Scan the lookback period in windows, paging inside each window.
  for (let start = Math.max(1, latest - LOOKBACK_LEDGERS); start <= latest; start += WINDOW) {
    let res = await server.getEvents({ startLedger: start, endLedger: Math.min(start + WINDOW, latest + 1), filters, limit: 100 });
    collect(res.events);
    while (res.events.length === 100) {
      res = await server.getEvents({ cursor: res.cursor, filters, limit: 100 });
      collect(res.events);
    }
  }
  return deposits;
}

async function run() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return { status: 500, body: { error: "ADMIN_SECRET is not set" } };
  const keypair = Keypair.fromSecret(secret);
  const server = new rpc.Server(RPC_URL);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client: any = await contract.Client.from({
    contractId: CONTRACT_ID,
    networkPassphrase: NETWORK_PASSPHRASE,
    rpcUrl: RPC_URL,
    publicKey: keypair.publicKey(),
    ...basicNodeSigner(keypair, NETWORK_PASSPHRASE),
  });

  const deposits = await findDeposits(server);
  const reconciled: { invoice: string; amount: string }[] = [];
  const skipped: { invoice: string; reason: string }[] = [];
  let sent = 0;
  for (const d of deposits) {
    if (d.amount < MIN_DEPOSIT) continue;
    if (sent >= MAX_PER_RUN) break;
    const done = (await client.is_reconciled({ payment_ref: d.ref })).result;
    if (done) continue;
    sent++;
    try {
      const tx = await client.reconcile({ invoice_id: d.invoice, amount: d.amount, payment_ref: d.ref, token: d.token });
      await tx.signAndSend();
      reconciled.push({ invoice: d.invoice.toString(), amount: d.amount.toString() });
    } catch (e) {
      skipped.push({ invoice: d.invoice.toString(), reason: String((e as Error).message ?? e).slice(0, 120) });
    }
  }
  return { status: 200, body: { reconciled, skipped, pending: skipped.length, seen: deposits.length } };
}

async function respond(): Promise<Response> {
  try {
    const { status, body } = await run();
    return Response.json(body, { status, headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ error: String((e as Error).message ?? e) }, { status: 500 });
  }
}

export const GET = respond;
export const POST = respond;
