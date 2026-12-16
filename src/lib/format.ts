export function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  );
}

export function formatInteger(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatDecimal(value: number, digits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toFixed(digits).replace(".", ",");
}

export function formatUtc(epochMs: number): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }
  try {
    return `${new Date(epochMs)
      .toISOString()
      .replace("T", " ")
      .slice(0, 19)} UTC`;
  } catch {
    return "—";
  }
}
