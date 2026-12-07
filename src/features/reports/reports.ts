import { http } from '@/shared/lib/http';

export const reports = {
    bookings: {
        label: 'Booking performance',
        description:
            'Hotel, flight and golf bookings by current status, including hotel attempts and failed flight sessions without a sale.',
    },
    suppliers: {
        label: 'Supplier performance',
        description: 'Booking outcomes by supplier. Each sale or unmatched attempt counts once.',
    },
    revenue: {
        label: 'Revenue by product and brand',
        description:
            'Gross booked sales in the charge currency, before refunds. Includes confirmed stays and golf bookings, and booked, ticketed or awaiting-ticket flights.',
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
        label: 'Support performance and SLA',
        description:
            'Conversations opened in the period. Response time runs from the first customer message to the first human reply, in elapsed minutes. Enter a target to see which conversations met it.',
    },
} as const;
export type Report = keyof typeof reports;
export type Filters = { from: string; to: string; brand: string; target: string };
export type Group = { brand: string; product: string; supplier: string; segment: string; currency: string };
export type Summary = Group & { count: number; value: string | null; base: string | null };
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
    return http.get<{ groups: Summary[]; asOf: string }>(
        `/admin/reports?${params(report, filters)}`,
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
