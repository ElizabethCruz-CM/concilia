import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { audit, type Deposit, isProblem, refOf, type Reconciliation } from "./audit";
import { TOKEN_ID, USDC_ID } from "./config";

const dep = (n: number, over: Partial<Deposit> = {}): Deposit => ({
  ref: refOf(`ev-${n}`), invoice: BigInt(n), amount: 30_000_000n, token: USDC_ID, tx: `dtx${n}`, ledger: 100_000 + n, at: "", ...over,
});
const rec = (d: Deposit, over: Partial<Reconciliation> = {}): Reconciliation => ({
  ref: d.ref, invoice: d.invoice, amount: d.amount, tx: `rtx`, ledger: d.ledger + 5, at: "", ...over,
});
const usdc = () => USDC_ID;

describe("public auditor", () => {
  it("uses the same reference as the reconciler (sha256 of the event id)", () => {
    const id = "0004418811248615424-0000000001";
    expect(refOf(id)).toBe(createHash("sha256").update(id).digest("hex"));
  });

  it("accepts a reconciliation that matches its deposit", () => {
    const d = dep(4);
    const [row] = audit([d], [rec(d)], usdc, 1);
    expect(row.check).toBe("ok");
  });

  it("flags money credited to another invoice", () => {
    const d = dep(4);
    expect(audit([d], [rec(d, { invoice: 2n })], usdc, 1)[0].check).toBe("wrong_invoice");
  });

  it("flags a changed amount", () => {
    const d = dep(4);
    expect(audit([d], [rec(d, { amount: 99n })], usdc, 1)[0].check).toBe("wrong_amount");
  });

  it("flags a deposit in another currency than the invoice", () => {
    const d = dep(4, { token: TOKEN_ID });
    expect(audit([d], [rec(d)], usdc, 1)[0].check).toBe("wrong_token");
  });

  it("flags a reconciliation with no real deposit, unless the deposit could be older than the history", () => {
    const fake = rec(dep(7), { ledger: 500_000 });
    expect(audit([], [fake], usdc, 1)[0].check).toBe("no_deposit");
    const early = rec(dep(7), { ledger: 1_000 });
    expect(audit([], [early], usdc, 900)[0].check).toBe("unverifiable");
  });

  it("lists deposits nobody reconciled, and dust apart", () => {
    const rows = audit([dep(5), dep(6, { amount: 10n })], [], usdc, 1);
    expect(rows.map((r) => r.check).sort()).toEqual(["dust", "pending"]);
  });

  it("puts problems first", () => {
    const a = dep(1);
    const b = dep(2);
    const rows = audit([a, b], [rec(a), rec(b, { amount: 1n })], usdc, 1);
    expect(isProblem(rows[0].check)).toBe(true);
    expect(rows[1].check).toBe("ok");
  });
});
