export function utr(text: string) {
  const tagged = text.match(
    /(?:UPI|UTR|RRN|IMPS|REF)(?:(?:[\s:/_-]+)(?:DR|CR|REV))?[\s:/_-]*(\d{12})(?!\d)/i,
  );
  if (tagged) return /^0+$/.test(tagged[1]) ? "" : tagged[1];
  const refs = [...text.matchAll(/(?:^|[^a-z0-9])(\d{12})(?![a-z0-9])/gi)];
  return refs.length === 1 && !/^0+$/.test(refs[0][1]) ? refs[0][1] : "";
}
export const vendorKey = (s: string) =>
  s
    .toUpperCase()
    .replace(/\b(?:UPI|REV|IMPS|CR|DR|UTR|NEFT|RRN|REF|FAILED)\b/g, " ")
    .replace(/[A-Z]*\d{5,}[A-Z0-9]*/g, " ")
    .replace(/[^A-Z0-9]/g, "");
export function similar(a: string, b: string) {
  if (a.length < 3 || b.length < 3) return 0;
  const pairs = new Map<string, number>();
  for (let i = 1; i < a.length; i++) {
    const p = a.slice(i - 1, i + 1);
    pairs.set(p, (pairs.get(p) || 0) + 1);
  }
  let hits = 0;
  for (let i = 1; i < b.length; i++) {
    const p = b.slice(i - 1, i + 1),
      n = pairs.get(p) || 0;
    if (n) {
      hits++;
      pairs.set(p, n - 1);
    }
  }
  return (2 * hits) / (a.length + b.length - 2);
}
