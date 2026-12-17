import { http } from '@/shared/lib/http';

export const reports = {
    bookings: {
        label: 'Booking performance',
        description:
            'Each hotel, flight or golf booking appears under its current status. Expired hotel attempts and failed flight bookings count here too.',
    },
    suppliers: {
        label: 'Supplier performance',
        description: 'Booking outcomes by supplier. Each sale or unmatched attempt counts once.',
    },
    revenue: {
        label: 'Revenue by product and brand',
        description:
            'Sales before refunds, grouped by the currency the customer paid in. Includes confirmed hotel and golf bookings, and flights booked or awaiting a ticket.',
    },
    markup: {
        label: 'Hotel markup revenue',
        description: 'Markup recorded on confirmed hotel bookings, before payment fees and refunds. Open a row to compare what travelers paid with the markup on each booking. Older bookings can have missing markup.',
    },
    commission: {
        label: 'Commission and margin',
        description:
            'Commission uses the recorded fee or the markup over supplier cost. Gross margin is sales less supplier cost, before processing fees and refunds. USD costs use the booking’s locked exchange rate. Missing costs or rates appear as unavailable.',
    },
    refunds: {
        label: 'Refund analytics',
        description:
            'Refunds by request date and current outcome. Staff rows show the requested amount. Policy rows show the approved amount once approved or processed, and the requested amount otherwise.',
    },
    support: {
        label: 'Customer chats and replies',
        description:
            'See when customers started chats, what they asked about and how quickly a staff member first replied.',
    },
} as const;
export type Report = keyof typeof reports;
export type Filters = { from: string; to: string; brand: string; target: string };
export type Group = { brand: string; product: string; supplier: string; segment: string; currency: string };
export type Summary = Group & { count: number; value: string | null; base: string | null };
export type ChatActivity = {
    daysPerPoint: number;
    volume: { from: string; to: string; count: number }[];
    topics: { key: string; count: number }[];
};
export type SalesTrend = {
    currency: string;
    daysPerPoint: number;
    periods: { from: string; to: string; amount: string | null }[];
};
const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const reportDate = (s: string) => dateFormat.format(new Date(s));
export const periodLabel = (p: { from: string; to: string }) =>
    p.from === p.to ? reportDate(p.from) : reportDate(p.from) + ' – ' + reportDate(p.to);
export type Evidence = {
    id: string;
    source: string;
    reference: string;
    at: string;
    status: string | null;
    value: string | null;
    base: string | null;
};

export function initialFilters(): Filters {
    const now = new Date();
    return {
        from: new Date(now.getTime() - 29 * 86400000).toISOString().slice(0, 10),
        to: now.toISOString().slice(0, 10),
        brand: 'All',
        target: '',
    };
}
function params(report: Report, filters: Filters) {
    const query = new URLSearchParams({ report, from: filters.from, to: filters.to, brand: filters.brand });
    if (report === 'support' && filters.target) query.set('target', filters.target);
    return query;
}
export function fetchSummary(report: Report, filters: Filters, signal: AbortSignal) {
    const query = params(report, filters);
    if (report === 'support' || report === 'revenue' || report === 'markup') query.set('charts', '1');
    return http.get<{ groups: Summary[]; asOf: string; activity?: ChatActivity; sales?: SalesTrend[] }>(
        `/admin/reports?${query}`,
        signal,
        'no-store',
    );
}
export function fetchEvidence(
    report: Report,
    filters: Filters,
    group: Group,
    page: number,
    asOf: string,
    signal: AbortSignal,
) {
    const query = params(report, filters);
    query.set('group', JSON.stringify(group));
    query.set('page', String(page));
    query.set('asOf', asOf);
    return http.get<{ items: Evidence[]; hasMore: boolean }>(`/admin/reports?${query}`, signal, 'no-store');
}
