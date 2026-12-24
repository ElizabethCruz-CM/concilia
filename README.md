# Concilia 🦎

[![CI](https://github.com/ElizabethCruz-CM/concilia/actions/workflows/ci.yml/badge.svg)](https://github.com/ElizabethCruz-CM/concilia/actions/workflows/ci.yml)

**Invoices that reconcile themselves.** Dollar (USDC) and XLM payments for Mexican small businesses on Stellar, with **one deposit address per invoice** inside a single smart contract.

🌐 **Live app:** https://concilia-kappa.vercel.app
🎬 **Demo video (3 min):** https://youtu.be/CZC67iBmNVc
📜 **Contract (testnet):** [`CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR`](https://stellar.expert/explorer/testnet/contract/CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR)

Built for **Stellar Hacks: Full Orbit** on **Protocol 30** (soroban-sdk 30, Stellar CLI 30.1).

---

## The problem

In Mexico, small businesses (PyMEs) get paid by bank transfer, and then someone has to **reconcile**: match every deposit to the right invoice. Clients pay partial amounts, round the numbers, forget the reference or pay two invoices at once. An accountant spends hours with a spreadsheet asking *"who sent me these $5,000?"*.

## Who it is for

**Businesses that sell to foreigners in Mexico**, starting with Mexico City. Shops, restaurants, hotels, tour operators and coworkings in tourist areas like the Centro Histórico, Roma or Condesa serve visitors and remote workers who carry dollars, not pesos.

- Mexico received a record **47.7 million international tourists in 2025** (INEGI), and Mexico City reported **61.2 million visitors** that year.
- A foreign customer paying by card or by an international transfer loses money to exchange rates and fees, and the business waits days for a transfer it then has to match by hand.
- With Concilia the customer pays **in USDC from any Stellar wallet** to the invoice's own address, the money settles in seconds, and the business gets a **payment receipt with the fiscal data** (RFC, tax regime, ZIP) it needs to issue the CFDI.
- **Pesos in and out:** Stellar already has anchors in Mexico that turn USDC into pesos over **SPEI** (for example Alfred Pay and Etherfuse), and a peso stablecoin (MXNe) is live on Stellar. Concilia does not hold anyone's money: it reconciles, and the business cashes out with the anchor it chooses.

Why I am building this: I coordinate projects and invoicing at a software company in Mexico, and matching payments to invoices is work I do by hand. **Next step:** interviews with businesses in tourist areas of Mexico City to validate prices, the receipt and the cash-out flow.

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

## Verify it on testnet

Every step below is a real transaction on the live contract (click to open it in Stellar Expert):

| What | Transaction |
| --- | --- |
| Contract deployed (base token: native XLM) | [`d7ab8c64…`](https://stellar.expert/explorer/testnet/tx/d7ab8c64ae6d0e9bb37f23626ea28be7c50a1970cd8b3b6cfc8dd0ff4eb08287) |
| Business profile saved (RFC, regime, ZIP) | [`80b5fa02…`](https://stellar.expert/explorer/testnet/tx/80b5fa02b49d0bc112d88bb74975ac05402680fa2c4f8bc9326c31ca85943426) |
| Invoice #1 created (7 XLM, *público en general*) | [`efa18015…`](https://stellar.expert/explorer/testnet/tx/efa18015246c2375c9fd59194fb44d7b7230864a3908f12d7ea99c1204522b20) |
| Invoice #1: outside deposit to its W… address reconciled automatically | [`54b626e1…`](https://stellar.expert/explorer/testnet/tx/54b626e1dec8d00e424a7f09a8294fbca5f62d5deee1df06f5bfd9e0176bd98a) |
| Invoice #2 created from the web app with the Varial wallet | [`97b1ff00…`](https://stellar.expert/explorer/testnet/tx/97b1ff00f89d679c1495391ff5ef46658de2d5c782ed9904b7e4672f6cda6645) |
| Invoice #2 paid directly from the web app | [`c856a2fa…`](https://stellar.expert/explorer/testnet/tx/c856a2fa2b5cf182bf6d54be347f044a91066619bcfe651d25de44602b05ebf4) |
| **Contract upgraded in place** (multi-currency), invoices kept | [`f3abd68d…`](https://stellar.expert/explorer/testnet/tx/f3abd68d7f1cd0b2068a90ca07beeacd78c70c31425455dd2161f97246b1d9ab) |
| USDC accepted as a second currency (`add_token`) | [`2b3f84e1…`](https://stellar.expert/explorer/testnet/tx/2b3f84e1d6b5676012fe3cc2aa7f7ffad17a6cfc583b023607db6631add5829d) |
| Invoice #3 (2.50 USDC): deposit to its W… address reconciled | [`eae24e38…`](https://stellar.expert/explorer/testnet/tx/eae24e3821cefa784908924ee5e0709b534a30acc8e413930f7317871ec68279) |
| Invoice #4 (3 USDC) created from the web app | [`b1d01eda…`](https://stellar.expert/explorer/testnet/tx/b1d01eda8dae374b15b00a210625729e4b570ea021e8af3b73113b94cc8da63a) |
| Invoice #4: paid to its W… address from the app, reconciled | [`7a2dac02…`](https://stellar.expert/explorer/testnet/tx/7a2dac027a4f3c1dadd7c429b7fe122749614589660944b9881cd9a5464c7c56) |
| **Security upgrade**: owner role, reference limit (signed by the operator, the last time it can) | [`1d5c82fc…`](https://stellar.expert/explorer/testnet/tx/1d5c82fc0d316e563228bd0f84a2ec802acbdf011313395cd844e9f996f3dad1) |
| Owner role moved off the server key (`set_owner`) | [`8dc9bb1a…`](https://stellar.expert/explorer/testnet/tx/8dc9bb1a7156dbab39d653c1ff15428ca2fe984f6f2c075bf213aaf3c2ff2adb) |
| **Upgrade: `set_admin`** (the owner can replace the operator key), signed by the owner | [`a99375dd…`](https://stellar.expert/explorer/testnet/tx/a99375dda63d96f373f6c120c1c84a237aae4a566373ad31353f89397df72caf) |

The contract's full history: [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR).

## Status: what is real and what is not

**Working now (testnet):** the contract, invoices in USDC and XLM, direct payments, payments from any wallet to the W… address, the automatic reconciler, business and client fiscal data, payment history, the Excel report, the PDF/XML receipts, email and WhatsApp sharing, and the in-place upgrade.

**Honest limits:**

- **Testnet only**, with test XLM and Circle's test USDC. Nothing here moves real money.
- **No CFDI is stamped.** Concilia records and proves payments; stamping needs a PAC, which is on the roadmap. Receipts and XML say so.
- **The reconciler is an operator you do not have to trust blindly** (the contract admin). It cannot invent money or count a deposit twice. It does decide which invoice a deposit belongs to, so the **public audit** page re-checks every one of its reconciliations against the chain, and the owner can replace its key with `set_admin`.
- The reconciler scans about the **last two days** of ledgers each time it runs, and transaction hashes in receipts are found while the RPC still keeps the events (about a week). The payments themselves stay recorded in the contract forever.
- A deposit sent in the **wrong currency** is rejected and stays in the contract; refunds are not built yet.
- **Client emails** live only in the browser where they were typed.
- Wallet support: **Varial (Freighter)**.

## Security

**Roles.** Two keys with separate powers:

- **Operator** (`admin`): runs the reconciler on the server and can only call `reconcile`. Its key lives in Vercel.
- **Owner** (`set_owner`): the only one who can `upgrade` the code, `add_token` and replace the operator with `set_admin`. Its key is **not** on any server, so a leaked operator key cannot change the contract, and the owner can revoke it.

**What the contract enforces**

- Every state change needs the right signature (`require_auth`): the business for its profile, invoices and cancellations, the payer for payments, the operator for reconciliations and the owner for upgrades and currencies.
- `reconcile` cannot move more than the contract holds, cannot reuse a deposit reference and only accepts the invoice's own currency.
- Direct payments go payer → business; the contract never holds them. Overpayments by direct pay are rejected.
- Inputs are validated on-chain: amounts > 0, RFC format, tax regime and ZIP code, name and reference length.
- Typed errors (`#[contracterror]`), no `panic!` paths for user input.

**What the reconciler and app do**

- The reconciler only reads `transfer` events emitted by the XLM and USDC asset contracts, so other contracts cannot fake deposits. Dust deposits (< 0.01) are ignored and each run reconciles at most 20 deposits, so nobody can drain the operator's fees.
- Everything read from the chain is HTML-escaped before it is shown; the Excel report writes text as text (no formula injection) and the XML escapes every value.
- No secrets in the repo or its history; `ADMIN_SECRET` only exists as a Vercel environment variable (`web/.env.example` documents it, empty). `npm audit`: 0 vulnerabilities (`semver` pinned to the fixed 7.8.6).

**Public audit: don't trust the operator, check it**

A contract cannot see a token transfer that lands on its W… address, so someone off-chain has to report it: that is the operator. To make that role verifiable, the app has a **public audit page** ([`?audit`](https://concilia-kappa.vercel.app/?audit)) that anyone can open:

1. It reads from Stellar RPC, **in the visitor's browser**, every token transfer that landed on an invoice's W… address and every `deposit_reconciled` event of the contract. No server, no keys.
2. It recomputes each deposit's reference (`sha256` of the transfer event id, the same one the reconciler sends as `payment_ref`) and pairs every reconciliation with the real transfer behind it.
3. It checks that the money went to the **same invoice**, with the **same amount** and in the **invoice's currency**, and flags anything else in red: credited to another invoice, changed amount, wrong currency, or no real deposit at all. Deposits nobody reconciled yet are listed too.

If a row ever turns red, the owner replaces the operator key with `set_admin`. Detect, then revoke: the operator can cheat once, but not silently.

**Trust assumptions (known limits)**

- The operator still decides which invoice a deposit goes to; the audit makes a wrong choice visible to anyone, it does not prevent it. Doing the match fully on-chain needs the contract to read transfer events, which Soroban does not offer; a multi-signature operator account (for example 2 of 3 signers, native in Stellar) removes the single key.
- The public RPC keeps about a week of events, so the audit re-checks that window. Older transactions stay on the chain and can be checked in the explorer.
- Business names and RFCs are self-declared; Concilia does not verify them with the SAT. The pay page always shows the business's Stellar address.

## Contract API

| Function | Who signs | What it does |
| --- | --- | --- |
| `__constructor(admin, token)` | deployer | Sets the reconciler operator and the base token |
| `set_profile(merchant, profile)` | business | Saves its fiscal data (name, RFC, regime, ZIP) |
| `create_invoice(merchant, amount, reference, due_date, client, token) → u64` | business | Creates an invoice for a client in an accepted currency (reference up to 64 bytes); its id is also its mux id |
| `pay(payer, invoice_id, amount)` | payer | Pays (part of) an invoice in its currency; rejects overpayment |
| `reconcile(invoice_id, amount, payment_ref, token)` | admin | Records a W… deposit once and forwards it to the business |
| `cancel(invoice_id)` | business | Cancels an invoice with no payments |
| `add_token(token)` | owner | Accepts one more currency (a Stellar asset contract) |
| `tokens() → Vec<Address>` | — | Accepted currencies |
| `get_invoice(invoice_id) → Invoice` | — | Reads an invoice |
| `get_invoice_token(invoice_id) → Address` | — | Currency of an invoice |
| `get_payments(invoice_id) → Vec<Payment>` | — | Payment history: amount, time, method (direct or deposit) |
| `get_profile(merchant) → Option<Party>` | — | Reads a business profile |
| `is_reconciled(payment_ref) → bool` | — | Whether a deposit was already counted |
| `invoice_count() → u64` | — | Number of invoices |
| `upgrade(new_wasm_hash)` | owner | Upgrades the contract code, keeping all data |
| `set_owner(new_owner)` | owner | Hands the owner role to another key (by default the owner is the admin) |
| `set_admin(new_admin)` | owner | Replaces the operator key (the reconciler), for example if it leaks |
| `owner() → Address` / `admin() → Address` | — | Current owner and operator |

Events (typed `#[contractevent]`): `InvoiceCreated`, `InvoicePaid`, `DepositReconciled`, `InvoiceCancelled`.

## The app

- **Sign in with your wallet** (Varial, formerly Freighter) and set up your business once: RFC, tax regime, ZIP code
- **Dashboard** with billed / collected / outstanding totals per currency, read live from the contract
- **New invoice** in USDC or XLM, with the client's fiscal data and SAT generic RFC shortcuts
- **Pay page** per invoice, shareable by **WhatsApp** or **email**, with "Pay now" or "Pay to this address" from any wallet; if the payer is short on USDC, it offers test USDC
- **Payment request / receipt** per invoice (folio `CONC-000001`): **PDF** download, **XML** record, and **send by email** with both files attached (system share menu) or a ready-to-send email
- **Excel reconciliation report** (.xlsx) with three sheets: *Summary* (per currency), *Invoices* (issuer and client RFC, regime, currency, balance, days overdue, W… address, receipt link) and *Payments* (date, method, amount, transaction hash with explorer link)
- **Dark and light theme**: neon night by default, or a light "day" theme with Talavera tiles (☀️/🌙 button). The browser remembers the choice, and it is applied before the first paint
- **Ajolote guide**: the first time a wallet connects (or when you click the big ajolote), it asks "Do you need help?" and walks you through the app in 5 steps, pointing at each part of the screen. Only in the browser; nothing touches the contract
- **Public audit** (`?audit`): anyone checks every reconciliation against the real deposit on the chain, from their own browser
- **English / Spanish**, neon Mexican night design with pixel papel picado and Talavera
- Ajolote mascot 🦎 (original pixel art) that swims across the screen, turns, peeks at form fields and waves

## Run it

### Contract

```bash
cargo test                  # 19 tests
stellar contract build
stellar keys generate me --network testnet --fund
stellar contract deploy --wasm target/wasm32v1-none/release/concilia.wasm \
  --source me --network testnet --alias concilia \
  -- --admin me --token $(stellar contract id asset --asset native --network testnet)
# optional: move upgrades and currencies to a cold owner key (signed by the current owner, the admin)
# stellar contract invoke --id concilia --source me --network testnet -- set_owner --new_owner <cold-key>
# accept testnet USDC as a second currency (signed by the owner)
stellar contract invoke --id concilia --source me --network testnet -- \
  add_token --token $(stellar contract id asset --asset USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 --network testnet)
```

Upgrading later keeps all invoices:

```bash
stellar contract invoke --id concilia --source me --network testnet -- \
  upgrade --new_wasm_hash $(stellar contract upload --wasm target/wasm32v1-none/release/concilia.wasm --source me --network testnet)
```

### Web app

**Quickest:** open the live app, https://concilia-kappa.vercel.app, with the **Varial (formerly Freighter)** wallet extension set to **Testnet**. The app has buttons to get test XLM and test USDC.

**Locally**, against the deployed testnet contract (Node 20.19+ or 22.12+):

```bash
cd web
npm install
npm run dev          # app at http://localhost:5173
npm test             # web unit tests (Vitest)
npm run build        # type-check and production build
```

That runs the whole app. The automatic reconciler (`web/api/reconcile.ts`) is a Vercel function, so `npm run dev` does not run it: deposits to W… addresses are reconciled by the deployed one, which watches the same contract. To run your own reconciler:

```bash
cp .env.example .env   # set ADMIN_SECRET to the secret key of YOUR contract's admin
npx vercel dev         # app + /api/reconcile
```

`ADMIN_SECRET` is the only environment variable, and it is only needed by the reconciler. Never commit it.

**With your own contract:** deploy it as above, then put its ID in `web/src/config.ts` and `web/api/reconcile.ts` (Vercel functions cannot import local files, so the config is copied there).

## Tests

Every push runs **CI on GitHub Actions** (`.github/workflows/ci.yml`): `cargo fmt`, `cargo clippy -D warnings`, the contract tests and the WASM build; then `npm audit`, the web tests and the type-checked production build.

**Contract:** `contracts/concilia/src/test.rs` (19 tests) covers: increasing ids, full and partial payments, rejected direct overpayment, closed invoices, reconciling a muxed deposit, flagged overpayment on reconcile, **reconcile cannot invent money**, cancel rules, unknown invoices, **a real muxed transfer reconciled end to end**, **the same deposit cannot be reconciled twice**, profile and client RFC validation, payment history, **invoices in a second currency** (not accepted until added, paid directly, deposit in the wrong currency rejected), **the owner role separate from the operator**, **the owner replacing the operator key** (and keeping its own role while doing it), and the reference length limit.

**Web app** (27 tests, Vitest): `web/src/audit.test.ts` covers the **public audit** (it computes the same reference as the reconciler, accepts a matching reconciliation, flags one credited to another invoice, a changed amount, the wrong currency, one with no real deposit, and lists pending and dust deposits). `web/src/logic.test.ts` covers: the W… deposit address really is the contract plus the invoice id, amounts with comma or dot (`1,000.50`, `12,5`) and invalid ones, RFC and fiscal-data validation, and the receipt XML (folio, "not a CFDI" notice, balance, payments with their transactions, and **escaping of everything the user typed**). `web/src/guide.test.ts` covers the **ajolote guide** (asks once and remembers, walks every step highlighting its part of the page, falls back when a part is missing, highlights again after a re-render, opens from the ajolote and closes with Escape, and moves out of the way of what it points at). `web/src/theme.test.ts` covers the **theme** (dark by default, switching both ways, remembering the choice). Run them with `cd web && npm test`.

Verified on testnet: an XLM invoice and a **USDC invoice paid to their W… addresses from outside the app and marked Paid by the reconciler**, after upgrading the live contract.

## Tech

Rust · Soroban SDK 30 · GitHub Actions · Stellar CLI 30.1 · TypeScript · Vite · Vitest · @stellar/stellar-sdk 17 · Varial/Freighter API · write-excel-file · jsPDF · Vercel

## Roadmap

- Cash-out to pesos from the app with a Stellar anchor (SEP-24) over SPEI
- MXN stablecoin alongside USDC
- Send the invoice data to a PAC to stamp the CFDI, and attach the payment complement (REP) automatically
- Client emails synced across devices in a private database (never on-chain)
- Refunds of deposits sent in the wrong currency
- Multi-wallet support with Stellar Wallets Kit
- Operator as a Stellar multi-signature account (2 of 3), so no single key reconciles

## Author

**Elizabeth Cruz Sánchez** 🇲🇽. I invoice and reconcile payments at my job; Concilia is the tool I wish I had.
