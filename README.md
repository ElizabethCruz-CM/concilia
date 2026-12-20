# Concilia 🦎

**Invoices that reconcile themselves.** Stablecoin payments for Mexican small businesses on Stellar, with one muxed deposit address per invoice.

🌐 **Live app:** https://concilia-kappa.vercel.app
📜 **Contract (testnet):** [`CBBBO7ZZJ63EZ6D4SYFKVYAWNJOHSAUTYGWSCNCKIF3LB5L4X4T7E62I`](https://stellar.expert/explorer/testnet/contract/CBBBO7ZZJ63EZ6D4SYFKVYAWNJOHSAUTYGWSCNCKIF3LB5L4X4T7E62I)

Built for **Stellar Hacks: Full Orbit** on Protocol 30 (soroban-sdk 30, Stellar CLI 30.1).

---

## The problem

In Mexico, small businesses (PyMEs) get paid by bank transfer and then someone has to **reconcile**: match every deposit to the right invoice. Clients pay partial amounts, round numbers, forget the reference, or pay two invoices at once. An accountant spends hours with a spreadsheet asking *"who sent me these $5,000?"*.

## The solution

Concilia gives **every invoice its own deposit address** inside a **single Soroban contract**, using Protocol 30's **muxed contract addresses (CAP-84)**.

- The business creates an invoice → it gets a `W…` address (contract ID + invoice ID).
- The client pays from **any Stellar wallet** to that address, or with one click on the pay link.
- The payment is matched to the invoice **automatically**. Partial payments and overpayments are tracked.
- The business exports a **reconciliation report to Excel** for the accountant.

No manual matching. No "please put the reference in the transfer concept".

## How it works

```
                 ┌─────────────────────────────────────────┐
  Business ────► │ create_invoice(merchant, amount, ref)   │ ──► invoice #N
                 │                                         │     deposit address = W…(contract, N)
                 │          Concilia contract              │
  Client ──────► │ pay(payer, N, amount)                   │ ──► funds go straight to the merchant
                 │                                         │
  Any wallet ──► │ SAC transfer to W…(contract, N)         │ ──► event carries to_muxed_id = N
  Reconciler ──► │ reconcile(N, amount)                    │ ──► forwards funds to the merchant
                 └─────────────────────────────────────────┘
```

Two ways to pay:

1. **Direct pay** (`pay`): the client signs; funds move straight from the client to the merchant. The contract never holds them.
2. **Any wallet** (muxed `W…` address): a standard token transfer lands on the contract and its event carries `to_muxed_id`, the invoice number. The reconciler calls `reconcile`, which forwards the money to the merchant.

**Safety:** `reconcile` can only forward money the contract actually holds (`balance ≥ amount`), so the operator **cannot invent payments**.

### Invoice states

`Pending` → `Partial` → `Paid` · plus `Overpaid` (money arrived via W… above the amount) and `Cancelled` (only without payments).

## Contract API

| Function | Who signs | What it does |
| --- | --- | --- |
| `__constructor(admin, token)` | deployer | Sets the reconciler operator and the payment token |
| `create_invoice(merchant, amount, reference, due_date) → u64` | merchant | Creates an invoice; its id is also its mux id |
| `pay(payer, invoice_id, amount)` | payer | Pays (part of) an invoice; rejects overpayment |
| `reconcile(invoice_id, amount)` | admin | Records a W… deposit and forwards it to the merchant |
| `cancel(invoice_id)` | merchant | Cancels an invoice with no payments |
| `get_invoice(invoice_id) → Invoice` | — | Reads an invoice |
| `invoice_count() → u64` | — | Number of invoices |

Events: `InvoiceCreated`, `InvoicePaid`, `InvoiceCancelled` (typed `#[contractevent]`).

## The app

- Dashboard with billed / collected / outstanding totals, read live from the contract
- Create invoices signed with the **Varial (Freighter)** wallet
- Pay page per invoice, shareable by **WhatsApp**
- Each invoice shows and copies its own **W… deposit address**
- **Export to Excel** (CSV) reconciliation report
- **English / Spanish**
- Ajolote mascot 🦎 (original pixel art) that swims across the screen, turns, peeks at form fields and waves

## Run it

### Contract

```bash
cargo test                  # 10 tests
stellar contract build
stellar keys generate me --network testnet --fund
stellar contract deploy --wasm target/wasm32v1-none/release/concilia.wasm \
  --source me --network testnet --alias concilia \
  -- --admin me --token $(stellar contract id asset --asset native --network testnet)
```

### Web app

```bash
cd web
npm install
npm run dev
```

The contract ID lives in `web/src/stellar.ts`. Use a wallet set to **Testnet**; the app has a button to get test XLM.

## Tests

`contracts/concilia/src/test.rs` covers: increasing ids, full and partial payments, rejected direct overpayment, closed invoices, reconciling a muxed deposit, flagged overpayment on reconcile, **reconcile cannot invent money**, cancel rules and unknown invoices.

## Tech

Rust · Soroban SDK 30 · Stellar CLI 30.1 · TypeScript · Vite · @stellar/stellar-sdk 17 · Varial/Freighter API · Vercel

## Roadmap

- Automatic reconciler service watching `to_muxed_id` events
- USDC / MXN stablecoins instead of test XLM
- CFDI (Mexican e-invoice) fields
- Multi-wallet support with Stellar Wallets Kit

## Author

**Elizabeth Cruz Sánchez** 🇲🇽. I reconcile payments at my job; Concilia is the tool I wish I had.