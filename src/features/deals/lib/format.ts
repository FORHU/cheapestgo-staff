import type { Decimalish } from '@/features/deals/types';

/**
 * A Decimal from the wire, as a number or nothing.
 *
 * Every branch that is not a finite number returns null, so nothing downstream can print `NaN`
 * or `[object Object]`: null and undefined, the empty string, an unparseable string, and an
 * object or array (which `Number()` turns into `NaN`) all collapse to null.
 */
export function toNumber(value: Decimalish | undefined): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : null;
}

/** A plain figure. No symbol — several of these columns have no currency field beside them. */
export function amount(value: Decimalish | undefined): string {
    const n = toNumber(value);
    return n === null ? '—' : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/**
 * A price with the currency its own row was priced in.
 *
 * Never a symbol looked up from a locale: `hotel_deals` defaults to PHP and `flight_deals` to
 * USD, and the code is what the row actually says. Rows are never added together.
 */
export function money(value: Decimalish | undefined, currency: string | null): string {
    const n = toNumber(value);
    if (n === null) return '—';
    const figure = n.toLocaleString(undefined, { maximumFractionDigits: 2 });
    return currency ? `${currency} ${figure}` : figure;
}

/**
 * The "was" price, shown only when it is both present and higher than what is charged now.
 *
 * An `original_price` equal to or below `price` is not a saving, and `hotel_deals.original_price`
 * defaults to 0 — so a bare comparison against null would print "was 0" on every untouched row.
 */
export function wasPrice(
    original: Decimalish | undefined,
    current: Decimalish | undefined,
    currency: string | null,
): string {
    const was = toNumber(original);
    const now = toNumber(current);
    if (was === null || now === null || was <= now) return '—';
    return money(was, currency);
}

export function day(value: string | null | undefined): string {
    if (!value) return '—';
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "9 Sep 2026 – 11 Sep 2026", or whichever end is known, or a dash when neither is. */
export function dayRange(from: string | null | undefined, to: string | null | undefined): string {
    const a = day(from);
    const b = day(to);
    if (a === '—' && b === '—') return '—';
    if (a === '—') return `until ${b}`;
    if (b === '—') return `from ${a}`;
    return `${a} – ${b}`;
}

/** True when the date has passed. Unknown dates are not expired — absence is not evidence. */
export function isPast(value: string | null | undefined): boolean {
    if (!value) return false;
    const parsed = new Date(value);
    return !isNaN(parsed.getTime()) && parsed.getTime() < Date.now();
}
