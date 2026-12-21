# Concilia 🦎

**Invoices that reconcile themselves.** Dollar (USDC) and XLM payments for Mexican small businesses on Stellar, with **one deposit address per invoice** inside a single smart contract.

🌐 **Live app:** https://concilia-kappa.vercel.app
📜 **Contract (testnet):** [`CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR`](https://stellar.expert/explorer/testnet/contract/CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR)

Built for **Stellar Hacks: Full Orbit** on **Protocol 30** (soroban-sdk 30, Stellar CLI 30.1).

---

## The problem

In Mexico, small businesses (PyMEs) get paid by bank transfer, and then someone has to **reconcile**: match every deposit to the right invoice. Clients pay partial amounts, round the numbers, forget the reference or pay two invoices at once. An accountant spends hours with a spreadsheet asking *"who sent me these $5,000?"*.

## The solution

Concilia gives **every invoice its own deposit address** inside a **single Soroban contract**, using Protocol 30's **muxed contract addresses (CAP-84)**.

1. The business creates an invoice in **USDC or XLM** and gets a `W…` address for it (contract ID + invoice ID).
2. The client pays from **any Stellar wallet or exchange** to that address, or with one click on the pay link.
3. Concilia **matches the payment to the invoice by itself**, forwards the money to the business and tracks partial payments and overpayments.
4. The business gets a **receipt (PDF + XML)** to send by email or WhatsApp, and an **Excel reconciliation report** for the accountant, with every transaction verifiable on-chain.

No manual matching. No "please put the reference in the transfer concept".

## How it works

```
                 ┌──────────────────────────────────────────────┐
  Business ────► │ set_profile(RFC, regime, ZIP)                │
                 │ create_invoice(amount, client, token)        │ ──► invoice #N in USDC or XLM
                 │                                              │     deposit address = W…(contract, N)
                 │              Concilia contract               │
  Client ──────► │ pay(payer, N, amount)                        │ ──► funds go straight to the business
                 │                                              │
  Any wallet ──► │ token transfer to W…(contract, N)            │ ──► event carries to_muxed_id = N
  Reconciler ──► │ reconcile(N, amount, ref, token)             │ ──► forwards the funds to the business
                 └──────────────────────────────────────────────┘
```

Two ways to pay:

1. **Direct pay** (`pay`): the client signs and the money moves straight from the client to the business. The contract never holds it.
2. **Any wallet** (muxed `W…` address): a plain token transfer lands on the contract, and its event carries `to_muxed_id`, the invoice number. The reconciler calls `reconcile`, which forwards the money to the business.

### Safety by design

- `reconcile` can only forward money the contract **actually holds** (`balance ≥ amount`), so the operator **cannot invent payments**.
- Each deposit has a unique reference: **the same deposit can never be counted twice**.
- A deposit must arrive in the **invoice's own currency**: XLM sent to a USDC invoice is rejected (`TokenMismatch`).
- Direct payments above the balance are rejected; deposits above it are kept and the invoice is flagged `Overpaid`.

### Multi-currency: USDC and XLM

Each invoice has its own currency. The contract accepts the base token (native XLM) plus the currencies the admin adds with `add_token`; on testnet that is **Circle's USDC** (issuer `GBBD47IF…LLFLA5`, asset contract `CBIELTK6…DAMA`).

USDC is a classic Stellar asset, so wallets need a one-time **trustline**. The app takes care of it: it asks the business to enable USDC before the first USDC invoice, and the **"Get test USDC"** button swaps test XLM for test USDC on the testnet exchange.

### Upgradable without losing data

`upgrade(new_wasm_hash)` lets the admin replace the contract code while keeping every invoice. Multi-currency was added this way **on the live contract**: invoices created before the upgrade kept working (no stored currency = the base token).

### The automatic reconciler

`web/api/reconcile.ts` is a Vercel serverless function. It reads the `transfer` events of the XLM and USDC asset contracts whose destination is the Concilia contract, takes `to_muxed_id` (the invoice), the amount and the token, and calls `reconcile` with the event id as the deposit's reference. It runs when the dashboard opens and every few seconds while a pay page is open, so a client can pay from **any** wallet and watch the invoice turn *Paid* by itself.

### Fiscal data (CFDI 4.0 fields)

- **Business profile (issuer):** name, RFC, tax regime (SAT `c_RegimenFiscal`) and fiscal ZIP code. Required before invoicing and validated on-chain.
- **Client (receiver)** on every invoice, with the same fields. One-click SAT generic RFCs: `XAXX010101000` (*público en general*) and `XEXX010101000` (foreign client), with regime 616 and the issuer's ZIP, as the CFDI rules ask.
- Concilia **does not stamp CFDIs**: it records and proves the payment. Receipts and XML say so clearly; the PAC that stamps the CFDI can use the same data.

### Privacy

Everything on a blockchain is public. Business fiscal data lives on-chain because the issuer's data is printed on every invoice anyway. The **client's email is never stored on-chain**: it stays only in the business's browser and is used to address the email.

### Invoice states

`Pending` → `Partial` → `Paid` · plus `Overpaid` (money arrived via W… above the amount) and `Cancelled` (only without payments).

## Contract API

| Function | Who signs | What it does |
| --- | --- | --- |
| `__constructor(admin, token)` | deployer | Sets the reconciler operator and the base token |
| `set_profile(merchant, profile)` | business | Saves its fiscal data (name, RFC, regime, ZIP) |
| `create_invoice(merchant, amount, reference, due_date, client, token) → u64` | business | Creates an invoice for a client in an accepted currency; its id is also its mux id |
| `pay(payer, invoice_id, amount)` | payer | Pays (part of) an invoice in its currency; rejects overpayment |
| `reconcile(invoice_id, amount, payment_ref, token)` | admin | Records a W… deposit once and forwards it to the business |
| `cancel(invoice_id)` | business | Cancels an invoice with no payments |
| `add_token(token)` | admin | Accepts one more currency (a Stellar asset contract) |
| `tokens() → Vec<Address>` | — | Accepted currencies |
| `get_invoice(invoice_id) → Invoice` | — | Reads an invoice |
| `get_invoice_token(invoice_id) → Address` | — | Currency of an invoice |
| `get_payments(invoice_id) → Vec<Payment>` | — | Payment history: amount, time, method (direct or deposit) |
| `get_profile(merchant) → Option<Party>` | — | Reads a business profile |
| `is_reconciled(payment_ref) → bool` | — | Whether a deposit was already counted |
| `invoice_count() → u64` | — | Number of invoices |
| `upgrade(new_wasm_hash)` | admin | Upgrades the contract code, keeping all data |

Events (typed `#[contractevent]`): `InvoiceCreated`, `InvoicePaid`, `DepositReconciled`, `InvoiceCancelled`.

## The app

- **Sign in with your wallet** (Varial, formerly Freighter) and set up your business once: RFC, tax regime, ZIP code
- **Dashboard** with billed / collected / outstanding totals per currency, read live from the contract
- **New invoice** in USDC or XLM, with the client's fiscal data and SAT generic RFC shortcuts
- **Pay page** per invoice, shareable by **WhatsApp** or **email**, with "Pay now" or "Pay to this address" from any wallet; if the payer is short on USDC, it offers test USDC
- **Payment request / receipt** per invoice (folio `CONC-000001`): **PDF** download, **XML** record, and **send by email** with both files attached (system share menu) or a ready-to-send email
- **Excel reconciliation report** (.xlsx) with three sheets: *Summary* (per currency), *Invoices* (issuer and client RFC, regime, currency, balance, days overdue, W… address, receipt link) and *Payments* (date, method, amount, transaction hash with explorer link)
- **English / Spanish**
- Ajolote mascot 🦎 (original pixel art) that swims across the screen, turns, peeks at form fields and waves

## Run it

### Contract

```bash
cargo test                  # 15 tests
stellar contract build
stellar keys generate me --network testnet --fund
stellar contract deploy --wasm target/wasm32v1-none/release/concilia.wasm \
  --source me --network testnet --alias concilia \
  -- --admin me --token $(stellar contract id asset --asset native --network testnet)
# accept testnet USDC as a second currency
stellar contract invoke --id concilia --source me --network testnet -- \
  add_token --token $(stellar contract id asset --asset USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 --network testnet)
```

Upgrading later keeps all invoices:

```bash
stellar contract invoke --id concilia --source me --network testnet -- \
  upgrade --new_wasm_hash $(stellar contract upload --wasm target/wasm32v1-none/release/concilia.wasm --source me --network testnet)
```

### Web app

```bash
cd web
npm install
npm run dev
```

The contract ID lives in `web/src/config.ts` (and `web/api/reconcile.ts`). The reconciler needs the `ADMIN_SECRET` environment variable (the admin key's secret) in Vercel. Use a wallet set to **Testnet**; the app has buttons to get test XLM and test USDC.

## Tests

`contracts/concilia/src/test.rs` (15 tests) covers: increasing ids, full and partial payments, rejected direct overpayment, closed invoices, reconciling a muxed deposit, flagged overpayment on reconcile, **reconcile cannot invent money**, cancel rules, unknown invoices, **a real muxed transfer reconciled end to end**, **the same deposit cannot be reconciled twice**, profile and client RFC validation, payment history, and **invoices in a second currency** (not accepted until added, paid directly, deposit in the wrong currency rejected).

Verified on testnet: an XLM invoice and a **USDC invoice paid to their W… addresses from outside the app and marked Paid by the reconciler**, after upgrading the live contract.

## Tech

Rust · Soroban SDK 30 · Stellar CLI 30.1 · TypeScript · Vite · @stellar/stellar-sdk 17 · Varial/Freighter API · write-excel-file · jsPDF · Vercel

## Roadmap

- MXN stablecoin alongside USDC
- Send the invoice data to a PAC to stamp the CFDI, and attach the payment complement (REP) automatically
- Client emails synced across devices in a private database (never on-chain)
- Refunds of deposits sent in the wrong currency
- Multi-wallet support with Stellar Wallets Kit

## Author

**Elizabeth Cruz Sánchez** 🇲🇽. I invoice and reconcile payments at my job; Concilia is the tool I wish I had.
