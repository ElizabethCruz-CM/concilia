import { StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { folio, receiptXml } from "./report";
import {
  CONTRACT_ID, depositAddress, type Invoice, type Party, RFC_FOREIGN, RFC_PUBLIC, RFC_RE, toUnits, validParty,
} from "./stellar";

const client: Party = { name: "Taquería El Güero", rfc: "TEG900215K21", regime: "601", zip: "06000" };
const invoice = (over: Partial<Invoice> = {}): Invoice => ({
  id: 7n, merchant: "G...", amount: 25_000_000n, paid: 10_000_000n, reference: "F-2026-007", due_date: 0n,
  created_at: 1_766_000_000n, status: "Partial", client, token: "", unit: "USDC", ...over,
});

describe("deposit address (W…)", () => {
  it("is the contract plus the invoice id as a muxed contract address", () => {
    const w = depositAddress(42n);
    expect(w.startsWith("W")).toBe(true);
    const raw = StrKey.decodeMuxedContract(w);
    expect(StrKey.encodeContract(raw.subarray(0, 32) as never)).toBe(CONTRACT_ID);
    expect(new DataView(raw.buffer, raw.byteOffset).getBigUint64(32)).toBe(42n);
  });

  it("is different for every invoice", () => {
    expect(depositAddress(1n)).not.toBe(depositAddress(2n));
  });
});

describe("amounts", () => {
  it("reads plain amounts with 7 decimals", () => {
    expect(toUnits("250")).toBe(2_500_000_000n);
    expect(toUnits("0.5")).toBe(5_000_000n);
    expect(toUnits("0.0000001")).toBe(1n);
  });

  it("understands the comma as thousands or as decimal", () => {
    expect(toUnits("1,000.50")).toBe(10_005_000_000n);
    expect(toUnits("1,250")).toBe(12_500_000_000n);
    expect(toUnits("12,5")).toBe(125_000_000n);
    expect(toUnits(" 1 000.25 ")).toBe(10_002_500_000n);
  });

  it("rejects what is not an amount", () => {
    for (const bad of ["", "abc", "1.2.3", "-5", "1.00000001", "1e3"]) expect(() => toUnits(bad)).toThrow();
  });
});

describe("fiscal data", () => {
  it("accepts company and person RFCs and the SAT generic ones", () => {
    for (const rfc of ["TEG900215K21", "CUSE040423AB1", RFC_PUBLIC, RFC_FOREIGN, "Ñ&A900101AB1"]) expect(RFC_RE.test(rfc)).toBe(true);
  });

  it("rejects malformed RFCs", () => {
    for (const rfc of ["", "ABC", "teg900215k21", "TEG9002151K21X", "TEG90021AK21"]) expect(RFC_RE.test(rfc)).toBe(false);
  });

  it("needs name, RFC, 3-digit regime and 5-digit ZIP", () => {
    expect(validParty(client)).toBe(true);
    expect(validParty({ ...client, name: "  " })).toBe(false);
    expect(validParty({ ...client, regime: "61" })).toBe(false);
    expect(validParty({ ...client, zip: "6000" })).toBe(false);
  });
});

describe("receipt XML", () => {
  it("numbers the folio and says it is not a CFDI", () => {
    expect(folio(7n)).toBe("CONC-000007");
    const xml = receiptXml(invoice(), null, []);
    expect(xml).toContain('Folio="CONC-000007"');
    expect(xml).toContain("NO es un CFDI");
    expect(xml).toContain('Total="2.50" Pagado="1.00" Saldo="1.50"');
    expect(xml).toContain("<concilia:Pagos/>");
  });

  it("escapes what the user typed, so the XML cannot be broken", () => {
    const xml = receiptXml(invoice({ reference: 'A"<b>&' }), { ...client, name: 'Tacos "<x>" & Co' }, []);
    expect(xml).toContain('Referencia="A&quot;&lt;b&gt;&amp;"');
    expect(xml).toContain('Nombre="Tacos &quot;&lt;x&gt;&quot; &amp; Co"');
    expect(new DOMParser().parseFromString(xml, "application/xml").querySelector("parsererror")).toBeNull();
  });

  it("lists each payment with its Stellar transaction", () => {
    const xml = receiptXml(invoice({ paid: 25_000_000n, status: "Paid" }), null, [
      { invoice: 7n, amount: 25_000_000n, at: 1_766_100_000n, method: "Deposit", txHash: "ab".repeat(32) },
    ]);
    expect(xml).toContain('Metodo="DepositoDireccionW" Monto="2.50"');
    expect(xml).toContain(`Transaccion="${"ab".repeat(32)}"`);
    expect(xml).toContain('Saldo="0.00"');
  });
});
