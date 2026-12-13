import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  X,
  Menu,
  Check,
  Trash2,
  ShieldCheck,
  Activity,
} from "lucide-react";
import "./style.css";
import "./journey.css";
import "./devices.css";
import { Import, Review } from "./components/Import";
import { Ledger, Evidence, type Book } from "./components/Ledger";
import { Landing } from "./components/Landing";
import {
  defaults,
  type Result,
  type Options,
  type Inputs,
  type Reply,
  type Job,
  type Check as Summary,
  type Kind,
  type Mapping,
} from "./types/recon";
import { sourceIssue } from "./engine/validation";
import { dispatch } from "./workers/dispatch";
import Worker from "./workers/recon.worker?worker&inline";

const pages = ["home", "import", "review", "results"] as const;
type Page = (typeof pages)[number];
const names = ["Home", "Import", "Review", "Results"];
function requested(): Page {
  const page = pages.find((p) => location.hash === "#/" + p);
  return page ?? "home";
}
function go(page: Page) {
  location.hash = "/" + page;
}
function Dialog({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      aria-label={label}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className="dialogBar">
          <span className="eyebrow">{label}</span>
          <button aria-label="Close" className="close" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}
function App() {
  const [page, route] = useState<Page>(requested);
  const [book, save] = useState<Book | null>(null);
  const [inputs, store] = useState<Inputs>({});
  const [options, adjust] = useState<Options>(defaults);
  const [checks, review] = useState<Summary[]>([]);
  const [panel, open] = useState<Result | "menu" | "clear" | null>(null);
  const [busy, set] = useState<{ stage: string; value: number } | null>(null);
  const [error, warn] = useState("");
  const reader = useRef<AbortController | null>(null);
  const worker = useRef<Worker | null>(null);
  const available: Page = book
    ? "results"
    : checks.length
      ? "review"
      : "import";
  const current =
    pages.indexOf(page) > pages.indexOf(available) ? available : page;
  const step = pages.indexOf(current);
  function cancel() {
    reader.current?.abort();
    reader.current = null;
    worker.current?.terminate();
    worker.current = null;
    set(null);
  }
  function close() {
    cancel();
    open(null);
    warn("");
  }
  useEffect(() => {
    const jump = () => {
      close();
      route(requested());
    };
    window.addEventListener("hashchange", jump);
    return () => {
      window.removeEventListener("hashchange", jump);
      reader.current?.abort();
      reader.current = null;
      worker.current?.terminate();
    };
  }, []);
  useEffect(() => {
    if (current !== page) {
      history.replaceState(null, "", "#/" + current);
      route(current);
    }
    document.title =
      current === "home"
        ? "TallyPulse — Every rupee accounted for."
        : names[step] + " · TallyPulse";
    window.scrollTo({ top: 0, behavior: "instant" });
    const heading = document.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [current, page, step]);
  function update(next: Inputs) {
    store(next);
    review([]);
    save(null);
    warn("");
    if (!next.gateway) adjust(defaults);
  }
  function change(k: Kind, map?: Mapping) {
    const next = { ...inputs };
    if (map && next[k]) next[k] = { ...next[k], map };
    else delete next[k];
    update(next);
  }
  function process(job: Job) {
    warn("");
    cancel();
    let w: Worker;
    try {
      w = new Worker();
    } catch {
      warn("Unable to open a local worker. Try a recent Chromium browser.");
      return;
    }
    worker.current = w;
    set({
      stage:
        job.op === "export"
          ? "Preparing CSV"
          : job.op === "inspect"
            ? "Reading headers"
            : "Checking sources",
      value: 0,
    });
    w.onerror = () => {
      if (worker.current === w) {
        warn("The worker stopped. Check your files and retry.");
        cancel();
      }
    };
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (w !== worker.current) return;
      if (data.op === "progress") return set(data);
      if (data.op === "headers" && job.op === "inspect")
        update({
          ...inputs,
          [job.kind]: { file: job.file, map: data.map, headers: data.headers },
        });
      if (data.op === "checked") {
        review(data.checks);
        go("review");
      }
      if (data.op === "result") {
        save({ rows: data.rows, count: data.count });
        go("results");
      }
      if (data.op === "error") warn(data.message);
      if (data.op === "csv") {
        const a = document.createElement("a");
        a.hidden = true;
        document.body.append(a);
        const url = URL.createObjectURL(
          new Blob([data.text], { type: "text/csv;charset=utf-8" }),
        );
        a.href = url;
        a.download =
          "TallyPulse-" +
          (job.op === "export" && job.rows.length === 1 ? "record" : "ledger") +
          ".csv";
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      cancel();
    };
    reader.current = new AbortController();
    dispatch(w, job, reader.current.signal).catch(() => {
      if (worker.current !== w) return;
      warn(
        "Unable to read a local file. Check access, then choose the CSV again in a full browser.",
      );
      cancel();
    });
  }
  function inspect(kind: Kind, file: File) {
    if (!/\.csv$/i.test(file.name) || !file.size) {
      warn("Select a non-empty CSV with a single header row.");
      return;
    }
    process({ op: "inspect", kind, file });
  }
  const download = (rows: Result[]) => process({ op: "export", rows });
  function clear() {
    close();
    update({});
    go("import");
  }
  const links = (
    <>
      {[
        ["workflow", "Workflow"],
        ["features", "Checks"],
        ["privacy", "Privacy"],
        ["faq", "FAQ"],
      ].map(([id, title]) => (
        <button
          key={id}
          onClick={() => {
            close();
            requestAnimationFrame(() => {
              const target = document.getElementById(id);
              if (target) {
                target.tabIndex = -1;
                target.focus({ preventScroll: true });
                target.scrollIntoView();
              }
            });
          }}
        >
          {title}
        </button>
      ))}
    </>
  );
  const status = busy ? (
    <div className="running" role="status">
      <div className="row">
        <Activity size={19} />
        <strong>{busy.stage}</strong>
        <button className="link" onClick={cancel}>
          Cancel
        </button>
      </div>
      <progress value={busy.value || undefined} max={100} />
    </div>
  ) : error ? (
    <div role="alert" className="error">
      {error}
      <button className="link" onClick={() => warn("")}>
        Dismiss
      </button>
    </div>
  ) : null;
  return (
    <>
      <header className={step ? "studioHeader" : ""}>
        <div className="wrap row">
          <button
            className="logo"
            aria-label="TallyPulse home"
            onClick={() => (step ? go("home") : window.scrollTo(0, 0))}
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
          {!step ? (
            <>
              <nav aria-label="Page sections">{links}</nav>
              <div className="actions">
                <button className="pill" onClick={() => go(available)}>
                  {book ? "View results" : "Launch Studio"}{" "}
                  <ArrowUpRight size={16} />
                </button>
                <button
                  className="menu"
                  aria-label="Menu"
                  aria-haspopup="dialog"
                  aria-expanded={panel === "menu"}
                  onClick={() => open("menu")}
                >
                  <Menu size={21} />
                </button>
              </div>
            </>
          ) : (
            <>
              <nav aria-label="Reconciliation steps" className="steps">
                {pages.slice(1).map((name, i) => (
                  <button
                    key={name}
                    disabled={!!busy || i + 1 > pages.indexOf(available)}
                    aria-current={current === name ? "step" : undefined}
                    onClick={() => go(name)}
                  >
                    <i aria-hidden="true">
                      {i + 1 < step ? <Check size={14} /> : i + 1}
                    </i>
                    {names[i + 1]}
                  </button>
                ))}
              </nav>
              {Object.values(inputs).some(Boolean) ? (
                <button
                  className="link"
                  onClick={() => open("clear")}
                  disabled={!!busy}
                >
                  <Trash2 size={15} /> Clear data
                </button>
              ) : (
                <span className="local">
                  <ShieldCheck size={15} /> Local only
                </span>
              )}
            </>
          )}
        </div>
      </header>
      <div key={current} className="scene">
        {current === "home" ? (
          <Landing launch={() => go("import")} />
        ) : current === "import" ? (
          <Import
            inputs={inputs}
            busy={!!busy}
            change={change}
            inspect={inspect}
            next={() =>
              !sourceIssue(inputs) &&
              process({ op: "validate", inputs, options: defaults })
            }
            back={() => go("home")}
          />
        ) : current === "review" ? (
          <Review
            checks={checks}
            inputs={inputs}
            options={options}
            adjust={(o) => {
              adjust(o);
              save(null);
            }}
            busy={!!busy}
            back={() => go("import")}
            next={() => process({ op: "run", inputs, options })}
          />
        ) : book ? (
          <Ledger
            book={book}
            view={open}
            download={download}
            back={() => go("review")}
          />
        ) : null}
      </div>
      {panel ? (
        <Dialog
          close={close}
          label={
            panel === "menu"
              ? "Menu"
              : panel === "clear"
                ? "Clear data"
                : "Record evidence"
          }
        >
          {panel === "menu" ? (
            <nav aria-label="Page sections" className="mobilelinks">
              {links}
            </nav>
          ) : panel === "clear" ? (
            <>
              <h2>Clear this session?</h2>
              <p>
                This removes all selected files, settings and results from this
                tab. Your original files and downloaded exports stay on your
                device.
              </p>
              <button className="pill wide" onClick={clear}>
                Clear and start over
              </button>
              <button className="wide" onClick={close}>
                Keep working
              </button>
            </>
          ) : (
            <Evidence r={panel} download={download} />
          )}
          {status}
        </Dialog>
      ) : (
        status
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
