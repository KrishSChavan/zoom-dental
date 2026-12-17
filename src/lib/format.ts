// Safe to import anywhere, including client components.

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function money(cents: number) {
  return cents % 100 === 0 ? usdWhole.format(cents / 100) : usd.format(cents / 100);
}

/** "1,250.5" -> 125050. Returns null when the text is not a valid price. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, part = ""] = clean.split(".");
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}

export function optionLabel(options: Record<string, string>, names?: string[]) {
  const keys = names?.length ? names : Object.keys(options);
  return keys.map((k) => options[k]).filter(Boolean).join(" / ");
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "$70 to $120", a single price, or null when the owner hides it. */
export function priceText(p: { priceFrom: number | null; priceTo: number | null }) {
  if (p.priceFrom === null || p.priceTo === null) return null;
  return p.priceFrom === p.priceTo ? money(p.priceFrom) : `${money(p.priceFrom)} to ${money(p.priceTo)}`;
}
