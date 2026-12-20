#![no_std]

//! Concilia: invoices that reconcile themselves.
//!
//! Each invoice id is also a mux id. The invoice's deposit address is the
//! contract address muxed with that id (a `W...` address, CAP-84, Protocol 30),
//! so any wallet can pay it and the payment is tied to the invoice.
//!
//! Two ways to pay:
//! - `pay`: the payer calls the contract; funds go straight to the merchant.
//! - Transfer to the invoice's `W...` address from any wallet; the operator's
//!   reconciler reads the `to_muxed_id` in the transfer event and calls
//!   `reconcile`, which forwards the funds to the merchant. The contract can
//!   only forward money it actually holds, so the operator cannot invent
//!   payments, and each deposit carries a unique reference, so the same
//!   deposit can never be reconciled twice.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, BytesN,
    Env, String,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_BUMP: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_BUMP - DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Pending,
    Partial,
    Paid,
    Overpaid,
    Cancelled,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    pub id: u64,
    pub merchant: Address,
    pub amount: i128,
    pub paid: i128,
    pub reference: String,
    pub due_date: u64,
    pub created_at: u64,
    pub status: Status,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    NextId,
    Invoice(u64),
    Reconciled(BytesN<32>),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidAmount = 1,
    InvoiceNotFound = 2,
    InvoiceClosed = 3,
    Overpayment = 4,
    NotEnoughUnreconciledFunds = 5,
    AlreadyHasPayments = 6,
    AlreadyReconciled = 7,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCreated {
    #[topic]
    pub id: u64,
    pub merchant: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoicePaid {
    #[topic]
    pub id: u64,
    pub amount: i128,
    pub total_paid: i128,
    pub status: Status,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DepositReconciled {
    #[topic]
    pub id: u64,
    pub payment_ref: BytesN<32>,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCancelled {
    #[topic]
    pub id: u64,
}

#[contract]
pub struct Concilia;

#[contractimpl]
impl Concilia {
    /// Runs once at deploy. `admin` operates the reconciler; `token` is the
    /// stablecoin invoices are paid in (e.g. USDC's Stellar Asset Contract).
    pub fn __constructor(env: Env, admin: Address, token: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::NextId, &1u64);
    }

    /// The merchant creates an invoice. Returns its id, which is also the mux
    /// id of its deposit address.
    pub fn create_invoice(
        env: Env,
        merchant: Address,
        amount: i128,
        reference: String,
        due_date: u64,
    ) -> Result<u64, Error> {
        merchant.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        bump_instance(&env);

        let id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap();
        env.storage().instance().set(&DataKey::NextId, &(id + 1));

        let invoice = Invoice {
            id,
            merchant: merchant.clone(),
            amount,
            paid: 0,
            reference,
            due_date,
            created_at: env.ledger().timestamp(),
            status: Status::Pending,
        };
        save(&env, &invoice);

        InvoiceCreated {
            id,
            merchant,
            amount,
        }
        .publish(&env);
        Ok(id)
    }

    /// The payer pays (part of) an invoice directly. Funds go to the merchant.
    pub fn pay(env: Env, payer: Address, invoice_id: u64, amount: i128) -> Result<(), Error> {
        payer.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let mut invoice = load(&env, invoice_id)?;
        if is_closed(&invoice) {
            return Err(Error::InvoiceClosed);
        }
        if invoice.paid + amount > invoice.amount {
            return Err(Error::Overpayment);
        }

        token_client(&env).transfer(&payer, &invoice.merchant, &amount);
        apply_payment(&env, &mut invoice, amount);
        Ok(())
    }

    /// The operator records a deposit that arrived at the invoice's `W...`
    /// address and forwards it to the merchant. `payment_ref` identifies the
    /// deposit (a hash of its transfer event), so it can only be used once.
    /// Overpayments are kept and flagged, since the money already arrived.
    pub fn reconcile(
        env: Env,
        invoice_id: u64,
        amount: i128,
        payment_ref: BytesN<32>,
    ) -> Result<(), Error> {
        admin(&env).require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let seen = DataKey::Reconciled(payment_ref.clone());
        if env.storage().persistent().has(&seen) {
            return Err(Error::AlreadyReconciled);
        }
        let mut invoice = load(&env, invoice_id)?;
        if invoice.status == Status::Cancelled {
            return Err(Error::InvoiceClosed);
        }

        let token = token_client(&env);
        let here = env.current_contract_address();
        if token.balance(&here) < amount {
            return Err(Error::NotEnoughUnreconciledFunds);
        }

        env.storage().persistent().set(&seen, &invoice_id);
        env.storage()
            .persistent()
            .extend_ttl(&seen, TTL_THRESHOLD, TTL_BUMP);
        token.transfer(&here, &invoice.merchant, &amount);
        DepositReconciled {
            id: invoice_id,
            payment_ref,
            amount,
        }
        .publish(&env);
        apply_payment(&env, &mut invoice, amount);
        Ok(())
    }

    /// Whether a deposit reference was already reconciled.
    pub fn is_reconciled(env: Env, payment_ref: BytesN<32>) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::Reconciled(payment_ref))
    }

    /// The merchant cancels an invoice that has no payments yet.
    pub fn cancel(env: Env, invoice_id: u64) -> Result<(), Error> {
        let mut invoice = load(&env, invoice_id)?;
        invoice.merchant.require_auth();
        if invoice.paid > 0 {
            return Err(Error::AlreadyHasPayments);
        }
        if is_closed(&invoice) {
            return Err(Error::InvoiceClosed);
        }
        invoice.status = Status::Cancelled;
        save(&env, &invoice);
        InvoiceCancelled { id: invoice_id }.publish(&env);
        Ok(())
    }

    pub fn get_invoice(env: Env, invoice_id: u64) -> Result<Invoice, Error> {
        load(&env, invoice_id)
    }

    /// Number of invoices created so far (ids go from 1 to this number).
    pub fn invoice_count(env: Env) -> u64 {
        let next: u64 = env.storage().instance().get(&DataKey::NextId).unwrap();
        next - 1
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Token).unwrap()
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

fn token_client(env: &Env) -> token::Client<'_> {
    let addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    token::Client::new(env, &addr)
}

fn is_closed(invoice: &Invoice) -> bool {
    matches!(
        invoice.status,
        Status::Paid | Status::Overpaid | Status::Cancelled
    )
}

fn apply_payment(env: &Env, invoice: &mut Invoice, amount: i128) {
    invoice.paid += amount;
    invoice.status = if invoice.paid < invoice.amount {
        Status::Partial
    } else if invoice.paid == invoice.amount {
        Status::Paid
    } else {
        Status::Overpaid
    };
    save(env, invoice);
    InvoicePaid {
        id: invoice.id,
        amount,
        total_paid: invoice.paid,
        status: invoice.status,
    }
    .publish(env);
}

fn load(env: &Env, invoice_id: u64) -> Result<Invoice, Error> {
    let key = DataKey::Invoice(invoice_id);
    match env.storage().persistent().get::<_, Invoice>(&key) {
        Some(invoice) => {
            env.storage()
                .persistent()
                .extend_ttl(&key, TTL_THRESHOLD, TTL_BUMP);
            Ok(invoice)
        }
        None => Err(Error::InvoiceNotFound),
    }
}

fn save(env: &Env, invoice: &Invoice) {
    let key = DataKey::Invoice(invoice.id);
    env.storage().persistent().set(&key, invoice);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_BUMP);
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_BUMP);
}

mod test;
