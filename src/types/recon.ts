export const kinds = ["bank", "gateway", "purchases", "gstr"] as const;
export type Kind = (typeof kinds)[number];
export const labels: Record<Kind, string> = {
  bank: "Bank statement",
  gateway: "Gateway / UPI",
  purchases: "Purchase register",
  gstr: "GSTR-2B",
};
export type Mapping = Record<string, string>;
export type LocalFile = { file: File; bytes?: ArrayBuffer };
export type Input = LocalFile & { map: Mapping; headers: string[] };
export type Inputs = Partial<Record<Kind, Input>>;
export type Options = {
  estimate: boolean;
  fee: string;
  gst: string;
  tolerance: string;
};
export const defaults: Options = {
  estimate: false,
  fee: "2",
  gst: "18",
  tolerance: "5",
};
export type Source = {
  kind: Kind;
  file: string;
  row: number;
  raw: Record<string, string>;
};
export type Txn = Source & {
  date: string;
  time: number;
  ref: string;
  vendor: string;
  amount: bigint;
  description: string;
  id: string;
  tax: bigint;
  fee: bigint;
  refund: bigint;
  adjustment: bigint;
  explicit: boolean;
};
export type Flow = {
  gross: bigint;
  fee: bigint;
  tax: bigint;
  refund: bigint;
  adjustment: bigint;
  expected: bigint;
  received?: bigint;
  estimate: boolean;
};
export const statuses = [
  "Shortfall",
  "Surplus",
  "GST review",
  "Duplicate?",
  "Reversal?",
  "Review",
  "Unmatched",
  "Reversed",
  "Matched",
] as const;
export type Status = (typeof statuses)[number];
export type Result = {
  status: Status;
  title: string;
  ref: string;
  date: string;
  amount: bigint;
  note: string;
  sources: Source[];
  flow?: Flow;
  potential?: bigint;
};
export type Check = {
  kind: Kind;
  count: number;
  start: string;
  end: string;
  missingRefs: number;
};
export type Job =
  | ({ op: "inspect"; kind: Kind } & LocalFile)
  | { op: "validate" | "run"; inputs: Inputs; options: Options }
  | { op: "export"; rows: Result[] };
export type Reply =
  | { op: "checked"; checks: Check[] }
  | { op: "headers"; headers: string[]; map: Mapping }
  | { op: "progress"; stage: string; value: number }
  | { op: "result"; rows: Result[]; count: number }
  | { op: "error"; message: string }
  | { op: "csv"; text: string };
