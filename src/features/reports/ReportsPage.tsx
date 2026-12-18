'use client';

import { HotelMarkupSettings } from '@/features/operations/HotelMarkupSettings';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/shared/auth/useSession';
import { useStaffBrand } from '@/shared/nav/BrandScope';
import { Button } from '@/shared/components/ui/button';
import { ChatCharts } from './ChatCharts';
import { ReportCharts, readable } from './ReportCharts';
import {
    fetchEvidence,
    fetchSummary,
    initialFilters,
    periodLabel,
    reports,
    type Filters,
    type Group,
    type Report,
} from './reports';

const tableStyle = 'w-full text-left text-sm tabular-nums [&_td]:border-t [&_td]:px-3 [&_th]:px-3';
const units = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
function amount(value: string | null, currency = '') {
    return value === null ? '—' : `${currency} ${units.format(Number(value))}`.trim();
}
function measure(report: Report) {
    if (report === 'support') return 'Average first reply (min)';
    if (report === 'markup') return 'Recorded markup';
    if (report === 'refunds') return 'Amount at this stage';
    return 'Amount';
}
function isCount(report: Report) {
    return report === 'suppliers' || report === 'bookings';
}
const groupLabel = (g: Group) =>
    [g.brand, g.product, g.supplier, readable(g.segment), g.currency].filter(Boolean).join(' · ');
const sourceLabels: Record<string, string> = {
    bookings: 'Hotel booking',
    hotel_bookings: 'Hotel booking attempt',
    flight_bookings: 'Flight booking',
    booking_sessions: 'Flight booking attempt',
    golf_bookings: 'Golf booking',
    unified_bookings: 'Booking',
    staff_refunds: 'Staff refund request',
    refund_logs: 'Policy refund request',
    support_conversations: 'Support chat',
};

export function ReportsPage({ initial, report = initial }: { initial: Report; report?: Report }) {
    const { loading, can, user } = useSession();
    if (loading) return null;
    if (!user || !can('reports.view')) return <p className="console-page">This account cannot view reports.</p>;
    return <Viewer key={user.id + report} userId={user.id} initial={initial} selectedReport={report} />;
}

function Viewer({ userId, initial, selectedReport }: { userId: string; initial: Report; selectedReport: Report }) {
    const [report, setReport] = useState(() => {
        const saved = new URLSearchParams(window.location.search).get('report');
        return initial !== 'support' && saved && Object.hasOwn(reports, saved) ? saved as Report : selectedReport;
    });
    const { brand } = useStaffBrand();
    const { can } = useSession();
    const [filters, setFilters] = useState(() => {
        const defaults = { ...initialFilters(), brand };
        const params = new URLSearchParams(window.location.search);
        const from = params.get('from'), to = params.get('to'), target = params.get('target');
        if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) &&
            Number.isFinite(Date.parse(from)) && Number.isFinite(Date.parse(to)) && from <= to) {
            defaults.from = from;
            defaults.to = to;
        }
        if (target && /^\d+$/.test(target) && Number(target) > 0 && Number(target) <= 2147483647) defaults.target = target;
        return defaults;
    });
    const [draft, setDraft] = useState(filters);
    const [selected, select] = useState<{ group: Group; asOf: string } | null>(null);
    const summary = useQuery({
        queryKey: ['reports', userId, report, filters],
        queryFn: ({ signal }) => fetchSummary(report, filters, signal),
        retry: false,
        gcTime: 0,
    });
    function apply(e: FormEvent) {
        e.preventDefault();
        const url = new URL(window.location.href);
        url.searchParams.set('from', draft.from);
        url.searchParams.set('to', draft.to);
        if (draft.target) url.searchParams.set('target', draft.target);
        else url.searchParams.delete('target');
        window.history.replaceState(null, '', url);
        setFilters(draft);
        select(null);
    }
    const field = (key: keyof Filters) => ({
        className: 'staff-field w-full',
        value: draft[key],
        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setDraft({ ...draft, [key]: e.target.value }),
    });
    return (
        <div className="console-page">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h1>{initial === 'support' ? 'Chat reports' : initial === 'revenue' ? 'Revenue' : 'Analytics'}</h1>
                {initial === 'revenue' && can('bookings.view') &&
                    <Link className="text-sm font-medium text-primary underline" href="/bookings?product=hotel">Review hotel booking earnings</Link>}
            </div>
            {initial === 'revenue' && <HotelMarkupSettings />}
            <form
                onSubmit={apply}
                aria-label="Report filters"
                className="surface flex flex-wrap items-end gap-3 p-4 text-sm [&_label]:grid [&_label]:gap-1 sm:p-5"
            >
                {initial !== 'support' && (
                    <label>
                        Report
                        <select
                            className="staff-field"
                            value={report}
                            onChange={(e) => {
                                const url = new URL(window.location.href);
                                url.searchParams.set('report', e.target.value);
                                window.history.replaceState(null, '', url);
                                setReport(e.target.value as Report);
                                select(null);
                            }}
                        >
                            {Object.entries(reports).map(([key, r]) => (
                                <option key={key} value={key}>
                                    {r.label}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
                <label>
                    Start date (UTC)
                    <input {...field('from')} required type="date" max={draft.to} />
                </label>
                <label>
                    End date (UTC)
                    <input {...field('to')} required type="date" min={draft.from} />
                </label>
                {report === 'support' && (
                    <label>
                        First-response target (minutes)
                        <input
                            {...field('target')}
                            type="number"
                            min="1"
                            max="2147483647"
                            step="1"
                            placeholder="Optional"
                        />
                    </label>
                )}
                <Button type="submit">Apply filters</Button>
            </form>
            <section className="space-y-2">
                <h2 className="text-xl font-semibold">{reports[report].label}</h2>
                <p className="max-w-4xl text-sm text-muted-foreground">{reports[report].description}</p>
                <p className="text-sm">
                    {filters.brand === 'All' ? 'All brands' : filters.brand} · {periodLabel(filters)} UTC
                    {report === 'support' && filters.target && ` · Target ${filters.target} min`}
                </p>
            </section>
            {selected ? (
                <Records userId={userId} report={report} filters={filters} {...selected} back={() => select(null)} />
            ) : summary.isPending ? (
                <p role="status">Loading report…</p>
            ) : summary.isError ? (
                <p role="alert">
                    {summary.error.message}{' '}
                    <Button variant="outline" onClick={() => summary.refetch()}>
                        Retry
                    </Button>
                </p>
            ) : (
                <>
                    {report === 'support' && (
                        <ChatCharts key={JSON.stringify(filters)} activity={summary.data.activity} />
                    )}
                    {summary.data.groups.length === 0 ? (
                        <p role="status">No records match these filters.</p>
                    ) : (
                        <>
                            <ReportCharts report={report} groups={summary.data.groups} sales={summary.data.sales} />
                            <section className="space-y-3">
                                <h3 className="section-title">Detailed breakdown</h3>
                                <div className="overflow-x-auto rounded-lg border">
                                    <table className={tableStyle} aria-label="Report totals">
                                        <thead>
                                            <tr>
                                                <th>Brand</th>
                                                <th>Product</th>
                                                {report === 'suppliers' && <th>Supplier</th>}
                                                <th>
                                                    {isCount(report) || report === 'support' ? 'Outcome' : 'Measure'}
                                                </th>
                                                <th>
                                                    {isCount(report)
                                                        ? 'Bookings and attempts'
                                                        : report === 'support'
                                                          ? 'Chat windows'
                                                          : report === 'refunds'
                                                            ? 'Requests'
                                                            : 'Bookings'}
                                                </th>
                                                {!isCount(report) && <th>{measure(report)}</th>}
                                                {report === 'commission' && <th>Margin %</th>}
                                                <th>Details</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {summary.data.groups.map(({ count, value, base, ...g }) => (
                                                <tr key={JSON.stringify(g)}>
                                                    <td>{g.brand}</td>
                                                    <td>{g.product}</td>
                                                    {report === 'suppliers' && <td>{g.supplier}</td>}
                                                    <td>{readable(g.segment)}</td>
                                                    <td>{count.toLocaleString()}</td>
                                                    {!isCount(report) && <td>{amount(value, g.currency)}</td>}
                                                    {report === 'commission' && (
                                                        <td>
                                                            {base && Number(base) > 0 && value !== null
                                                                ? `${units.format((100 * Number(value)) / Number(base))}%`
                                                                : '—'}
                                                        </td>
                                                    )}
                                                    <td>
                                                        <Button
                                                            variant="outline"
                                                            aria-label={`View records for ${groupLabel(g)}`}
                                                            onClick={() =>
                                                                select({ group: g, asOf: summary.data.asOf })
                                                            }
                                                        >
                                                            View records
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        </>
                    )}
                </>
            )}
        </div>
    );
}

function Records({
    userId,
    report,
    filters,
    group,
    asOf,
    back,
}: {
    userId: string;
    report: Report;
    filters: Filters;
    group: Group;
    asOf: string;
    back: () => void;
}) {
    const { can } = useSession();
    const [page, setPage] = useState(1);
    const data = useQuery({
        queryKey: ['report-records', userId, report, filters, group, asOf, page],
        queryFn: ({ signal }) => fetchEvidence(report, filters, group, page, asOf, signal),
        retry: false,
        gcTime: 0,
    });
    return (
        <section className="space-y-4">
            <Button variant="outline" onClick={back}>
                Back to totals
            </Button>
            <h3 className="font-semibold">{groupLabel(group)}</h3>
            {data.isPending && <p role="status">Loading records…</p>}
            {data.isError && (
                <p role="alert">
                    {data.error.message}{' '}
                    <Button variant="outline" onClick={() => data.refetch()}>
                        Retry
                    </Button>
                </p>
            )}
            {data.isSuccess && (
                <>
                    {data.data.items.length === 0 ? (
                        <p>No matching records on this page.</p>
                    ) : (
                        <div className="overflow-x-auto rounded-lg border">
                            <table className={tableStyle} aria-label="Underlying records">
                                <thead>
                                    <tr>
                                        <th>Reference</th>
                                        <th>Source record</th>
                                        <th>Created (UTC)</th>
                                        <th>Status</th>
                                        {!isCount(report) && (
                                            <th>{report === 'support' ? 'First reply (min)' : measure(report)}</th>
                                        )}
                                        {(report === 'markup' || group.segment === 'Gross margin') && <th>{report === 'markup' ? 'Traveler paid' : 'Booked sales'}</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.data.items.map((row) => {
                                        const href =
                                            report === 'support'
                                                ? can('support.conversations.view') &&
                                                  `/support?conversation=${encodeURIComponent(row.id)}`
                                                : row.source !== 'unified_bookings' &&
                                                  can('bookings.view') &&
                                                  `/bookings?q=${encodeURIComponent(row.reference)}`;
                                        return (
                                            <tr key={`${row.source}/${row.id}`}>
                                                <td>
                                                    {href ? (
                                                        <Link className="underline" href={href}>
                                                            {row.reference}
                                                        </Link>
                                                    ) : (
                                                        row.reference
                                                    )}
                                                </td>
                                                <td>
                                                    {sourceLabels[row.source] ?? readable(row.source)}
                                                    <br />
                                                    <span className="text-xs text-muted-foreground">{row.id}</span>
                                                </td>
                                                <td>{new Date(row.at).toISOString().slice(0, 19).replace('T', ' ')}</td>
                                                <td>{readable(row.status || 'Unknown')}</td>
                                                {!isCount(report) && <td>{amount(row.value, group.currency)}</td>}
                                                {(report === 'markup' || group.segment === 'Gross margin') && (
                                                    <td>{amount(row.base, group.currency)}</td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <nav aria-label="Record pages" className="flex items-center gap-3 text-sm">
                        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
                            Previous
                        </Button>
                        Page {page}
                        <Button variant="outline" disabled={!data.data.hasMore} onClick={() => setPage(page + 1)}>
                            Next
                        </Button>
                    </nav>
                </>
            )}
        </section>
    );
}
