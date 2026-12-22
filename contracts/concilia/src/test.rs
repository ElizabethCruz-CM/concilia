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
    client.set_profile(
        &merchant,
        &party(env, "Abarrotes Lupita", "LUPA850101AB1", "626", "53100"),
    );

    Setup {
        client,
        token,
        minter,
        contract,
        merchant,
        customer,
    }
}

fn party(env: &Env, name: &str, rfc: &str, regime: &str, zip: &str) -> Party {
    Party {
        name: String::from_str(env, name),
        rfc: String::from_str(env, rfc),
        regime: String::from_str(env, regime),
        zip: String::from_str(env, zip),
    }
}

fn public(env: &Env) -> Party {
    party(env, "Público en general", "XAXX010101000", "616", "53100")
}

fn r(env: &Env, n: u8) -> BytesN<32> {
    BytesN::from_array(env, &[n; 32])
}

fn new_invoice(env: &Env, s: &Setup, amount: i128) -> u64 {
    s.client.create_invoice(
        &s.merchant,
        &amount,
        &String::from_str(env, "F-001"),
        &0,
        &public(env),
        &s.token.address,
    )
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

    s.client.reconcile(&id, &800, &r(&env, 1), &s.token.address);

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

    s.client.reconcile(&id, &900, &r(&env, 1), &s.token.address);

    let inv = s.client.get_invoice(&id);
    assert_eq!(inv.status, Status::Overpaid);
    assert_eq!(inv.paid, 900);
}

#[test]
fn reconcile_cannot_invent_money() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 800);

    let res = s
        .client
        .try_reconcile(&id, &800, &r(&env, 1), &s.token.address);
    assert_eq!(res, Err(Ok(Error::NotEnoughUnreconciledFunds)));
}

#[test]
fn same_deposit_cannot_be_reconciled_twice() {
    let env = Env::default();
    let s = setup(&env);
    let a = new_invoice(&env, &s, 300);
    let b = new_invoice(&env, &s, 300);
    s.token
        .transfer(&s.customer, MuxedAddress::new(s.contract.clone(), a), &300);
    // Another deposit is waiting on the contract too.
    s.token
        .transfer(&s.customer, MuxedAddress::new(s.contract.clone(), b), &300);

    s.client.reconcile(&a, &300, &r(&env, 7), &s.token.address);
    assert!(s.client.is_reconciled(&r(&env, 7)));
    assert_eq!(
        s.client
            .try_reconcile(&b, &300, &r(&env, 7), &s.token.address),
        Err(Ok(Error::AlreadyReconciled))
    );
    s.client.reconcile(&b, &300, &r(&env, 8), &s.token.address);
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

#[test]
fn profile_is_stored_and_validated() {
    let env = Env::default();
    let s = setup(&env);
    let p = s.client.get_profile(&s.merchant).unwrap();
    assert_eq!(p.rfc, String::from_str(&env, "LUPA850101AB1"));
    assert_eq!(p.regime, String::from_str(&env, "626"));

    for bad in [
        party(&env, "X", "NOT-AN-RFC", "601", "53100"),
        party(&env, "X", "LUP850101AB1", "601", "531"),
        party(&env, "X", "LUP850101AB1", "6O1", "53100"),
        party(&env, "", "LUP850101AB1", "601", "53100"),
    ] {
        let res = s.client.try_set_profile(&s.merchant, &bad);
        assert_eq!(res, Err(Ok(Error::InvalidProfile)));
    }
    // A company RFC has 12 characters.
    let company = party(&env, "Lupita SA de CV", "LUP850101AB1", "601", "53100");
    s.client.set_profile(&s.merchant, &company);
    assert_eq!(s.client.get_profile(&s.merchant), Some(company));
}

#[test]
fn invoices_need_a_profile_and_a_valid_client() {
    let env = Env::default();
    let s = setup(&env);
    let stranger = Address::generate(&env);
    let f9 = String::from_str(&env, "F-9");
    let no_profile =
        s.client
            .try_create_invoice(&stranger, &100, &f9, &0, &public(&env), &s.token.address);
    assert_eq!(no_profile, Err(Ok(Error::ProfileRequired)));

    let bad = party(&env, "Cliente", "123", "616", "53100");
    let bad_client =
        s.client
            .try_create_invoice(&s.merchant, &100, &f9, &0, &bad, &s.token.address);
    assert_eq!(bad_client, Err(Ok(Error::InvalidClient)));

    let abroad = party(&env, "Client abroad", "XEXX010101000", "616", "53100");
    let id = s
        .client
        .create_invoice(&s.merchant, &100, &f9, &0, &abroad, &s.token.address);
    assert_eq!(s.client.get_invoice(&id).client, abroad);
}

#[test]
fn payments_history_records_each_method() {
    let env = Env::default();
    let s = setup(&env);
    let id = new_invoice(&env, &s, 1_000);
    s.client.pay(&s.customer, &id, &400);
    s.token
        .transfer(&s.customer, MuxedAddress::new(s.contract.clone(), id), &600);
    s.client.reconcile(&id, &600, &r(&env, 3), &s.token.address);

    let payments = s.client.get_payments(&id);
    assert_eq!(payments.len(), 2);
    assert_eq!(payments.get(0).unwrap().method, PayMethod::Direct);
    assert_eq!(payments.get(0).unwrap().amount, 400);
    assert_eq!(payments.get(1).unwrap().method, PayMethod::Deposit);
    assert_eq!(s.client.get_invoice(&id).status, Status::Paid);
}

#[test]
fn invoices_in_another_currency() {
    let env = Env::default();
    let s = setup(&env);
    let usdc_sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let usdc = TokenClient::new(&env, &usdc_sac.address());
    StellarAssetClient::new(&env, &usdc.address).mint(&s.customer, &5_000);
    let f = String::from_str(&env, "USD-1");

    // Not accepted until the admin adds it.
    let res =
        s.client
            .try_create_invoice(&s.merchant, &1_000, &f, &0, &public(&env), &usdc.address);
    assert_eq!(res, Err(Ok(Error::TokenNotAccepted)));
    s.client.add_token(&usdc.address);
    assert_eq!(s.client.tokens().len(), 2);

    let id = s
        .client
        .create_invoice(&s.merchant, &1_000, &f, &0, &public(&env), &usdc.address);
    assert_eq!(s.client.get_invoice_token(&id), usdc.address);
    let old = new_invoice(&env, &s, 100);
    assert_eq!(s.client.get_invoice_token(&old), s.token.address);

    // Direct payment moves USDC, not the base token.
    s.client.pay(&s.customer, &id, &400);
    assert_eq!(usdc.balance(&s.merchant), 400);
    assert_eq!(s.token.balance(&s.merchant), 0);

    // A deposit must be reconciled in the invoice's own currency.
    usdc.transfer(&s.customer, MuxedAddress::new(s.contract.clone(), id), &600);
    let wrong = s
        .client
        .try_reconcile(&id, &600, &r(&env, 9), &s.token.address);
    assert_eq!(wrong, Err(Ok(Error::TokenMismatch)));
    s.client.reconcile(&id, &600, &r(&env, 9), &usdc.address);
    assert_eq!(usdc.balance(&s.merchant), 1_000);
    assert_eq!(s.client.get_invoice(&id).status, Status::Paid);
}

#[test]
fn owner_role_is_separate_from_the_operator() {
    use soroban_sdk::testutils::Address as _;
    let env = Env::default();
    let s = setup(&env);
    let admin = s.client.admin();
    assert_eq!(s.client.owner(), admin);

    let owner = Address::generate(&env);
    s.client.set_owner(&owner);
    assert_eq!(s.client.owner(), owner);
    assert_eq!(s.client.admin(), admin);

    // Adding a currency now needs the owner's signature, not the operator's.
    let tok = env
        .register_stellar_asset_contract_v2(Address::generate(&env))
        .address();
    s.client.add_token(&tok);
    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, owner);
}

#[test]
fn reference_length_is_limited() {
    let env = Env::default();
    let s = setup(&env);
    let long = String::from_str(&env, &"x".repeat(65));
    let empty = String::from_str(&env, "");
    for r in [long, empty] {
        let res =
            s.client
                .try_create_invoice(&s.merchant, &100, &r, &0, &public(&env), &s.token.address);
        assert_eq!(res, Err(Ok(Error::InvalidReference)));
    }
    let ok = String::from_str(&env, &"x".repeat(64));
    s.client
        .create_invoice(&s.merchant, &100, &ok, &0, &public(&env), &s.token.address);
}

#[test]
fn owner_can_replace_the_operator_key() {
    use soroban_sdk::testutils::Address as _;
    let env = Env::default();
    let s = setup(&env);
    let old_admin = s.client.admin();
    let owner = Address::generate(&env);
    s.client.set_owner(&owner);

    let new_admin = Address::generate(&env);
    s.client.set_admin(&new_admin);
    assert_eq!(env.auths()[0].0, owner);
    assert_eq!(s.client.admin(), new_admin);
    assert_eq!(s.client.owner(), owner);
    assert_ne!(s.client.admin(), old_admin);

    // Reconciling is now signed by the new operator key.
    let id = new_invoice(&env, &s, 500);
    s.token
        .transfer(&s.customer, MuxedAddress::new(s.contract.clone(), id), &500);
    s.client.reconcile(&id, &500, &r(&env, 9), &s.token.address);
    assert_eq!(env.auths()[0].0, new_admin);
}

#[test]
fn changing_the_operator_keeps_the_default_owner() {
    use soroban_sdk::testutils::Address as _;
    let env = Env::default();
    let s = setup(&env);
    // No set_owner yet: the owner is the admin by default.
    let first = s.client.admin();
    s.client.set_admin(&Address::generate(&env));
    assert_eq!(s.client.owner(), first);
    assert_ne!(s.client.admin(), first);
}
