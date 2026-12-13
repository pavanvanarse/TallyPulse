import { expect, it } from "vitest";
import {
  mappingIssue,
  sourceIssue,
  optionIssue,
  summarize,
} from "../../src/engine/validation";
import { defaults, type Input } from "../../src/types/recon";
import { normalize } from "../../src/engine/normalizer";
const file = new File(["test"], "bank.csv");
const bank: Input = {
  file,
  headers: ["A", "B"],
  map: { Date: "A", Amount: "B" },
};
it("requires a supported combination", () => {
  expect(sourceIssue({})).toContain("Choose");
  expect(sourceIssue({ gateway: bank })).toContain("bank");
  expect(sourceIssue({ purchases: bank })).toContain("GSTR-2B");
  expect(sourceIssue({ gstr: bank })).toContain("purchase register");
  expect(sourceIssue({ bank })).toBe("");
  expect(sourceIssue({ bank, gateway: bank })).toContain("Settlement");
});
it("rejects incomplete or conflicting mappings", () => {
  expect(mappingIssue("bank", {})).toContain("date");
  expect(mappingIssue("bank", { Date: "A" })).toContain("Amount");
  expect(
    mappingIssue("bank", { Date: "A", Credit: "B", Amount: "C" }),
  ).toContain("either");
  expect(mappingIssue("bank", { Date: "A", Amount: "A" })).toContain("once");
  expect(mappingIssue("gstr", { GSTIN: "A", Invoice: "B" })).toContain("tax");
  expect(
    mappingIssue("purchases", { GSTIN: "A", Invoice: "B", CGST: "C" }),
  ).toBe("");
});
it("validates optional simulations and tolerance", () => {
  expect(optionIssue(defaults)).toBe("");
  expect(optionIssue({ ...defaults, estimate: true })).toBe("");
  expect(optionIssue({ ...defaults, estimate: true, fee: "-5" })).toContain(
    "percentage",
  );
  expect(optionIssue({ ...defaults, tolerance: "-1" })).toContain("tolerance");
});
it("derives review facts only from parsed inputs", () => {
  const rows = normalize(
    "bank",
    "Date,Amount,UTR\n01/03/26,2,\n02/02/26,1,412300000001",
  );
  expect(summarize("bank", rows)).toEqual({
    kind: "bank",
    count: 2,
    missingRefs: 1,
    start: "2026-02-02",
    end: "2026-03-01",
  });
});
