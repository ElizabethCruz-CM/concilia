# Agent instructions: Concilia

Concilia gives every invoice its own deposit address (a muxed contract address, CAP-84) inside one Soroban contract, and reconciles payments automatically. See `README.md` for the full picture.

## Layout

- `contracts/concilia/src/lib.rs`: the contract (`#![no_std]`): profiles, invoices, payments, reconciliation, currencies, upgrade
- `contracts/concilia/src/test.rs`: host-side unit tests (17)
- `web/`: TypeScript + Vite web app
  - `src/config.ts`: contract ID, RPC, network, token IDs (XLM and USDC)
  - `src/stellar.ts`: contract client, wallet, USDC trustline and test USDC helpers
  - `src/main.ts`: dashboard, invoice form, pay page, receipt page
  - `src/report.ts`: Excel report, PDF and XML receipt
  - `api/reconcile.ts`: the reconciler (Vercel serverless function); keep its copy of the config in sync with `src/config.ts`

## Contract

```sh
cargo test                 # all tests
stellar contract build     # WASM in target/wasm32v1-none/release/concilia.wasm
```

Use `stellar contract build`, not `cargo build --target wasm32v1-none`. Rust 1.84+ with the `wasm32v1-none` target is required.

Deploy, add USDC and upgrade: see "Run it" in `README.md`. The live testnet contract is `CBROFT2O2ZAY5JJYZS5TWKK52ZVING5EUXBZVAJ2FCZ2Z2IGUB7DJGTR`; changes to it go through `upgrade` (signed by the owner key, not the reconciler's operator key), which keeps all stored invoices, so storage types must stay compatible.

## Web app

```sh
cd web
npm install
npm run dev     # local app against the testnet contract
npm run build   # tsc + vite build
```

The reconciler needs `ADMIN_SECRET` (see `web/.env.example`) and runs with `npx vercel dev` or on Vercel.

## Conventions

- Contract errors are typed (`#[contracterror]`) and returned as `Result`; events use `#[contractevent]`.
- Client emails are kept only in the browser (`localStorage`), never on-chain.
- UI text lives in English and Spanish (`src/i18n.ts` and the `tr(en, es)` helper).
