import { type Job, type Reply, kinds, labels, type Txn } from "../types/recon";
import { inspect, detect, normalize } from "../engine/normalizer";
import { reconcile } from "../engine/matcher";
import { sample } from "../data/samples";
import { csv } from "../engine/exporter";
const send = (r: Reply) => self.postMessage(r);
self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    if (data.op === "inspect") {
      const headers = inspect(await data.file.text());
      return send({ op: "headers", headers, map: detect(data.kind, headers) });
    }
    if (data.op === "export") return send({ op: "csv", text: csv(data.rows) });
    const inputs =
      data.sample === undefined ? data.inputs : sample(data.sample);
    const rows: Txn[] = [];
    const progress = (stage: string, value: number) =>
      send({ op: "progress", stage, value });
    for (const [i, k] of kinds.entries()) {
      const item = inputs[k];
      if (!item) continue;
      progress("Parsing " + labels[k], 5 + 8 * i);
      const { file, map } = item;
      const sourceRows = normalize(
        k,
        typeof file === "string" ? file : await file.text(),
        typeof file === "string" ? labels[k] + ".csv" : file.name,
        map,
      );
      for (const row of sourceRows) rows.push(row);
    }
    progress("Indexing references", 40);
    const results = reconcile(rows, data.options, (v) =>
      progress(v === 51 ? "Matching settlements" : "Checking GST", v),
    );
    progress("Complete", 100);
    send({ op: "result", rows: results, count: rows.length });
  } catch (error) {
    send({ op: "error", message: (error as Error).message });
  }
};
