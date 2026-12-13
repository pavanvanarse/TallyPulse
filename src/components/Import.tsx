import { useState, useEffect, useRef } from "react";
import { ArrowRight, Upload, X } from "lucide-react";
import {
  defaults,
  labels,
  kinds,
  type Kind,
  type Options,
  type Inputs,
  type Mapping,
  type Reply,
} from "../types/recon";
import { fields } from "../engine/normalizer";
import Worker from "../workers/recon.worker?worker&inline";

type Entry = { file: File; headers: string[]; map: Mapping };
export function Import({ run }: { run: (inputs: Inputs, o: Options) => void }) {
  const [inputs, set] = useState<Partial<Record<Kind, Entry>>>({});
  const [error, warn] = useState("");
  const [options, change] = useState(defaults);
  const [busy, wait] = useState(false);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function inspect(k: Kind, file: File) {
    warn("");
    wait(true);
    const w = new Worker();
    worker.current = w;
    const stop = () => {
      w.terminate();
      wait(false);
    };
    w.onerror = () => {
      warn("Unable to open this file.");
      stop();
    };
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.op === "error") warn(data.message);
      if (data.op === "headers")
        set((p) => ({
          ...p,
          [k]: { file, headers: data.headers, map: data.map },
        }));
      stop();
    };
    w.postMessage({ op: "inspect", kind: k, file });
  }
  return (
    <>
      <span className="eyebrow">Local import</span>
      <h2>Launch studio</h2>
      <p>
        Select one or more CSV files. Check the column mapping before running.
        Use amounts in rupees and one header row.
      </p>
      {kinds.map((k) => {
        const data = inputs[k];
        return (
          <section key={k} className="upload">
            <div className="row">
              <b>{labels[k]}</b>
              {data ? (
                <button
                  className="link"
                  onClick={() => set({ ...inputs, [k]: undefined })}
                >
                  Remove <X size={14} />
                </button>
              ) : (
                <label className="pick">
                  <Upload size={15} />
                  Choose CSV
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
            </div>
            {data && (
              <details>
                <summary>{data.file.name} · Edit mapping</summary>
                <p>
                  {k === "bank"
                    ? "Date and signed Amount or separate Debit / Credit."
                    : k === "gateway"
                      ? "Settlement, Date and gross Amount. Blank deductions count as zero."
                      : "GSTIN, Invoice and Tax or its components."}
                </p>
                {fields[k].map((f) => (
                  <label className="row" key={f}>
                    {f}
                    <select
                      aria-label={labels[k] + " " + f}
                      value={data.map[f]}
                      onChange={(e) =>
                        set({
                          ...inputs,
                          [k]: {
                            ...data,
                            map: { ...data.map, [f]: e.target.value },
                          },
                        })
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
            )}
          </section>
        );
      })}
      <details className="settings">
        <summary>Matching options</summary>
        <label className="row">
          Candidate tolerance (₹)
          <input
            value={options.tolerance}
            onChange={(e) => change({ ...options, tolerance: e.target.value })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.estimate}
            onChange={(e) => change({ ...options, estimate: e.target.checked })}
          />{" "}
          Estimate missing fees
        </label>
        {options.estimate && (
          <>
            {(["fee", "gst"] as const).map((k) => (
              <label className="row" key={k}>
                {k === "fee" ? "Example fee %" : "GST on fee %"}
                <input
                  value={options[k]}
                  onChange={(e) => change({ ...options, [k]: e.target.value })}
                />
              </label>
            ))}
            <p>
              Examples only. Applies to batches with all fees and fee tax blank.
              Estimates always require review.
            </p>
          </>
        )}
      </details>
      {error && <p role="alert">{error}</p>}
      <button
        className="pill wide"
        disabled={busy || !Object.values(inputs).some(Boolean)}
        onClick={() => run(inputs, options)}
      >
        Reconcile files <ArrowRight size={17} />
      </button>
    </>
  );
}
