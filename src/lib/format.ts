export function moneyFromCents(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function moneyFromDollars(n: number) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function parseDollarsToCents(raw: string): number | null {
  const t = raw.replace(/[$,]/g, "").trim();
  if (t === "" || t === "-") return null;
  const n = Number(t);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}

export function yearMonthKey(d: Date) {
  return d.getFullYear() * 100 + (d.getMonth() + 1);
}
