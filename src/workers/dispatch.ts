import type { Job } from "../types/recon";

// Some WebKit builds deny File reads from blob workers under file://.
// Transfer the selected bytes, leaving UTF-8 decoding and all CSV work in the worker.
function read(file: File, signal: AbortSignal): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const reader = new FileReader();
    const stop = () => reader.abort();
    signal.addEventListener("abort", stop, { once: true });
    reader.onloadend = () => {
      signal.removeEventListener("abort", stop);
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(reader.error ?? signal.reason);
    };
    reader.readAsArrayBuffer(file);
  });
}

export async function dispatch(worker: Worker, job: Job, signal: AbortSignal) {
  if (location.protocol !== "file:" || job.op === "export") {
    worker.postMessage(job);
    return;
  }
  if (job.op === "inspect") {
    const bytes = await read(job.file, signal);
    signal.throwIfAborted();
    worker.postMessage({ ...job, bytes }, [bytes]);
    return;
  }
  const inputs = { ...job.inputs };
  const buffers: ArrayBuffer[] = [];
  for (const kind of Object.keys(inputs) as (keyof typeof inputs)[]) {
    const source = inputs[kind];
    if (!source) continue;
    const bytes = await read(source.file, signal);
    buffers.push(bytes);
    inputs[kind] = { ...source, bytes };
  }
  signal.throwIfAborted();
  worker.postMessage({ ...job, inputs }, buffers);
}
