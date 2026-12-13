import { abs, money, paise, percent } from "./currency";
import { similar, vendorKey } from "./utr";
import {
  defaults,
  statuses,
  type Flow,
  type Options,
  type Result,
  type Status,
  type Txn,
} from "../types/recon";

function group<T>(rows: T[], key: (x: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(row);
  }
  return map;
}
const day = 86400000;
const isRev = (x: Txn) =>
  /\b(?:REV(?:ERSAL|ERSED)?|REVERSED|REVERSE)\b/i.test(
    x.description.replaceAll("_", " "),
  );
function rollup(rows: Txn[], options: Options): Flow {
  const sum = (field: "fee" | "tax" | "amount" | "adjustment" | "refund") =>
    rows.reduce((n, r) => n + r[field], 0n);
  const gross = sum("amount"),
    refund = sum("refund"),
    adjustment = sum("adjustment");
  const estimate = options.estimate && !rows.some((r) => r.explicit);
  const fee = estimate ? percent(gross, options.fee) : sum("fee");
  const tax = estimate ? percent(fee, options.gst) : sum("tax");
  return {
    gross,
    fee,
    tax,
    refund,
    adjustment,
    estimate,
    expected: gross - fee - tax - refund + adjustment,
  };
}

export function reconcile(
  all: Txn[],
  options = defaults,
  progress: (value: number) => void = () => {},
): Result[] {
  const output: Result[] = [];
  const used = new Set<Txn>();
  const bank = all
    .filter((r) => r.kind === "bank")
    .sort((a, b) => a.time - b.time);
  const spend = bank.filter((r) => r.amount < 0n);
  const bankResult = (status: Status, rows: Txn[], note: string) => {
    const r = rows[0];
    rows.forEach((t) => used.add(t));
    output.push({
      status,
      title: r.vendor || "Bank movement",
      date: r.date,
      ref: r.ref,
      amount: abs(r.amount),
      note,
      sources: rows,
    });
  };
  const index = group(
    spend.filter((r) => r.ref),
    (r) => r.ref,
  );
  for (const cr of bank.filter((r) => r.amount > 0n && isRev(r))) {
    const hits = (index.get(cr.ref) || []).filter(
      (x) =>
        !used.has(x) &&
        cr.amount === -x.amount &&
        cr.time >= x.time &&
        cr.time - x.time <= 2 * day,
    );
    if (hits.length === 1)
      bankResult(
        "Reversed",
        [hits[0], cr],
        "Equal and opposite amounts with the same reference within 48 hours.",
      );
    else
      bankResult(
        "Reversal?",
        [cr],
        "Reversal credit without a unique corresponding debit within 48 hours.",
      );
  }
  for (const d of spend)
    if (
      !used.has(d) &&
      (/\b(?:FAILED|FAILURE)\b/i.test(d.description) || isRev(d))
    )
      bankResult(
        "Reversal?",
        [d],
        "No linked reversal credit found for this debit.",
      );
  const remaining = spend.filter(
    (d) => !used.has(d) && d.ref && vendorKey(d.vendor),
  );
  for (const rows of group(
    remaining,
    (r) => vendorKey(r.vendor) + "|" + r.amount,
  ).values()) {
    for (let i = 0; i < rows.length;) {
      let j = i + 1;
      while (j < rows.length && rows[j].time - rows[i].time <= day) j++;
      const repeats = rows.slice(i, j);
      if (new Set(repeats.map((r) => r.ref)).size > 1) {
        bankResult(
          "Duplicate?",
          repeats,
          "Same vendor and amount, distinct references within 24 hours. Verify these were separate orders.",
        );
        i = j;
      } else i++;
    }
  }
  progress(51);
  const credits = bank.filter((x) => x.amount > 0n && !used.has(x));
  const refs = group(
    credits.filter((r) => r.ref),
    (r) => r.ref,
  );
  const batches = [
    ...group(
      all.filter((x) => x.kind === "gateway"),
      (r) => r.id,
    ).values(),
  ].map((rows) => {
    const keys = [...new Set(rows.map((r) => r.ref).filter(Boolean))];
    return { rows, keys, flow: rollup(rows, options) };
  });
  const claims = group(
    batches.flatMap((b) => b.keys),
    (k) => k,
  );
  const tolerance = paise(options.tolerance);
  if (tolerance < 0n) throw Error("Tolerance must be nonnegative.");
  const byDay = group(
    credits.filter((c) => !claims.has(c.ref)),
    (c) => String(Math.floor(c.time / day)),
  );
  for (const bucket of byDay.values()) {
    bucket.sort((a, b) =>
      a.amount === b.amount ? 0 : a.amount < b.amount ? -1 : 1,
    );
  }
  for (const { rows, keys, flow } of batches) {
    const first = rows[0],
      ref = keys.join(", ");
    const report = (
      status: Status,
      note: string,
      matches: Txn[] = [],
      amount = flow.expected,
    ) => {
      output.push({
        status,
        note,
        amount,
        flow,
        ref,
        date: first.date,
        title: first.id,
        sources: [...rows, ...matches],
      });
    };
    const hits = keys.flatMap((k) => refs.get(k) || []);
    if (
      keys.length > 1 ||
      hits.length > 1 ||
      (claims.get(ref)?.length || 0) > 1
    ) {
      report(
        "Review",
        "Conflicting or repeated references. " +
          hits.length +
          " bank candidate(s). No credit assigned.",
        hits,
      );
      continue;
    }
    if (hits.length === 1) {
      const credit = hits[0];
      if (flow.estimate) {
        report(
          "Review",
          "Reference matches. Using example rates of " +
            options.fee +
            "% fee and " +
            options.gst +
            "% tax on the fee. Difference " +
            money(abs(credit.amount - flow.expected)) +
            ". Verify deductions before linking.",
          [credit],
        );
        continue;
      }
      used.add(credit);
      flow.received = credit.amount;
      const delta = flow.expected - credit.amount;
      report(
        delta > 0n ? "Shortfall" : delta < 0n ? "Surplus" : "Matched",
        delta
          ? "The settlement reference matches. The bank credit is " +
              money(abs(delta)) +
              (delta > 0n ? " below" : " above") +
              " the reported net amount. Verify deductions with the gateway."
          : "Unique settlement reference and net amount agree to the paisa.",
        hits,
        delta ? abs(delta) : credit.amount,
      );
      continue;
    }
    const vendor = vendorKey(first.vendor);
    const candidates: Txn[] = [];
    for (let i = -4; i <= 4; i++) {
      const bucket = byDay.get(String(Math.floor(first.time / day) + i)) || [];
      // Find the first plausible amount without scanning the entire day.
      let lo = 0,
        hi = bucket.length;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (bucket[mid].amount < flow.expected - tolerance) lo = mid + 1;
        else hi = mid;
      }
      for (let j = lo; j < bucket.length; j++) {
        const x = bucket[j];
        if (x.amount > flow.expected + tolerance) break;
        if ((ref && x.ref) || Math.abs(first.time - x.time) > 4 * day) continue;
        if (similar(vendor, vendorKey(x.vendor)) >= 0.72) candidates.push(x);
      }
    }
    if (candidates.length)
      report(
        "Review",
        candidates.length +
          " possible credit(s) within 4 days and " +
          money(tolerance) +
          " of " +
          (flow.estimate ? "estimated" : "reported") +
          " net. Vendor similarity ≥ 0.72. No unique shared reference, so nothing was assigned.",
        candidates,
      );
    else
      report(
        "Unmatched",
        "No bank credit linked to this settlement." +
          (flow.estimate ? " Expected net uses example deductions." : ""),
      );
  }
  progress(78);
  for (const x of bank)
    if (!used.has(x))
      bankResult(
        "Unmatched",
        [x],
        "Bank movement without a confirmed counterpart.",
      );
  const taxDocs = all.filter(
    (x) => x.kind === "purchases" || x.kind === "gstr",
  );
  const supplied = taxDocs.some((r) => r.kind === "gstr");
  for (const rows of group(taxDocs, (r) => r.ref + "|" + r.id).values()) {
    const purchases = rows.filter((r) => r.kind === "purchases"),
      portal = rows.filter((r) => r.kind === "gstr");
    const r = purchases[0] || rows[0];
    const exact =
      purchases.length === 1 &&
      portal.length === 1 &&
      portal[0].amount === r.amount;
    const missing = purchases.length === 1 && !portal.length && supplied;
    const note = exact
      ? "GSTIN, invoice reference and documented tax agree. Eligibility is separate."
      : missing
        ? "Missing from the supplied GSTR-2B. Documented GST is potential ITC for review only. Check period and supplier records."
        : !supplied
          ? "No GSTR-2B supplied. Add a statement to compare."
          : !purchases.length
            ? "No corresponding purchase record."
            : rows.length > 2 || purchases.length > 1
              ? "Multiple records for this invoice. Review source rows."
              : "Documented tax amounts differ. Review both records.";
    output.push({
      status: exact ? "Matched" : "GST review",
      note,
      ref: r.ref,
      date: r.date,
      title: r.id,
      amount: r.amount,
      sources: rows,
      potential: missing ? r.amount : undefined,
    });
  }
  return output.sort(
    (a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status),
  );
}
