# Concilia 🦎

**Invoices that reconcile themselves.** Stablecoin payments for Mexican small businesses on Stellar, with one muxed deposit address per invoice.

🌐 **Live app:** https://concilia-kappa.vercel.app
📜 **Contract (testnet):** [`CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR`](https://stellar.expert/explorer/testnet/contract/CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR)

Built for **Stellar Hacks: Full Orbit** on Protocol 30 (soroban-sdk 30, Stellar CLI 30.1).

---

## The problem

In Mexico, small businesses (PyMEs) get paid by bank transfer and then someone has to **reconcile**: match every deposit to the right invoice. Clients pay partial amounts, round numbers, forget the reference, or pay two invoices at once. An accountant spends hours with a spreadsheet asking *"who sent me these $5,000?"*.

## The solution

Concilia gives **every invoice its own deposit address** inside a **single Soroban contract**, using Protocol 30's **muxed contract addresses (CAP-84)**.

- The business creates an invoice → it gets a `W…` address (contract ID + invoice ID).
- The client pays from **any Stellar wallet** to that address, or with one click on the pay link.
- The payment is matched to the invoice **automatically**. Partial payments and overpayments are tracked.
- Every invoice carries the **fiscal data a Mexican CFDI 4.0 needs** (RFC, tax regime, fiscal ZIP code) for the business and the client.
- The business exports a **reconciliation report to Excel** and each client gets a **payment receipt** with links to verify every transaction on-chain.

No manual matching. No "please put the reference in the transfer concept".

## How it works

```
                 ┌─────────────────────────────────────────┐
  Business ────► │ set_profile(RFC, regime, ZIP)           │
                 │ create_invoice(merchant, amount, client)│ ──► invoice #N
                 │                                         │     deposit address = W…(contract, N)
                 │          Concilia contract              │
  Client ──────► │ pay(payer, N, amount)                   │ ──► funds go straight to the merchant
                 │                                         │
  Any wallet ──► │ SAC transfer to W…(contract, N)         │ ──► event carries to_muxed_id = N
  Reconciler ──► │ reconcile(N, amount, ref)               │ ──► forwards funds to the merchant
                 └─────────────────────────────────────────┘
```

Two ways to pay:

1. **Direct pay** (`pay`): the client signs; funds move straight from the client to the merchant. The contract never holds them.
2. **Any wallet** (muxed `W…` address): a standard token transfer lands on the contract and its event carries `to_muxed_id`, the invoice number. The reconciler calls `reconcile`, which forwards the money to the merchant.

**Safety:** `reconcile` can only forward money the contract actually holds (`balance ≥ amount`), so the operator **cannot invent payments**. Each deposit is identified by a unique reference, so **the same deposit can never be counted twice**.

### The automatic reconciler

`web/api/reconcile.ts` is a Vercel serverless function. It reads the native asset's `transfer` events whose destination is the Concilia contract, takes `to_muxed_id` (the invoice) and the amount, and calls `reconcile` with the event id as its reference. It runs when the dashboard opens and every few seconds while a pay page is open, so a client can pay from **any** wallet or exchange and watch the invoice turn *Paid* by itself.

### Fiscal data (CFDI 4.0 fields)

- **Business profile (issuer):** name, RFC, tax regime (SAT `c_RegimenFiscal`) and fiscal ZIP code. Required before invoicing, validated on-chain.
- **Client (receiver)** on every invoice, with the same fields. One-click SAT generic RFCs: `XAXX010101000` (*público en general*) and `XEXX010101000` (foreign client), regime 616 and the issuer's ZIP, as the CFDI rules ask.
- Concilia **does not stamp CFDIs**: it records and proves the payment. The PAC that stamps the CFDI can use the same data.

### Invoice states

`Pending` → `Partial` → `Paid` · plus `Overpaid` (money arrived via W… above the amount) and `Cancelled` (only without payments).

## Contract API

| Function | Who signs | What it does |
| --- | --- | --- |
| `__constructor(admin, token)` | deployer | Sets the reconciler operator and the payment token |
| `set_profile(merchant, profile)` | merchant | Saves the business's fiscal data (name, RFC, regime, ZIP) |
| `create_invoice(merchant, amount, reference, due_date, client) → u64` | merchant | Creates an invoice for a client; its id is also its mux id |
| `pay(payer, invoice_id, amount)` | payer | Pays (part of) an invoice; rejects overpayment |
| `reconcile(invoice_id, amount, payment_ref)` | admin | Records a W… deposit once and forwards it to the merchant |
| `cancel(invoice_id)` | merchant | Cancels an invoice with no payments |
| `get_invoice(invoice_id) → Invoice` | — | Reads an invoice |
| `get_payments(invoice_id) → Vec<Payment>` | — | Payment history: amount, time, method (direct or deposit) |
| `get_profile(merchant) → Option<Party>` | — | Reads a business profile |
| `is_reconciled(payment_ref) → bool` | — | Whether a deposit was already counted |
| `invoice_count() → u64` | — | Number of invoices |
| `upgrade(wasm_hash)` | admin | Upgrades the contract code, keeping all invoices |

Events: `InvoiceCreated`, `InvoicePaid`, `InvoiceCancelled` (typed `#[contractevent]`).

## The app

- Dashboard with billed / collected / outstanding totals, read live from the contract
- Create invoices signed with the **Varial (Freighter)** wallet
- Pay page per invoice, shareable by **WhatsApp**
- Each invoice shows and copies its own **W… deposit address**
- **Business onboarding** with RFC, tax regime and ZIP code; client data on every invoice with SAT generic RFC shortcuts
- **Excel reconciliation report** (.xlsx) with three sheets: *Summary* (billed, collected, outstanding, overdue), *Invoices* (issuer and client RFC, regime, balance, days overdue, W… address, receipt link) and *Payments* (date, method, amount, transaction hash with explorer link)
- **Payment receipt** per invoice (folio `CONC-000001`), downloadable as PDF, with every payment's Stellar transaction to verify it
- Clients can **pay from any wallet** to the W… address and watch the invoice settle by itself
- **English / Spanish**
- Ajolote mascot 🦎 (original pixel art) that swims across the screen, turns, peeks at form fields and waves

## Run it

### Contract

```bash
cargo test                  # 14 tests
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

The contract ID lives in `web/src/config.ts` (and `web/api/reconcile.ts`). The reconciler needs the `ADMIN_SECRET` environment variable (the admin key's secret) in Vercel. Use a wallet set to **Testnet**; the app has a button to get test XLM.

## Tests

`contracts/concilia/src/test.rs` covers: increasing ids, full and partial payments, rejected direct overpayment, closed invoices, reconciling a muxed deposit, flagged overpayment on reconcile, **reconcile cannot invent money**, cancel rules, unknown invoices, **a real muxed transfer reconciled end to end**, **the same deposit cannot be reconciled twice**, profile and client RFC validation, and the payment history.

## Tech

Rust · Soroban SDK 30 · Stellar CLI 30.1 · TypeScript · Vite · @stellar/stellar-sdk 17 · Varial/Freighter API · Vercel

## Roadmap

- USDC / MXN stablecoins instead of test XLM
- Send the invoice data to a PAC to stamp the CFDI, and attach the payment complement (REP) automatically
- Multi-wallet support with Stellar Wallets Kit

## Author

**Elizabeth Cruz Sánchez** 🇲🇽. I reconcile payments at my job; Concilia is the tool I wish I had.