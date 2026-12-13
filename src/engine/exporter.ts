import type { Result } from "../types/recon";
function cell(s: string) {
  const prefix = /^[\s\p{Cc}\ufeff]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(s)
    ? "'"
    : "";
  return '"' + prefix + s.replaceAll('"', '""') + '"';
}
const decimal = (x?: bigint) =>
  x === undefined
    ? ""
    : (x < 0n ? "-" : "") +
      (x < 0n ? -x : x) / 100n +
      "." +
      String((x < 0n ? -x : x) % 100n).padStart(2, "0");
export function csv(rows: Result[]) {
  const header =
    "Status,Record,Reference,Date,Amount INR,Gross,Fee,Fee GST,Refund,Adjustment,Expected,Received,Potential ITC for review,Explanation,Source records";
  return (
    "\ufeff" +
    [
      header,
      ...rows.map((r) => {
        const f = r.flow;
        return [
          cell(r.status),
          cell(r.title),
          cell(r.ref),
          cell(r.date),
          ...[
            r.amount,
            f?.gross,
            f?.fee,
            f?.tax,
            f?.refund,
            f?.adjustment,
            f?.expected,
            f?.received,
            r.potential,
          ].map(decimal),
          cell(r.note),
          cell(
            JSON.stringify(
              r.sources.map((s) => ({ file: s.file, row: s.row, raw: s.raw })),
            ),
          ),
        ].join(",");
      }),
    ].join("\r\n")
  );
}
