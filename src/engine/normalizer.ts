import Papa from "papaparse";
import { labels, type Kind, type Mapping, type Txn } from "../types/recon";
import { paise, abs } from "./currency";
import { dateOf } from "./dates";
import { utr } from "./utr";

const names: Record<string, string> = {
  Date: "date|txndate|transactiondate|valuedate|transactionposteddate|settledat|createdat|settlementdate|invoicedate|invoicedt",
  Description:
    "description|narration|transactionremarks|remarks|particulars|details|transactiondescription",
  Vendor:
    "vendor|merchant|name|suppliername|tradename|tradenameofthesupplier|tradelegalname|customername",
  UTR: "utr|rrn|reference|refno|referenceno|referencenumber|chqrefno|chequeno|refnochequeno|settlementutr|upireferenceid|utrnumber",
  Amount: "amount|amountinr|transactionamount|gross|grossamount|paymentamount",
  Debit:
    "debit|withdrawal|withdrawalamt|withdrawalamount|withdrawalamountinr|debitamount|debitamountinr|debitinr",
  Credit:
    "credit|deposit|depositamt|depositamount|depositamountinr|creditamount|creditamountinr|creditinr",
  Settlement: "settlementid|settlement|batchid|paymentid",
  Fee: "fee|fees|gatewayfee|tdr|servicefee",
  Tax: "tax|gst|gstamount|taxamount|gstontdr|gstonfee|feetax|totaltax|totaltaxamount|totalgst",
  Refund: "refund|refunds|refundamount",
  Adjustment: "adjustment|adjustments|adjustmentamount",
  GSTIN: "gstin|suppliergstin|gstinofsupplier|gstinofthesupplier|gstinofvendor",
  Invoice: "invoice|invoiceno|invoicenumber|invoiceref|invoicereference",
  IGST: "igst|integratedtax|integratedtaxamount|igstamount",
  CGST: "cgst|centraltax|centraltaxamount|cgstamount",
  SGST: "sgst|stateuttax|statetax|sgstamount|sgstutgst",
  Cess: "cess|cessamount",
};
const taxFields = [
  "GSTIN",
  "Invoice",
  "Date",
  "Vendor",
  "Tax",
  "IGST",
  "CGST",
  "SGST",
  "Cess",
];
export const fields: Record<Kind, string[]> = {
  bank: ["Date", "Description", "UTR", "Vendor", "Amount", "Debit", "Credit"],
  gateway: [
    "Settlement",
    "Date",
    "Amount",
    "UTR",
    "Vendor",
    "Fee",
    "Tax",
    "Refund",
    "Adjustment",
  ],
  purchases: taxFields,
  gstr: taxFields,
};
export function detect(kind: Kind, headers: string[]): Mapping {
  // Prefer settlement-level fields even when payment-level fields appear first.
  const columns = new Map(
    headers.map((h) => [h.toLowerCase().replace(/[^a-z0-9]/g, ""), h]),
  );
  const preferred: Record<string, string[]> =
    kind === "gateway"
      ? {
          UTR: ["settlementutr"],
          Date: ["settlementdate", "settledat"],
          Amount: ["grossamount", "gross", "paymentamount"],
        }
      : {};
  return Object.fromEntries(
    fields[kind].map((f) => {
      const aliases = [...(preferred[f] ?? []), ...names[f].split("|")];
      return [f, aliases.map((k) => columns.get(k)).find(Boolean) ?? ""];
    }),
  );
}
function parse(text: string, preview = 0) {
  const { data, errors } = Papa.parse<string[]>(text, {
    delimiter: ",",
    preview,
    skipEmptyLines: "greedy",
  });
  if (errors.length) throw Error(errors[0].message);
  const headers = data.shift()?.map((x) => x.trim()) || [];
  if (
    !headers.length ||
    headers.some((h) => !h) ||
    new Set(headers).size !== headers.length
  )
    throw Error("Use a single row of unique, nonempty headers.");
  return { headers, data };
}
export const inspect = (text: string) => parse(text, 1).headers;
export function normalize(
  kind: Kind,
  text: string,
  file = labels[kind],
  override?: Mapping,
): Txn[] {
  const { headers, data } = parse(text);
  if (!data.length) throw Error(file + " needs at least one data row.");
  const map = override || detect(kind, headers);
  const selected = Object.values(map).filter(Boolean);
  if (new Set(selected).size !== selected.length)
    throw Error("Map each column only once.");
  const taxDoc = kind === "purchases" || kind === "gstr";
  if (taxDoc && !["Tax", "IGST", "CGST", "SGST", "Cess"].some((k) => map[k]))
    throw Error(file + " needs a documented tax column.");
  if (!taxDoc && !map.Date) throw Error(file + " needs a Date column.");
  if (kind === "bank" && map.Amount && (map.Debit || map.Credit))
    throw Error(
      "Choose either signed Amount or separate Debit and Credit columns.",
    );
  return data.map((values, i) => {
    try {
      if (values.length !== headers.length)
        throw Error(
          "Column count differs from header. Quote amounts containing commas.",
        );
      const raw = Object.fromEntries(headers.map((h, i) => [h, values[i]]));
      const get = (f: string) => raw[map[f]]?.trim() || "";
      const need = (f: string) => {
        if (!get(f)) throw Error("Missing " + f);
        return get(f);
      };
      const value = (f: string) => (get(f) ? paise(get(f)) : 0n);
      const positive = (f: string) => {
        const v = value(f);
        if (v < 0n) throw Error(f + " must be positive");
        return v;
      };
      const dt =
        taxDoc && !get("Date") ? { date: "", time: 0 } : dateOf(need("Date"));
      const description = get("Description");
      const supplied = get("UTR").toUpperCase();
      const explicitRef =
        /^[-_A-Z0-9]{6,40}$/.test(supplied) &&
        /\d/.test(supplied) &&
        !/^0+$/.test(supplied)
          ? supplied
          : "";
      const tagged = utr(description);
      const ref = utr(supplied) || tagged || explicitRef;
      const common = {
        kind,
        file,
        row: i + 2,
        raw,
        ...dt,
        description,
        ref,
        vendor: get("Vendor") || description,
        id: "",
        fee: 0n,
        tax: 0n,
        refund: 0n,
        adjustment: 0n,
        explicit: false,
      };
      if (taxDoc) {
        const gstin = need("GSTIN").toUpperCase();
        if (!/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin))
          throw Error("Expected a 15-character GSTIN");
        const components = ["IGST", "CGST", "SGST", "Cess"].filter((f) =>
          get(f),
        );
        const sum = components.reduce((n, k) => n + positive(k), 0n);
        if (!components.length && !get("Tax"))
          throw Error("Missing documented tax");
        if (components.length && get("Tax") && sum !== value("Tax"))
          throw Error("Tax differs from its components");
        const id = need("Invoice").toUpperCase();
        return {
          ...common,
          id,
          ref: gstin,
          amount: get("Tax") ? positive("Tax") : sum,
        };
      }
      if (kind === "gateway") {
        const gross = paise(need("Amount"));
        if (gross < 0n) throw Error("Use Refund for returns");
        return {
          ...common,
          id: need("Settlement"),
          amount: gross,
          fee: positive("Fee"),
          tax: positive("Tax"),
          refund: positive("Refund"),
          adjustment: value("Adjustment"),
          explicit: !!(get("Fee") || get("Tax")),
        };
      }
      const credit = value("Credit"),
        debit = value("Debit");
      if ((credit && debit) || credit < 0n || /\bcr\.?$/i.test(get("Debit")))
        throw Error("Check debit / credit direction");
      const amount = map.Amount ? paise(need("Amount")) : credit - abs(debit);
      if (!amount) throw Error("Map a nonzero Amount or Debit / Credit.");
      return { ...common, amount };
    } catch (e) {
      throw Error(file + " · row " + (i + 2) + " · " + (e as Error).message);
    }
  });
}
