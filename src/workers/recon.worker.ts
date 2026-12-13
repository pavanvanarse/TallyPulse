import {
  type Job,
  type LocalFile,
  type Reply,
  type Check,
  kinds,
  labels,
  type Txn,
} from "../types/recon";
import { inspect, detect, normalize } from "../engine/normalizer";
import { sourceIssue, optionIssue, summarize } from "../engine/validation";
import { reconcile } from "../engine/matcher";
import { csv } from "../engine/exporter";
const send = (r: Reply) => self.postMessage(r);
const read = ({ file, bytes }: LocalFile) =>
  bytes ? new TextDecoder().decode(bytes) : file.text();
self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    if (data.op === "inspect") {
      const headers = inspect(await read(data));
      return send({ op: "headers", headers, map: detect(data.kind, headers) });
    }
    if (data.op === "export") return send({ op: "csv", text: csv(data.rows) });
    const { inputs, options } = data;
    const problem = sourceIssue(inputs) || optionIssue(options);
    if (problem) throw Error(problem);
    const rows: Txn[] = [],
      checks: Check[] = [];
    const progress = (stage: string, value: number) =>
      send({ op: "progress", stage, value });
    const selected = kinds.filter((k) => inputs[k]);
    for (const [i, k] of selected.entries()) {
      const { file, map } = inputs[k]!;
      progress(
        "Reading " + labels[k],
        Math.floor(((data.op === "validate" ? 95 : 40) * i) / selected.length),
      );
      const records = normalize(k, await read(inputs[k]!), file.name, map);
      if (data.op === "validate") checks.push(summarize(k, records));
      else for (const r of records) rows.push(r);
    }
    if (data.op === "validate") return send({ op: "checked", checks });
    progress("Indexing references", 40);
    const results = reconcile(rows, options, (v) =>
      progress(v === 51 ? "Matching settlements" : "Checking invoices", v),
    );
    progress("Preparing ledger", 98);
    send({ op: "result", rows: results, count: rows.length });
  } catch (error) {
    send({ op: "error", message: (error as Error).message });
  }
};
