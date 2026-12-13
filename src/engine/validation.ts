import {
  kinds,
  labels,
  type Kind,
  type Inputs,
  type Mapping,
  type Txn,
  type Check,
  type Options,
} from "../types/recon";
import { paise, percent } from "./currency";
export function mappingIssue(k: Kind, m: Mapping) {
  const assigned = Object.values(m).filter(Boolean);
  if (new Set(assigned).size !== assigned.length)
    return "Use each source column once.";
  if (k === "bank") {
    if (!m.Date) return "Map the transaction date.";
    if (m.Amount && (m.Debit || m.Credit))
      return "Use either Amount or Debit / Credit. Set unused columns to Ignore.";
    if (!m.Amount && !m.Debit && !m.Credit)
      return "Map a signed Amount or separate Debit / Credit columns.";
  } else if (k === "gateway") {
    if (!m.Settlement || !m.Date || !m.Amount)
      return "Map Settlement, Date and gross Amount.";
  } else if (
    !m.GSTIN ||
    !m.Invoice ||
    !["Tax", "IGST", "CGST", "SGST", "Cess"].some((key) => m[key])
  )
    return "Map GSTIN, Invoice and the tax total or components.";
  return "";
}
export function sourceIssue(inputs: Inputs) {
  if (!inputs.bank && !inputs.gateway && !inputs.purchases && !inputs.gstr)
    return "Choose a bank statement or a pair of GST files to begin.";
  if (inputs.gateway && !inputs.bank)
    return "Add the bank statement for these payouts.";
  if (inputs.purchases && !inputs.gstr)
    return "Add the GSTR-2B statement for the same period.";
  if (inputs.gstr && !inputs.purchases)
    return "Add the purchase register for the same period.";
  for (const kind of kinds) {
    const value = inputs[kind];
    if (!value) continue;
    const issue = mappingIssue(kind, value.map);
    if (issue) return labels[kind] + " · " + issue;
  }
  return "";
}
export function optionIssue(o: Options) {
  try {
    if (!/^\d+(\.\d{1,2})?$/.test(o.tolerance) || paise(o.tolerance) < 0n)
      return "Enter a nonnegative tolerance with up to two decimals.";
    if (o.estimate) {
      percent(0n, o.fee);
      percent(0n, o.gst);
    }
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}
export function summarize(kind: Kind, rows: Txn[]): Check {
  let start = "",
    end = "",
    missingRefs = 0;
  for (const r of rows) {
    if (!r.ref) missingRefs++;
    if (r.date && (!start || r.date < start)) start = r.date;
    if (r.date > end) end = r.date;
  }
  return { kind, count: rows.length, start, end, missingRefs };
}
