/**
 * Formatting for the overview's figures, kept here rather than inline in the page — the same
 * `lib/format.ts` split Golf and Deals already use for their own money formatting.
 */

export const count = (n: number) => n.toLocaleString();

/**
 * A figure in the currency the API converted it to, or the bare figure if the code is unknown.
 *
 * `/admin/stats`'s `currency` is a code `adminRevenueService` chose, not one a reader typed, but
 * `Intl.NumberFormat` still throws on anything it does not recognise as ISO 4217 — caught here
 * so an unfamiliar code prints a number instead of white-screening the whole card.
 */
export function money(amount: number, currency: string): string {
    try {
        return new Intl.NumberFormat(undefined, {
            style: 'currency', currency, maximumFractionDigits: 0,
        }).format(amount);
    } catch {
        return `${count(Math.round(amount))} ${currency}`;
    }
}
