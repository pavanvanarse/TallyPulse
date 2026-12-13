import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  LockKeyhole,
  ChevronsUpDown,
  X,
  Menu,
  Activity,
  FileCheck2,
  ShieldCheck,
  FolderOpen,
} from "lucide-react";
import "./style.css";
import { Hands } from "./components/HalftoneHandsCanvas";
import { Import } from "./components/Import";
import { Ledger, Evidence, type Book } from "./components/Ledger";
import { samples } from "./data/samples";
import {
  defaults,
  type Result,
  type Options,
  type Inputs,
  type Reply,
  type Job,
} from "./types/recon";
import Worker from "./workers/recon.worker?worker&inline";
const info = {
  Engine: {
    icon: Activity,
    text: [
      "Each gateway settlement groups payments by settlement ID. Gross payments less reported fees, fee tax and refunds, plus signed adjustments, give the expected credit.",
      "A unique shared reference links a batch to one bank credit. Differences stay visible. Unreferenced candidates require review even when the amount, vendor and dates look similar.",
      "Equal opposite movements with a reversal marker and matching reference within 48 hours are separated before checking repeated debits.",
    ],
  },
  "GST Rules": {
    icon: FileCheck2,
    text: [
      "Compare your purchase register with GSTR-2B for the same period. TallyPulse joins GSTIN and invoice number, then compares documented tax amounts.",
      "Potential ITC only includes tax recorded on a single purchase invoice absent from the supplied statement. Missing, repeated and conflicting records need review.",
      "This tool cannot determine eligibility or file a return. Verify against your records with your tax adviser.",
    ],
  },
  Privacy: {
    icon: ShieldCheck,
    text: [
      "Your CSV files are processed in this tab using a local browser worker. No accounts, analytics or financial uploads.",
      "Clear data removes the current ledger from the app. Closing the tab also ends the session. Downloaded CSVs contain your original source fields and stay on your device until you delete them.",
      "After the production page loads, you can disconnect and continue working in the open tab.",
    ],
  },
};
type Panel = keyof typeof info | "Samples" | "Launch Studio" | "Menu" | Result;
const nav = Object.keys(info) as (keyof typeof info)[];
function Drawer({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label="Studio panel"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <button aria-label="Close" className="close" onClick={close}>
          <X size={19} />
        </button>
        {children}
      </article>
    </dialog>
  );
}
function App() {
  const [book, save] = useState<Book | null>(null);
  const [panel, open] = useState<Panel | null>(null);
  const [busy, set] = useState<{ stage: string; value: number } | null>(null);
  const [error, warn] = useState("");
  const [home, show] = useState(true);
  const worker = useRef<Worker | null>(null);
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    set(null);
  }
  function process(job: Job) {
    warn("");
    cancel();
    const w = new Worker();
    worker.current = w;
    set({
      stage: job.op === "export" ? "Preparing CSV" : "Reading records",
      value: 2,
    });
    w.onerror = () => {
      warn("The worker could not start. Reload the app and try again.");
      cancel();
    };
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (w !== worker.current) return;
      if (data.op === "progress") return set(data);
      if (data.op === "result" && job.op === "run") {
        save({
          name:
            job.sample === undefined
              ? "Reconciliation"
              : samples[job.sample].name,
          rows: data.rows,
          count: data.count,
          synthetic: job.sample !== undefined,
        });
        show(false);
        open(null);
        window.scrollTo(0, 0);
      }
      if (data.op === "error") warn(data.message);
      if (data.op === "csv") {
        const a = document.createElement("a");
        const url = URL.createObjectURL(
          new Blob([data.text], { type: "text/csv;charset=utf-8" }),
        );
        a.href = url;
        a.download =
          "TallyPulse-" +
          (job.op === "export" && job.rows.length === 1 ? "record" : "ledger") +
          ".csv";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      cancel();
    };
    w.postMessage(job);
  }
  const run = (inputs: Inputs, options: Options, sample?: number) =>
    process({ op: "run", inputs, options, sample });
  const download = (rows: Result[]) => process({ op: "export", rows });
  const close = () => {
    cancel();
    open(null);
    warn("");
  };
  const clear = () => {
    close();
    show(true);
    save(null);
    window.scrollTo(0, 0);
  };
  const choices = (
    <div className="choices">
      {samples.map((s, i) => (
        <button key={i} onClick={() => run({}, defaults, i)}>
          <span className="eyebrow">
            0{i + 1} / {s.size} rows
          </span>
          <h3>
            {s.name}
            <ArrowUpRight size={19} />
          </h3>
          <span>{s.summary}</span>
        </button>
      ))}
    </div>
  );
  const links = (
    <>
      {nav.map((k) => (
        <button key={k} onClick={() => open(k)}>
          {k}
        </button>
      ))}
      <button onClick={() => open("Samples")}>Samples</button>
    </>
  );
  const status = busy ? (
    <div className="running" role="status">
      <strong>
        {busy.stage} · {busy.value}%
      </strong>
      <progress value={busy.value} max={100} />
      <button className="link" onClick={cancel}>
        Cancel
      </button>
    </div>
  ) : error ? (
    <div className="error" role="alert">
      {error}
      <button className="link" onClick={() => warn("")}>
        Dismiss
      </button>
    </div>
  ) : null;
  const alerts =
    book?.rows.filter((r) => r.status !== "Matched" && r.status !== "Reversed")
      .length || 0;
  return (
    <>
      <header>
        <div className="wrap row">
          <button
            className="logo"
            onClick={() => {
              show(true);
              window.scrollTo(0, 0);
            }}
          >
            <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
              <rect width="34" height="34" rx="10" />
              <path
                d="M5 18H11L15 8 19 26 23 15 25 18H29"
                stroke="white"
                fill="none"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
            TallyPulse
          </button>
          <nav>{links}</nav>
          <div className="actions">
            <button className="pill" onClick={() => open("Launch Studio")}>
              Launch Studio <ArrowUpRight size={16} />
            </button>
            <button
              aria-label="Menu"
              className="menu"
              onClick={() => open("Menu")}
            >
              <Menu size={21} />
            </button>
          </div>
        </div>
      </header>
      {home || !book ? (
        <main>
          <section className="hero">
            <Hands progress={busy?.value ?? (book ? 100 : 0)} alerts={alerts} />
            <div className="intro">
              <div className="eyebrow">
                <i /> Private reconciliation studio
              </div>
              <h1>
                <span>Every rupee</span>
                <br />
                accounted for.
              </h1>
              <p>
                Reconcile bank deposits, UPI settlements and GST
                <br className="desk" /> invoices, right in your browser.
              </p>
              <div className="cta">
                <button
                  className="pill glow"
                  disabled={!!busy}
                  onClick={() => (book ? show(false) : run({}, defaults, 0))}
                >
                  {book ? "Return to ledger" : "Run instant sample"}{" "}
                  <ArrowRight size={19} />
                </button>
                <button className="samplepick" onClick={() => open("Samples")}>
                  {book ? book.name : samples[0].name}{" "}
                  <ChevronsUpDown size={14} />
                </button>
              </div>
            </div>
            <div className="trust">
              <LockKeyhole size={14} /> No login <span /> No uploads <span />{" "}
              Works offline
            </div>
          </section>
          <section className="sampleSection wrap">
            <div className="row">
              <div>
                <div className="eyebrow">Synthetic data</div>
                <h2>Explore the samples</h2>
              </div>
              <button className="link" onClick={() => open("Launch Studio")}>
                <FolderOpen size={17} /> Use my files
              </button>
            </div>
            {choices}
          </section>
        </main>
      ) : (
        <Ledger book={book} view={open} download={download} clear={clear} />
      )}
      {panel ? (
        <Drawer close={close}>
          {typeof panel === "object" ? (
            <Evidence r={panel} download={download} />
          ) : panel === "Launch Studio" ? (
            <Import run={run} />
          ) : panel === "Menu" ? (
            <div className="mobilelinks">{links}</div>
          ) : panel === "Samples" ? (
            <>
              <span className="eyebrow">Synthetic data</span>
              <h2>Choose a sample</h2>
              {choices}
            </>
          ) : (
            <>
              <span className="eyebrow">TallyPulse</span>
              <h2>{panel}</h2>
              {info[panel].text.map((t) => (
                <p key={t}>{t}</p>
              ))}
              <button className="pill" onClick={() => open("Launch Studio")}>
                Launch Studio <ArrowRight size={16} />
              </button>
            </>
          )}
          {status}
        </Drawer>
      ) : (
        status
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
