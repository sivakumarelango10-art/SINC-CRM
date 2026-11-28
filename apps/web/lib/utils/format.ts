/** Formats monetary values consistently across CRM overview and module tables. */
export function formatCurrency(value: unknown, currency = "INR"): string {
  const numeric = Number(value ?? 0);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const code = currency || "INR";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(safeAmount);
  } catch {
    return `${code} ${safeAmount.toLocaleString("en-IN")}`;
  }
}
