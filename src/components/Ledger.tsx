import { useState } from "react";
import {
  ArrowUpRight,
  Download,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Files,
  ReceiptText,
} from "lucide-react";
import { type Result, labels, statuses } from "../types/recon";
import { abs, money } from "../engine/currency";
type Export = (rows: Result[]) => void;
const confirmed = (r: Result) =>
  r.status === "Matched" || r.status === "Reversed";
const color = (r: Result) =>
  confirmed(r) ? "green" : r.status === "Unmatched" ? "gray" : "amber";
function Badge({ r }: { r: Result }) {
  return <span className={"badge " + color(r)}>{r.status}</span>;
}
export function Evidence({ r, download }: { r: Result; download: Export }) {
  const f = r.flow;
  const steps: [string, bigint][] = [];
  if (f) {
    steps.push(
      ["Gross payments", f.gross],
      ["Gateway fee", -f.fee],
      ["GST on fee", -f.tax],
    );
    if (f.refund) steps.push(["Refunds", -f.refund]);
    if (f.adjustment) steps.push(["Adjustments", f.adjustment]);
    steps.push(["Expected net", f.expected]);
    if (f.received !== undefined) steps.push(["Bank credit", f.received]);
  }
  const max = steps.reduce((n, [, x]) => (abs(x) > n ? abs(x) : n), 1n);
  let running = 0n;
  return (
    <>
      <Badge r={r} />
      <h2>{r.title}</h2>
      <div className="mono">
        {r.ref || "No reference"} · {r.date || "Undated"}
      </div>
      <div className={"callout " + color(r)}>
        <strong>
          {money(r.amount)}{" "}
          {r.status === "Shortfall"
            ? "unexplained shortfall"
            : r.status === "Surplus"
              ? "surplus"
              : r.potential !== undefined
                ? "potential ITC"
                : r.status === "GST review"
                  ? "documented GST"
                  : ""}
        </strong>
        <div>{r.note}</div>
      </div>
      {f && (
        <section className="water">
          <h3>
            {f.estimate ? "Estimated settlement" : "Settlement waterfall"}
          </h3>
          {steps.map(([label, v], i) => {
            const total = [
              "Gross payments",
              "Expected net",
              "Bank credit",
            ].includes(label);
            const from = total ? 0n : running;
            running = from + v;
            const offset = from < running ? from : running;
            return (
              <div key={label} className="step">
                <span>{label}</span>
                <div>
                  <i
                    className={
                      label === "Bank credit" && r.status !== "Matched"
                        ? "warn"
                        : total
                          ? ""
                          : "deduct"
                    }
                    style={{
                      animationDelay: i * 85 + "ms",
                      left:
                        Number(((offset < 0n ? 0n : offset) * 10000n) / max) /
                          100 +
                        "%",
                      width: Number((abs(v) * 10000n) / max) / 100 + "%",
                      minWidth: v ? "3px" : "0",
                    }}
                  />
                </div>
                <b>{money(v)}</b>
              </div>
            );
          })}
        </section>
      )}
      <h3>Source rows ({r.sources.length})</h3>
      {r.sources.map((s, i) => (
        <details className="source" open key={i}>
          <summary>
            {labels[s.kind]} · Row {s.row}
          </summary>
          <div className="mono">{s.file}</div>
          {Object.entries(s.raw)
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div className="row" key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
        </details>
      ))}
      <div className="downloadBar">
        <button className="pill wide" onClick={() => download([r])}>
          <Download size={16} />
          Export{" "}
          {["Surplus", "Shortfall"].includes(r.status)
            ? "discrepancy"
            : "record"}
        </button>
      </div>
    </>
  );
}
export type Book = {
  count: number;
  rows: Result[];
};
export function Ledger({
  book,
  view,
  back,
  download,
}: {
  book: Book;
  view: (r: Result) => void;
  back: () => void;
  download: Export;
}) {
  const [filter, choose] = useState("All"),
    [search, find] = useState(""),
    [page, go] = useState(0);
  const { rows } = book;
  const alert = rows.find(
    (r) => r.status === "Shortfall" || r.status === "Surplus",
  );
  const sum = (f: (r: Result) => bigint) =>
    money(rows.reduce((n, r) => n + f(r), 0n));
  const hasPayments = rows.some((r) => r.flow);
  const hasTax = rows.some((r) =>
    r.sources.some((s) => s.kind === "purchases"),
  );
  const kpis = [
    {
      name: "Matched records",
      value: rows.filter((r) => r.status === "Matched").length,
      icon: CheckCircle2,
    },
    {
      name: "Needs attention",
      value: rows.filter((r) => !confirmed(r)).length,
      icon: AlertCircle,
    },
    ...(hasPayments
      ? [
          {
            name: "Matched credits",
            value: sum((r) =>
              r.status === "Matched" ? (r.flow?.received ?? 0n) : 0n,
            ),
            icon: CheckCircle2,
          },
          {
            name: "Shortfalls",
            value: sum((r) => (r.status === "Shortfall" ? r.amount : 0n)),
            icon: AlertCircle,
          },
        ]
      : []),
    ...(hasTax
      ? [
          {
            name: "Potential ITC · review",
            value: sum((r) => r.potential ?? 0n),
            icon: ReceiptText,
          },
        ]
      : []),
    ...(!hasPayments && rows.some((r) => r.sources[0].kind === "bank")
      ? [
          {
            name: "Suspect duplicate groups",
            value: rows.filter((r) => r.status === "Duplicate?").length,
            icon: Files,
          },
        ]
      : []),
  ];
  const needle = search.toLowerCase().trim();
  const filtered = rows.filter(
    (r) =>
      (filter === "All" ||
        filter === r.status ||
        (filter === "Open" && !confirmed(r))) &&
      (!needle ||
        [
          r.title,
          r.ref,
          r.date,
          ...r.sources.flatMap((x) => Object.values(x.raw)),
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 12));
  function turn(next: number) {
    go(next);
    requestAnimationFrame(() => {
      const first =
        document.querySelector<HTMLButtonElement>(".ledger .record");
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: "center" });
    });
  }
  return (
    <main className="studio wrap">
      <div className="row">
        <div>
          <span className="eyebrow">
            03 / Results &nbsp; · &nbsp; {book.count} source rows
          </span>
          <h1>Your reconciliation.</h1>
        </div>
        <button className="link" onClick={back}>
          <ArrowLeft size={15} /> Review sources
        </button>
      </div>
      <div
        className="kpis"
        style={{ "--cols": kpis.length } as React.CSSProperties}
      >
        {kpis.map((k, i) => (
          <div
            className={String(k.value).length > 10 ? "largeMetric" : undefined}
            key={k.name}
            style={{ animationDelay: i * 55 + "ms" }}
          >
            <div className="row">
              {k.name}
              <k.icon size={17} />
            </div>
            <strong style={{ animationDelay: i * 55 + "ms" }}>{k.value}</strong>
          </div>
        ))}
      </div>
      {alert && (
        <button className="notice" onClick={() => view(alert)}>
          <AlertCircle size={19} />
          <b>
            {money(alert.amount)} unexplained {alert.status.toLowerCase()}
          </b>
          <span>{alert.title}</span>
          <strong>
            Trace payment <ArrowRight size={16} />
          </strong>
        </button>
      )}
      <section className="ledger" aria-label="Reconciliation ledger">
        <div className="tools">
          <h2>
            Ledger <small aria-live="polite">{filtered.length}</small>
          </h2>
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search source rows"
              aria-label="Search ledger"
              value={search}
              onChange={(e) => {
                find(e.target.value);
                go(0);
              }}
            />
          </label>
          <select
            aria-label="Filter status"
            value={filter}
            onChange={(e) => {
              choose(e.target.value);
              go(0);
            }}
          >
            {[
              "All",
              "Open",
              ...statuses.filter((s) => rows.some((r) => r.status === s)),
            ].map((s) => (
              <option value={s} key={s}>
                {s === "All"
                  ? "All statuses"
                  : s === "Open"
                    ? "Needs attention"
                    : s}
              </option>
            ))}
          </select>
          <button
            className="pill"
            disabled={!filtered.length}
            onClick={() => download(filtered)}
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
        <div className="grid headings" aria-hidden="true">
          <span>Record</span>
          <span>Reference</span>
          <span>Date</span>
          <span>Status</span>
          <span>Amount</span>
          <span />
        </div>
        {filtered.slice(page * 12, page * 12 + 12).map((r, i) => (
          <button
            className="grid record"
            aria-haspopup="dialog"
            key={page + "-" + filter + "-" + i}
            style={{ animationDelay: i * 22 + "ms" }}
            onClick={() => view(r)}
          >
            <b>{r.title}</b>
            <span className="mono">{r.ref || "—"}</span>
            <span>{r.date || "—"}</span>
            <Badge r={r} />
            <b
              className={money(r.amount).length > 12 ? "longAmount" : undefined}
            >
              {money(r.amount)}
            </b>
            <ArrowUpRight size={16} />
          </button>
        ))}
        {!filtered.length && (
          <p className="empty">No records match these filters.</p>
        )}
        <div className="pager">
          <span>
            Page {page + 1} of {pages}
          </span>
          <button
            aria-label="Previous"
            disabled={!page}
            onClick={() => turn(page - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            aria-label="Next"
            disabled={page + 1 >= pages}
            onClick={() => turn(page + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </section>
      <p className="footnote">
        Amounts show the difference for variances, documented tax for invoices
        and one debit per suspected duplicate group. Select a row for details.
        ITC requires independent review.
      </p>
    </main>
  );
}
