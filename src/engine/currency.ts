export function paise(raw: string): bigint {
  const fail = (): never => {
    throw Error("Invalid INR amount “" + raw.slice(0, 60) + "”");
  };
  let s = raw.trim().replace(/^(₹|INR)\s*/i, "");
  const suffix = s.match(/\s*(cr|dr)\.?$/i)?.[1].toLowerCase();
  if (suffix) s = s.replace(/\s*(cr|dr)\.?$/i, "");
  const bracket = s.startsWith("(") && s.endsWith(")");
  if (bracket) s = s.slice(1, -1).trim();
  const negative = bracket || s.startsWith("-") || suffix === "dr";
  if (
    (negative && suffix === "cr") ||
    (s.startsWith("+") && negative) ||
    (bracket && s.startsWith("-"))
  )
    fail();
  s = s.replace(/^[+-]\s*/, "").replace(/^(₹|INR)\s*/i, "");
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(
      s,
    ) ||
    s.length > 40
  )
    fail();
  const [integer, cents = ""] = s.replaceAll(",", "").split(".");
  return (negative ? -1n : 1n) * BigInt(integer + cents.padEnd(2, "0"));
}
export const abs = (n: bigint) => (n < 0n ? -n : n);
export function money(n: bigint) {
  const v = abs(n);
  return (
    (n < 0n ? "−" : "") +
    "₹" +
    (v / 100n).toLocaleString("en-IN") +
    (v % 100n ? "." + String(v % 100n).padStart(2, "0") : "")
  );
}
export function percent(n: bigint, rate: string) {
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(rate) || paise(rate) > 10000n)
    throw Error(
      "Enter a percentage between 0 and 100, up to two decimal places.",
    );
  return (n * paise(rate) + 5000n) / 10000n;
}
