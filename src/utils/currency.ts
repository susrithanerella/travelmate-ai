export const INR_SAMPLE_CONVERSION_RATE = 85;

const inrCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrNumberFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount: number | null | undefined): string {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return inrCurrencyFormatter.format(safe);
}

export function formatINRNumber(amount: number | null | undefined): string {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return inrNumberFormatter.format(safe);
}

export function formatSignedINR(amount: number | null | undefined): string {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  if (safe >= 0) {
    return `+${inrCurrencyFormatter.format(safe)}`;
  }
  return `-${inrCurrencyFormatter.format(Math.abs(safe))}`;
}

export const INR_PRICING_DISCLOSURE =
  'Sample INR (₹) Prototype Estimates: Domestic Indian routes use illustrative INR baselines, and international route estimates use a fixed ₹85 = $1 USD reference benchmark—not live exchange rates, hotel inventory, or ticket prices.';
