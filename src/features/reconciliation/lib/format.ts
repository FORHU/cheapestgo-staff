/**
 * Formatting for the reconciliation screen, in the per-feature `lib/format.ts` split Dashboard,
 * Golf and Deals already use.
 *
 * `stripeMoney` is here and not reused from Dashboard's `money()` because it is a different
 * question: these amounts are **minor units**, straight off a Stripe PaymentIntent, so they
 * need the zero-decimal rule applied before a figure means anything.
 */

/**
 * Stripe's zero-decimal currencies: their `amount` carries no minor unit, so dividing by 100
 * would report a ₩120,000 room as ₩1,200 — the kind of wrong that reads as plausible.
 *
 * KRW is on this list and is AirangGo's charge currency, so this is the common case here, not
 * the exotic one.
 */
const ZERO_DECIMAL = new Set([
    'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga',
    'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf',
]);

export function stripeMoney(amount: number, currency: string): string {
    const major = ZERO_DECIMAL.has(currency.toLowerCase()) ? amount : amount / 100;
    return `${major.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency.toUpperCase()}`;
}

/** An em dash for a missing date and for an unparseable one: both mean "no date to show". */
export function when(value: string | null): string {
    if (!value) return '—';
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('en-GB');
}
