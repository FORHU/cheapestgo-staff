/** 0.072 → "7.2%". The API stores decimals; staff read and type percentages. */
export const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
export const usd = (n: number) => `$${n.toFixed(2)}`;
export const fromPercent = (s: string) => Math.round(Number(s) * 100) / 10000;

export function describeRule(r: { product: 'flight' | 'hotel'; brand: string | null; origin: string | null; destination: string | null }) {
    const route = r.product === 'flight' && (r.origin || r.destination) ? ` · ${r.origin ?? 'anywhere'} → ${r.destination ?? 'anywhere'}` : '';
    return `${r.product === 'flight' ? 'Flights' : 'Hotels'} · ${r.brand ?? 'Both brands'}${route}`;
}

