export function dateOf(value: string) {
  const invalid = (): never => {
    throw Error("Invalid date “" + value.slice(0, 50) + "”");
  };
  const parts = value.trim().split(/[ T]+/);
  const date = parts[0].split(/[-/.]/);
  if (date.length !== 3 || parts.length > 2) invalid();
  const [d, m, y] = date[0].length === 4 ? date.reverse() : date;
  const month = /^\d{1,2}$/.test(m)
    ? Number(m)
    : "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(m.toLowerCase()) + 1;
  if (!/^\d{1,2}$/.test(d) || !/^(\d{2}|\d{4})$/.test(y)) invalid();
  const iso =
    (y.length === 2 ? "20" : "") +
    y +
    "-" +
    String(month).padStart(2, "0") +
    "-" +
    d.padStart(2, "0");
  const clock = parts[1] || "00:00";
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(clock)) invalid();
  const time = Date.parse(iso + "T" + clock + "Z");
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== iso
  )
    invalid();
  return { date: iso, time };
}
