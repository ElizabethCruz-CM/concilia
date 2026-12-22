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
    ContractExecutable, Env, String, Vec,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_BUMP: u32 = 30 * DAY_IN_LEDGERS;
/// Longest invoice reference, in bytes.
const MAX_REFERENCE: u32 = 64;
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
    /// Client (CFDI receptor).
    pub client: Party,
}

/// Fiscal data of a business or client, as a CFDI 4.0 needs it: name, RFC,
/// tax regime (SAT catalog code, e.g. "601") and fiscal address postal code.
/// Generic RFCs: XAXX010101000 (public in general) and XEXX010101000 (foreign).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Party {
    pub name: String,
    pub rfc: String,
    pub regime: String,
    pub zip: String,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum PayMethod {
    /// The client paid through `pay`.
    Direct,
    /// Money arrived at the invoice's W... address and was reconciled.
    Deposit,
}

/// One payment applied to an invoice, kept for the reconciliation report.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub amount: i128,
    pub at: u64,
    pub method: PayMethod,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    NextId,
    Invoice(u64),
    Reconciled(BytesN<32>),
    Profile(Address),
    Payments(u64),
    /// Currency of an invoice. Missing means the base token, so invoices
    /// created before multi-currency keep working after the upgrade.
    InvoiceToken(u64),
    /// Extra accepted currencies (besides the base token).
    Tokens,
    /// Who may upgrade the contract and add currencies. Missing means the admin.
    Owner,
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
    InvalidProfile = 8,
    ProfileRequired = 9,
    InvalidClient = 10,
    TokenNotAccepted = 11,
    TokenMismatch = 12,
    InvalidReference = 13,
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

    /// The merchant registers or updates its fiscal data (CFDI emisor).
    pub fn set_profile(env: Env, merchant: Address, profile: Party) -> Result<(), Error> {
        merchant.require_auth();
        if !valid_party(&profile) {
            return Err(Error::InvalidProfile);
        }
        let key = DataKey::Profile(merchant);
        env.storage().persistent().set(&key, &profile);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_BUMP);
        Ok(())
    }

    pub fn get_profile(env: Env, merchant: Address) -> Option<Party> {
        env.storage().persistent().get(&DataKey::Profile(merchant))
    }

    /// The merchant creates an invoice for a client. Returns its id, which is
    /// also the mux id of its deposit address. The merchant needs a profile.
    pub fn create_invoice(
        env: Env,
        merchant: Address,
        amount: i128,
        reference: String,
        due_date: u64,
        client: Party,
        token: Address,
    ) -> Result<u64, Error> {
        merchant.require_auth();
        if !accepts(&env, &token) {
            return Err(Error::TokenNotAccepted);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if reference.is_empty() || reference.len() > MAX_REFERENCE {
            return Err(Error::InvalidReference);
        }
        if !env
            .storage()
            .persistent()
            .has(&DataKey::Profile(merchant.clone()))
        {
            return Err(Error::ProfileRequired);
        }
        if !valid_party(&client) {
            return Err(Error::InvalidClient);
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
            client,
        };
        save(&env, &invoice);
        if token != base_token(&env) {
            let key = DataKey::InvoiceToken(id);
            env.storage().persistent().set(&key, &token);
            env.storage()
                .persistent()
                .extend_ttl(&key, TTL_THRESHOLD, TTL_BUMP);
        }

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

        token::Client::new(&env, &invoice_token(&env, invoice_id)).transfer(
            &payer,
            &invoice.merchant,
            &amount,
        );
        apply_payment(&env, &mut invoice, amount, PayMethod::Direct);
        Ok(())
    }

    /// The operator records a deposit that arrived at the invoice's `W...`
    /// address and forwards it to the merchant. `payment_ref` identifies the
    /// deposit (a hash of its transfer event), so it can only be used once.
    /// Overpayments are kept and flagged, since the money already arrived.
    /// `token` is the currency that arrived; it must be the invoice's.
    pub fn reconcile(
        env: Env,
        invoice_id: u64,
        amount: i128,
        payment_ref: BytesN<32>,
        token: Address,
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
        if token != invoice_token(&env, invoice_id) {
            return Err(Error::TokenMismatch);
        }

        let token = token::Client::new(&env, &token);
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
        apply_payment(&env, &mut invoice, amount, PayMethod::Deposit);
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

    /// Every payment applied to an invoice, oldest first.
    pub fn get_payments(env: Env, invoice_id: u64) -> Vec<Payment> {
        env.storage()
            .persistent()
            .get(&DataKey::Payments(invoice_id))
            .unwrap_or(Vec::new(&env))
    }

    /// The owner installs new contract code; invoices and profiles are kept.
    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
        owner(&env).require_auth();
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(new_wasm_hash));
    }

    /// Number of invoices created so far (ids go from 1 to this number).
    pub fn invoice_count(env: Env) -> u64 {
        let next: u64 = env.storage().instance().get(&DataKey::NextId).unwrap();
        next - 1
    }

    pub fn token(env: Env) -> Address {
        base_token(&env)
    }

    /// Currencies invoices can use: the base token first, then the added ones.
    pub fn tokens(env: Env) -> Vec<Address> {
        let mut all = Vec::from_array(&env, [base_token(&env)]);
        all.append(&extra_tokens(&env));
        all
    }

    /// The admin accepts one more currency (a Stellar asset contract).
    pub fn add_token(env: Env, token: Address) {
        owner(&env).require_auth();
        if accepts(&env, &token) {
            return;
        }
        let mut extra = extra_tokens(&env);
        extra.push_back(token);
        env.storage().instance().set(&DataKey::Tokens, &extra);
        bump_instance(&env);
    }

    /// Currency of an invoice.
    pub fn get_invoice_token(env: Env, invoice_id: u64) -> Result<Address, Error> {
        load(&env, invoice_id)?;
        Ok(invoice_token(&env, invoice_id))
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    /// Hands over the owner role (upgrades and currencies) to another key, so
    /// the operator key that runs the reconciler on a server cannot change the
    /// contract's code. Signed by the current owner.
    pub fn set_owner(env: Env, new_owner: Address) {
        owner(&env).require_auth();
        env.storage().instance().set(&DataKey::Owner, &new_owner);
        bump_instance(&env);
    }

    pub fn owner(env: Env) -> Address {
        owner(&env)
    }

    /// Replaces the operator key (the one the reconciler signs with), for
    /// example if it leaks. Signed by the owner. The public auditor detects a
    /// bad reconciliation; this lets the owner stop the key that made it.
    pub fn set_admin(env: Env, new_admin: Address) {
        let owner = owner(&env);
        owner.require_auth();
        // Pin the owner first: by default the owner is the admin, and changing
        // the admin must not move the owner role with it.
        env.storage().instance().set(&DataKey::Owner, &owner);
        env.storage().instance().set(&DataKey::Admin, &new_admin);
        bump_instance(&env);
    }
}

fn owner(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&DataKey::Owner)
        .unwrap_or_else(|| admin(env))
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

fn base_token(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Token).unwrap()
}

fn extra_tokens(env: &Env) -> Vec<Address> {
    env.storage()
        .instance()
        .get(&DataKey::Tokens)
        .unwrap_or(Vec::new(env))
}

fn accepts(env: &Env, token: &Address) -> bool {
    *token == base_token(env) || extra_tokens(env).contains(token)
}

fn invoice_token(env: &Env, invoice_id: u64) -> Address {
    env.storage()
        .persistent()
        .get(&DataKey::InvoiceToken(invoice_id))
        .unwrap_or_else(|| base_token(env))
}

fn is_closed(invoice: &Invoice) -> bool {
    matches!(
        invoice.status,
        Status::Paid | Status::Overpaid | Status::Cancelled
    )
}

// RFC: 3 (company) or 4 (person) letters, 6 digits (date), 3 alphanumerics.
fn valid_rfc(rfc: &String) -> bool {
    let len = rfc.len() as usize;
    if len != 12 && len != 13 {
        return false;
    }
    let mut buf = [0u8; 13];
    rfc.copy_into_slice(&mut buf[..len]);
    let letters = len - 9;
    let is_letter = |c: u8| c.is_ascii_uppercase() || c == b'&';
    buf[..letters].iter().all(|&c| is_letter(c))
        && buf[letters..letters + 6].iter().all(|c| c.is_ascii_digit())
        && buf[letters + 6..len]
            .iter()
            .all(|&c| c.is_ascii_uppercase() || c.is_ascii_digit())
}

fn all_digits(s: &String, len: usize) -> bool {
    if s.len() as usize != len {
        return false;
    }
    let mut buf = [0u8; 8];
    s.copy_into_slice(&mut buf[..len]);
    buf[..len].iter().all(|c| c.is_ascii_digit())
}

fn valid_party(p: &Party) -> bool {
    !p.name.is_empty()
        && p.name.len() <= 120
        && valid_rfc(&p.rfc)
        && all_digits(&p.regime, 3)
        && all_digits(&p.zip, 5)
}

fn apply_payment(env: &Env, invoice: &mut Invoice, amount: i128, method: PayMethod) {
    let key = DataKey::Payments(invoice.id);
    let mut payments: Vec<Payment> = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or(Vec::new(env));
    payments.push_back(Payment {
        amount,
        at: env.ledger().timestamp(),
        method,
    });
    env.storage().persistent().set(&key, &payments);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_BUMP);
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
