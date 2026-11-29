/**
 * Defensive formatting for the golf screens.
 *
 * `greenFeeFrom`, `pricePerPlayer` and an extra's `price` are all declared `number` by api-v2,
 * but they originate in Postgres `numeric` columns — the same class of field that arrives as a
 * string elsewhere in this API. Coerced and checked, so a surprise string formats correctly and
 * nothing can print `NaN`.
 */
export function money(value: number | string | null | undefined, currency: string | null): string {
    if (value === null || value === undefined || value === '') return '—';
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n)) return '—';
    const figure = n.toLocaleString(undefined, { maximumFractionDigits: 2 });
    return currency ? `${currency} ${figure}` : figure;
}

export function day(value: string | null | undefined): string {
    if (!value) return '—';
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * "Mon–Fri" style summary of a schedule's days.
 *
 * `daysOfWeek` is 0 = Sunday … 6 = Saturday **on the course's clock**, not the reader's. Listed
 * in week order rather than the order stored, and an out-of-range number is dropped rather than
 * indexing past the end of the names.
 */
export function days(list: number[] | null | undefined): string {
    if (!Array.isArray(list) || list.length === 0) return '—';
    const names = [...new Set(list)]
        .filter(d => Number.isInteger(d) && d >= 0 && d <= 6)
        .sort((a, b) => a - b)
        .map(d => DAY_NAMES[d]);
    return names.length ? names.join(', ') : '—';
}

/** `club_rental` → `Club rental`, for codes no label map covers. */
export function humanise(code: string): string {
    if (!code) return '—';
    const spaced = code.replace(/_/g, ' ');
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
