import { useState } from "react";
import {
  Landmark,
  Layers,
  BookOpen,
  FileCheck2,
  ArrowRight,
  ArrowLeft,
  Upload,
  FileText,
  Trash2,
  ShieldCheck,
  Settings2,
  ChevronDown,
  Check,
  TriangleAlert,
} from "lucide-react";
import {
  kinds,
  labels,
  type Inputs,
  type Kind,
  type Options,
  type Check as Summary,
  type Mapping,
} from "../types/recon";
import { mappingIssue, sourceIssue, optionIssue } from "../engine/validation";
import { fields } from "../engine/normalizer";
const icons = {
  bank: Landmark,
  gateway: Layers,
  purchases: BookOpen,
  gstr: FileCheck2,
};
const guidance = {
  bank: "Transaction date and either signed Amount or Debit / Credit. Include narration or a reference to help match payments.",
  gateway:
    "Settlement ID, date and gross amount. Use rupees, positive fees, tax and refunds, and signed adjustments.",
  purchases:
    "One row per invoice with GSTIN, invoice number and documented tax or its components.",
  gstr: "Use the same period as the purchase register. Include GSTIN, invoice number and tax or its components.",
};
type Common = {
  inputs: Inputs;
  busy: boolean;
  next: () => void;
  back: () => void;
};
type ImportProps = Common & {
  inspect: (k: Kind, f: File) => void;
  change: (k: Kind, map?: Mapping) => void;
};
export function Import({
  inputs,
  inspect,
  change,
  busy,
  next,
  back,
}: ImportProps) {
  const [over, hover] = useState<Kind>();
  const issue = sourceIssue(inputs);
  const count = kinds.filter((k) => inputs[k]).length;
  return (
    <main className="workspace wrap">
      <div className="pageIntro">
        <span className="eyebrow">01 / Sources</span>
        <h1>Bring your files.</h1>
        <p>Use CSV files with one header row and amounts in rupees.</p>
      </div>
      <div className="deskGrid">
        <div className="dropGrid" aria-busy={busy}>
          {kinds.map((k, i) => {
            const data = inputs[k],
              Icon = icons[k];
            const problem = data ? mappingIssue(k, data.map) : "";
            return (
              <section
                data-source={k}
                aria-label={labels[k] + " file"}
                key={k}
                style={{ animationDelay: i * 60 + "ms" }}
                className={
                  "dropCard " +
                  (over === k ? "over " : "") +
                  (data ? "filled" : "")
                }
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!busy) hover(k);
                }}
                onDragLeave={() => hover(undefined)}
                onDrop={(e) => {
                  e.preventDefault();
                  hover(undefined);
                  const file = e.dataTransfer.files[0];
                  if (!busy && file) inspect(k, file);
                }}
              >
                <div className="row">
                  <span className="tileIcon">
                    <Icon size={21} strokeWidth={1.7} />
                  </span>
                  <small>{i < 2 ? "Payments" : "GST"}</small>
                </div>
                <h3>{labels[k]}</h3>
                <p>{guidance[k]}</p>
                {data ? (
                  <>
                    <div className="fileRow">
                      <FileText size={17} />
                      <span>{data.file.name}</span>
                      <button
                        aria-label={"Remove " + labels[k]}
                        disabled={busy}
                        onClick={() => change(k)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <details
                      className="mapping"
                      key={data.file.name}
                      open={problem ? true : undefined}
                    >
                      <summary>
                        <Settings2 size={15} /> Map columns{" "}
                        <ChevronDown size={15} />
                      </summary>
                      {fields[k].map((f) => (
                        <label className="row" key={f}>
                          {f}
                          <select
                            disabled={busy}
                            aria-label={labels[k] + " " + f}
                            value={data.map[f]}
                            onChange={(e) =>
                              change(k, { ...data.map, [f]: e.target.value })
                            }
                          >
                            <option value="">Ignore</option>
                            {data.headers.map((h) => (
                              <option key={h}>{h}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </details>
                    {problem && <div className="issue">{problem}</div>}
                  </>
                ) : (
                  <label className="pick">
                    <Upload size={16} />
                    <b>Choose CSV</b>
                    <span className="dropHint"> or drop here</span>
                    <input
                      aria-label={labels[k]}
                      type="file"
                      accept=".csv,text/csv"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) inspect(k, file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </section>
            );
          })}
        </div>
        <aside className="sidecard">
          <div className="row">
            <h3>Your session</h3>
            <span className="mono">{count} / 4</span>
          </div>
          <div className="ticks">
            {kinds.map((k) => (
              <i key={k} className={inputs[k] ? "on" : ""} />
            ))}
          </div>
          <div className="helper" aria-live="polite">
            {issue ||
              (inputs.bank && !inputs.gateway
                ? "Bank checks only for payments. Add a gateway file to match settlements."
                : "Files selected. Review the mapping, then validate each source.")}
          </div>
          <button
            className="pill wide"
            disabled={busy || !!issue}
            onClick={next}
          >
            Review files <ArrowRight size={17} />
          </button>
          <div className="local">
            <ShieldCheck size={15} /> Processed on this device
          </div>
          <details className="guide">
            <summary>
              CSV requirements <ChevronDown size={15} />
            </summary>
            <p>
              Use UTF-8 with comma separators. Quote amounts containing commas.
              Keep identifiers as text. Remove totals and extra header rows. Use
              DD/MM/YYYY, DD-MMM-YYYY or YYYY-MM-DD dates.
            </p>
          </details>
        </aside>
      </div>
      <button className="back link" onClick={back}>
        <ArrowLeft size={16} />
        Back to home
      </button>
    </main>
  );
}
type ReviewProps = Common & {
  checks: Summary[];
  options: Options;
  adjust: (o: Options) => void;
};
export function Review({
  inputs,
  checks,
  busy,
  options,
  adjust,
  next,
  back,
}: ReviewProps) {
  const count = checks.reduce((s, c) => s + c.count, 0);
  const problem = optionIssue(options);
  return (
    <main className="workspace wrap">
      <div className="pageIntro">
        <span className="eyebrow">02 / Validation</span>
        <h1>Review your sources.</h1>
        <p>Confirm the periods and settings before matching.</p>
      </div>
      <div className="deskGrid">
        <div className="reviewList" aria-busy={busy}>
          {checks.map(({ kind, count, start, end, missingRefs }, i) => {
            const data = inputs[kind]!;
            const Icon = icons[kind];
            return (
              <section
                className="reviewCard"
                key={kind}
                style={{ animationDelay: i * 65 + "ms" }}
              >
                <div className="fileLabel">
                  <span className="tileIcon">
                    <Icon size={20} />
                  </span>
                  <div>
                    <h3>{labels[kind]}</h3>
                    <p>{data.file.name}</p>
                  </div>
                  <span className="badge green">
                    <Check size={14} /> Validated
                  </span>
                </div>
                <div className="reviewFacts">
                  <div>
                    <small>Records</small>
                    <b>{count.toLocaleString("en-IN")}</b>
                  </div>
                  <div>
                    <small>Period</small>
                    <b>
                      {start
                        ? start + (end !== start ? " → " + end : "")
                        : "No date column"}
                    </b>
                  </div>
                  <div>
                    <small>Mapped fields</small>
                    <b>{Object.values(data.map).filter(Boolean).length}</b>
                  </div>
                </div>
                {!!missingRefs && (
                  <div className="issue">
                    <TriangleAlert size={15} />
                    {missingRefs} row(s) without a reference. Exact linking may
                    be limited.
                  </div>
                )}
                <details className="mapping">
                  <summary>
                    Column mapping <ChevronDown size={15} />
                  </summary>
                  {Object.entries(data.map)
                    .filter(([, v]) => v)
                    .map(([f, v]) => (
                      <div className="row" key={f}>
                        <span>{f}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                </details>
              </section>
            );
          })}
          <button className="link back" disabled={busy} onClick={back}>
            <ArrowLeft size={16} />
            Edit files or mapping
          </button>
        </div>
        <aside className="sidecard">
          <span className="eyebrow">Ready to check</span>
          <div className="total">
            {count.toLocaleString("en-IN")} <span>source rows</span>
          </div>
          <p>
            {inputs.gateway
              ? "Compare reported settlement totals against bank credits. Blank deductions count as zero."
              : inputs.bank
                ? "Bank checks cover reversals and possible duplicates. Other movements remain unmatched."
                : ""}
          </p>
          {inputs.purchases && (
            <p>
              Check purchase invoices against GSTR-2B. Documented differences
              require review.
            </p>
          )}
          {inputs.gateway && (
            <details className="settings guide">
              <summary>
                Matching settings <ChevronDown size={15} />
              </summary>
              <label className="row">
                Candidate tolerance (₹)
                <input
                  disabled={busy}
                  inputMode="decimal"
                  value={options.tolerance}
                  onChange={(e) =>
                    adjust({ ...options, tolerance: e.target.value })
                  }
                />
              </label>
              <p>
                Only for suggested matches. Exact links compare every paisa.
              </p>
              <label>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={options.estimate}
                  onChange={(e) =>
                    adjust({ ...options, estimate: e.target.checked })
                  }
                />
                Estimate missing fees
              </label>
              {options.estimate && (
                <>
                  {(["fee", "gst"] as const).map((k) => (
                    <label className="row" key={k}>
                      {k === "fee" ? "Fee %" : "GST on fee %"}
                      <input
                        disabled={busy}
                        inputMode="decimal"
                        value={options[k]}
                        onChange={(e) =>
                          adjust({ ...options, [k]: e.target.value })
                        }
                      />
                    </label>
                  ))}
                  <p>
                    Only for batches with no recorded fees or fee tax. Estimates
                    require review.
                  </p>
                </>
              )}
            </details>
          )}
          {problem && (
            <div className="issue" role="alert">
              {problem}
            </div>
          )}
          <button
            className="pill wide"
            disabled={busy || !!problem}
            onClick={next}
          >
            Run reconciliation <ArrowRight size={16} />
          </button>
          <div className="local">
            <ShieldCheck size={15} /> Processed on this device
          </div>
        </aside>
      </div>
    </main>
  );
}
