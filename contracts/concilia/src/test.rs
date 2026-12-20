#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, MuxedAddress as _},
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, MuxedAddress, String,
};

struct Setup<'a> {
    client: ConciliaClient<'a>,
    token: TokenClient<'a>,
    minter: StellarAssetClient<'a>,
    contract: Address,
    merchant: Address,
    customer: Address,
}

fn setup(env: &Env) -> Setup<'_> {
    env.mock_all_auths();
    let admin = Address::generate(env);
    let issuer = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let token_addr = sac.address();

    let contract = env.register(Concilia, (admin.clone(), token_addr.clone()));
    let client = ConciliaClient::new(env, &contract);
    let token = TokenClient::new(env, &token_addr);
    let minter = StellarAssetClient::new(env, &token_addr);

    let merchant = Address::generate(env);
    let customer = Address::generate(env);
    minter.mint(&customer, &10_000);

    Setup {
        client,
        token,
        minter,
        contract,
        merchant,
        customer,
    }
}

fn r(env: &Env, n: u8) -> BytesN<32> {
    BytesN::from_array(env, &[n; 32])
}

fn new_invoice(env: &Env, s: &Setup, amount: i128) -> u64 {
    s.client
        .create_invoice(&s.merchant, &amount, &String::from_str(env, "F-001"), &0)
}

#[test]
fn creates_invoices_with_increasing_ids() {
    let env = Env::default();
    let s = setup(&env);
    assert_eq!(new_invoice(&env, &s, 500), 1);
    assert_eq!(new_invoice(&env, &s, 700), 2);
    assert_eq!(s.client.invoice_count(), 2);

    let inv = s.client.get_invoice(&1);
    assert_eq!(inv.amount, 500);
    assert_eq!(inv.paid, 0);
    assert_eq!(inv.status, Status::Pending);
}

#[test]
fn full_payment_marks_invoice_paid() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 500);

    s.client.pay(&s.customer, &id, &500);

    let inv = s.client.get_invoice(&id);
    assert_eq!(inv.status, Status::Paid);
    assert_eq!(s.token.balance(&s.merchant), 500);
    assert_eq!(s.token.balance(&s.customer), 9_500);
}

#[test]
fn partial_payments_add_up() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 1_000);

    s.client.pay(&s.customer, &id, &400);
    assert_eq!(s.client.get_invoice(&id).status, Status::Partial);

    s.client.pay(&s.customer, &id, &600);
    let inv = s.client.get_invoice(&id);
    assert_eq!(inv.paid, 1_000);
    assert_eq!(inv.status, Status::Paid);
}

#[test]
fn direct_overpayment_is_rejected() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 500);

    let res = s.client.try_pay(&s.customer, &id, &501);
    assert_eq!(res, Err(Ok(Error::Overpayment)));
    assert_eq!(s.token.balance(&s.customer), 10_000);
}

#[test]
fn paid_invoice_is_closed() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 500);
    s.client.pay(&s.customer, &id, &500);

    let res = s.client.try_pay(&s.customer, &id, &1);
    assert_eq!(res, Err(Ok(Error::InvoiceClosed)));
}

#[test]
fn reconcile_forwards_a_muxed_deposit() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 800);

    // A wallet pays the invoice's own W... address (contract muxed with the id).
    let deposit_address = MuxedAddress::new(s.contract.clone(), id);
    s.token.transfer(&s.customer, &deposit_address, &800);
    assert_eq!(s.token.balance(&s.contract), 800);

    s.client.reconcile(&id, &800, &r(&env, 1));

    let inv = s.client.get_invoice(&id);
    assert_eq!(inv.status, Status::Paid);
    assert_eq!(s.token.balance(&s.merchant), 800);
    assert_eq!(s.token.balance(&s.contract), 0);
}

#[test]
fn reconcile_flags_overpayment() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 800);
    s.minter.mint(&s.contract, &900);

    s.client.reconcile(&id, &900, &r(&env, 1));

    let inv = s.client.get_invoice(&id);
    assert_eq!(inv.status, Status::Overpaid);
    assert_eq!(inv.paid, 900);
}

#[test]
fn reconcile_cannot_invent_money() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 800);

    let res = s.client.try_reconcile(&id, &800, &r(&env, 1));
    assert_eq!(res, Err(Ok(Error::NotEnoughUnreconciledFunds)));
}

#[test]
fn same_deposit_cannot_be_reconciled_twice() {
    let env = Env::default();
    let s = setup(&env);
    let a = new_invoice(&env, &s, 300);
    let b = new_invoice(&env, &s, 300);
    s.token
        .transfer(&s.customer, &MuxedAddress::new(s.contract.clone(), a), &300);
    // Another deposit is waiting on the contract too.
    s.token
        .transfer(&s.customer, &MuxedAddress::new(s.contract.clone(), b), &300);

    s.client.reconcile(&a, &300, &r(&env, 7));
    assert!(s.client.is_reconciled(&r(&env, 7)));
    assert_eq!(
        s.client.try_reconcile(&b, &300, &r(&env, 7)),
        Err(Ok(Error::AlreadyReconciled))
    );
    s.client.reconcile(&b, &300, &r(&env, 8));
    assert_eq!(s.client.get_invoice(&b).status, Status::Paid);
}

#[test]
fn cancel_only_without_payments() {
    let env = Env::default();
    let s = setup(&env);
    let a = new_invoice(&env, &s, 500);
    let b = new_invoice(&env, &s, 500);

    s.client.cancel(&a);
    assert_eq!(s.client.get_invoice(&a).status, Status::Cancelled);
    assert_eq!(
        s.client.try_pay(&s.customer, &a, &100),
        Err(Ok(Error::InvoiceClosed))
    );

    s.client.pay(&s.customer, &b, &100);
    assert_eq!(s.client.try_cancel(&b), Err(Ok(Error::AlreadyHasPayments)));
}

#[test]
fn unknown_invoice_errors() {
    let env = Env::default();
    let s = setup(&env);
    assert_eq!(
        s.client.try_get_invoice(&99),
        Err(Ok(Error::InvoiceNotFound))
    );
}
