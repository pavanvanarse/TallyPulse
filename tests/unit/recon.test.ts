import { expect, it, describe } from "vitest";
import { abs, money, paise, percent } from "../../src/engine/currency";
import { dateOf } from "../../src/engine/dates";
import { similar, utr } from "../../src/engine/utr";
import { inspect, normalize } from "../../src/engine/normalizer";
import { reconcile } from "../../src/engine/matcher";
import { csv } from "../../src/engine/exporter";
import { defaults, kinds, type Txn } from "../../src/types/recon";
import { sample, samples } from "../../src/data/samples";
import Papa from "papaparse";
describe("INR", () => {
  it.each([
    ["₹ 1,45,200.50 Cr", 14520050n],
    ["12,34,567.00 Dr", -123456700n],
    ["(4,500.00)", -450000n],
    ["INR 0.1", 10n],
    ["-₹ 56", -5600n],
    ["987654321098765432.01", 98765432109876543201n],
  ] as const)("parses %s", (s, n) => expect(paise(s)).toBe(n));
  it.each([
    "",
    "1.234",
    "1e5",
    "1,2,345",
    "-1 Cr",
    "(10) cr",
    "--4",
    "(4",
    "+2 Dr",
    "12.",
  ])("rejects %s", (x) => expect(() => paise(x)).toThrow());
  it("formats and rounds", () => {
    expect(money(-14520050n)).toBe("−₹1,45,200.50");
    expect(percent(25n, "2")).toBe(1n);
    expect(() => percent(1n, "101")).toThrow();
    expect(abs(0n)).toBe(0n);
  });
});
it.each(["03/02/26", "03/02/2026", "03-Feb-2026", "2026-02-03 11:34"])(
  "normalizes %s",
  (s) => expect(dateOf(s).date).toBe("2026-02-03"),
);
it.each(["29/02/23", "bad", "99/99/20", "2026-01-01 24:45", "3/feb/9"])(
  "rejects %s",
  (s) => expect(() => dateOf(s)).toThrow(),
);
it("prefers a structured UPI reference", () => {
  expect(utr("UPI/412983746192/DR/ZOMATO/HDFC0000123")).toBe("412983746192");
  expect(utr("1234567890123")).toBe("");
  expect(utr("ID000000000000")).toBe("");
  expect(utr("123456789012 123456789011")).toBe("");
  expect(utr("RRN-000000000011")).toBe("000000000011");
  expect(similar("alpha", "alpha")).toBe(1);
  expect(similar("A", "A")).toBe(0);
});
const fixture = (i: number) =>
  kinds.flatMap((k) => {
    const src = sample(i)[k];
    return src ? normalize(k, String(src.file)) : [];
  });
const gateway = fixture(0)
  .filter((r) => r.kind === "gateway")
  .slice(0, 2);
const credit = fixture(0)[0];
const txn = (change: Partial<Txn>) => ({ ...credit, ...change });
it.each([0, 1, 2])("reads sample %i", (i) =>
  expect(fixture(i)).toHaveLength(samples[i].size),
);
it("retains structured source rows and computes shortfall", () => {
  const rows = reconcile(fixture(0));
  expect(rows[0]).toMatchObject({
    status: "Shortfall",
    amount: 10000n,
    flow: {
      gross: 1000000n,
      fee: 20000n,
      tax: 3600n,
      expected: 976400n,
      received: 966400n,
    },
  });
  expect(rows[0].sources.map((s) => s.row)).toEqual([2, 3, 2]);
  expect(rows.find((x) => x.potential)?.potential).toBe(180000n);
  expect(
    rows.some((x) => x.title === "INV-2049" && x.status === "Matched"),
  ).toBe(true);
});
it("applies refunds and signed adjustments, leaves two candidates unassigned", () => {
  const rows = reconcile(fixture(1));
  expect(rows.find((x) => x.title === "set_MAR08_01")).toMatchObject({
    status: "Matched",
    amount: 931400n,
  });
  expect(rows.find((x) => x.status === "Review")?.sources).toHaveLength(3);
  expect(rows.filter((x) => x.status === "Unmatched")).toHaveLength(2);
});
it("requires review of estimated fees", () => {
  const rows = reconcile(
    [
      ...gateway.map((r) => ({ ...r, explicit: false, fee: 0n, tax: 0n })),
      txn({ amount: 976400n }),
    ],
    { ...defaults, estimate: true },
  );
  expect(rows[0]).toMatchObject({
    status: "Review",
    flow: { expected: 976400n, estimate: true },
  });
  expect(rows.find((x) => x.status === "Matched")).toBeUndefined();
  expect(() => reconcile([], { ...defaults, tolerance: "-5" })).toThrow();
});
it("does not double-use a credit or claim a contested reference", () => {
  for (const xs of [
    [...gateway, credit, credit],
    [...gateway, { ...gateway[0], id: "other" }, credit],
    [gateway[0], { ...gateway[1], ref: "111111111111" }, credit],
  ]) {
    const rows = reconcile(xs);
    expect(rows.some((r) => r.status === "Review")).toBe(true);
    expect(rows.some((r) => r.flow?.received !== undefined)).toBe(false);
  }
});
it("handles surplus and missing settlements", () => {
  expect(reconcile([...gateway, txn({ amount: 1000000n })])[0].status).toBe(
    "Surplus",
  );
  expect(reconcile(gateway)[0].status).toBe("Unmatched");
  expect(
    reconcile([...gateway, txn({ ref: "other", amount: 976400n })]).every(
      (r) => r.status === "Unmatched",
    ),
  ).toBe(true);
});
it("pairs reversals before duplicate review", () => {
  const rows = reconcile(fixture(2));
  expect(rows.filter((r) => r.status === "Reversed")).toHaveLength(1);
  expect(rows.filter((r) => r.status === "Duplicate?")).toHaveLength(1);
  expect(rows.filter((r) => r.status === "Reversal?")).toHaveLength(1);
  const d = txn({ amount: -1500n, description: "UPI FAILED" });
  expect(
    reconcile([
      d,
      txn({
        amount: 1500n,
        time: d.time + 49 * 3600000,
        description: "IMPS-REV",
      }),
    ]).filter((x) => x.status === "Reversal?"),
  ).toHaveLength(2);
});
it("does not infer potential ITC from missing files, repeated invoices or differences", () => {
  const p = fixture(0).find((x) => x.kind === "purchases")!;
  const tax = { ...p, kind: "gstr" as const, amount: 3n };
  for (const xs of [[p], [tax], [p, tax], [p, p, tax]])
    expect(reconcile(xs)[0]).toMatchObject({
      status: "GST review",
      potential: undefined,
    });
  expect(
    reconcile([p, { ...tax, ref: "29ABCDE1234F1Z5" }]).find((r) => r.potential)
      ?.potential,
  ).toBe(p.amount);
});
it("supports manual mapping and quoted INR", () => {
  const text = 'D,Value,Note\n01-02-2026,"1,200.40 Dr",UPI/000123400123/tea';
  expect(inspect(text)).toEqual(["D", "Value", "Note"]);
  expect(
    normalize("bank", text, "a.csv", {
      Date: "D",
      Amount: "Value",
      Description: "Note",
    })[0],
  ).toMatchObject({ amount: -120040n, ref: "000123400123" });
});
it.each([
  "Date,Debit,Credit\n01/01/25,1,2",
  "Date,Amount\n01/01/26,0",
  "Date,Amount,Debit\n01/01/26,1,1",
  "Date,Amount\n01/01/26,1,1",
  "Date,Date\n1,1",
  "Date,Amount",
  "x,y\n1,1",
  'Date,Amount\n"a,1',
])("catches invalid input %s", (s) =>
  expect(() => normalize("bank", s)).toThrow(),
);
it("validates gateway and tax rows", () => {
  expect(() =>
    normalize("gateway", "Settlement ID,Date,Amount\na,01/01/26,-22"),
  ).toThrow();
  expect(() =>
    normalize("gateway", "Settlement ID,Date,Amount,Fee\na,01/01/26,22,-1"),
  ).toThrow();
  const text = "GSTIN,Invoice,Tax,IGST\n27ABCDE1234F1Z5,A,10,";
  expect(normalize("gstr", text)[0].amount).toBe(1000n);
  for (const x of [
    text + "9",
    text.replace("10", ""),
    text.replace("27A", "A"),
    text.replace(",A,", ",,"),
    "Invoice,Date\nA,1",
  ])
    expect(() => normalize("gstr", x)).toThrow();
});
it("neutralizes formulas after CSV parsing", () => {
  for (const title of [
    "=2+2",
    " +SUM(1,2)",
    "-1+2",
    "@x",
    '\t=HYPERLINK("test")',
    "\r\n=5",
    "＝1",
  ]) {
    const text = csv([{ ...reconcile([...gateway, credit])[0], title }]);
    const cells = Papa.parse<string[]>(text).data[1];
    expect(cells[1]).toBe("'" + title);
    expect(cells[4]).toBe("100.00");
    expect(JSON.parse(cells[14])).toHaveLength(3);
  }
  expect(csv(reconcile([txn({ amount: -15n })]))).toContain("0.15");
});

it("prioritizes batch identifiers, dates and references over payment fields", () => {
  const rows = normalize(
    "gateway",
    "payment_id,created_at,utr,amount,settlement_id,settled_at,settlement_utr,gross_amount\npay_A,01/03/26,311111111111,90,set_A,08/03/26,322222222222,100",
  );
  expect(rows[0]).toMatchObject({
    id: "set_A",
    ref: "322222222222",
    amount: 10000n,
    date: "2026-03-08",
  });
});
it("finds only plausible credits within a mixed day of activity", () => {
  const deposits = [10000n, 50000n, 976399n, 977000n].map((amount) =>
    txn({ amount, ref: "" }),
  );
  const result = reconcile([...gateway, ...deposits]).find(
    (r) => r.status === "Review",
  );
  expect(result?.sources).toHaveLength(3);
  expect(result?.sources[2]).toBe(deposits[2]);
  expect(utr("UPI/000000000000/DR")).toBe("");
});
