// Concilia reconciler (Vercel function).
// Finds token transfers that landed on an invoice's W... address (muxed contract
// address, CAP-84) and calls `reconcile` so the invoice is marked and the money
// forwarded to the merchant. Safe to call any time: every deposit has a unique
// reference and the contract refuses to reconcile it twice.
import { basicNodeSigner } from "@stellar/stellar-sdk/contract";
import { Address, contract, hash, Keypair, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
// Copy of src/config.ts: Vercel functions cannot import local TypeScript files here. Keep both in sync.
// Shared by the web app and the reconciler function (api/reconcile.ts).
export const CONTRACT_ID = "CAV3X4UQAVA4HKOEIOXJGIY4KWJ57OF4OPEBQCGGWXMMULCDUKEIJ6NR";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
// Invoices are paid in native XLM on testnet; this is its Stellar Asset Contract.
export const TOKEN_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

const LOOKBACK_LEDGERS = 17_280 * 2; // about two days

type Deposit = { ref: Buffer; invoice: bigint; amount: bigint };
const toBuffer = (u: Uint8Array) => Buffer.from(u);

async function findDeposits(server: rpc.Server): Promise<Deposit[]> {
  const latest = (await server.getLatestLedger()).sequence;
  const topics = [[
    xdr.ScVal.scvSymbol("transfer").toXDR("base64"),
    "*",
    new Address(CONTRACT_ID).toScVal().toXDR("base64"),
    "*",
  ]];
  const deposits: Deposit[] = [];
  let startLedger: number | undefined = Math.max(1, latest - LOOKBACK_LEDGERS);
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const res: rpc.Api.GetEventsResponse = await server.getEvents({
      ...(cursor ? { cursor } : { startLedger: startLedger! }),
      filters: [{ type: "contract", contractIds: [TOKEN_ID], topics }],
      limit: 100,
    });
    for (const ev of res.events) {
      const data = scValToNative(ev.value);
      // A muxed destination puts {amount, to_muxed_id} in the event data.
      if (data && typeof data === "object" && "to_muxed_id" in data && data.to_muxed_id != null) {
        deposits.push({
          ref: toBuffer(hash(Buffer.from(ev.id))),
          invoice: BigInt(data.to_muxed_id),
          amount: BigInt(data.amount),
        });
      }
    }
    if (res.events.length < 100) break;
    cursor = res.cursor;
    startLedger = undefined;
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
  for (const d of deposits) {
    const done = (await client.is_reconciled({ payment_ref: d.ref })).result;
    if (done) continue;
    try {
      const tx = await client.reconcile({ invoice_id: d.invoice, amount: d.amount, payment_ref: d.ref });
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
