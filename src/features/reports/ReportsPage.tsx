'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/shared/auth/useSession';
import { Button } from '@/shared/components/ui/button';
import { fetchEvidence, fetchSummary, initialFilters, reports, type Filters, type Group, type Report } from './reports';

const tableStyle = 'w-full text-left text-sm tabular-nums [&_td]:border-t [&_td]:px-3 [&_th]:px-3';
const units = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
function amount(value: string | null, currency = '') {
    return value === null ? '—' : `${currency} ${units.format(Number(value))}`.trim();
}
function measure(report: Report) {
    if (report === 'support') return 'Average first reply (min)';
    if (report === 'refunds') return 'Amount at this stage';
    return 'Amount';
}
function isCount(report: Report) {
    return report === 'suppliers' || report === 'bookings';
}
const groupLabel = (g: Group) => [g.brand, g.product, g.supplier, g.segment, g.currency].filter(Boolean).join(' · ');

export function ReportsPage({ initial }: { initial: Report }) {
    const { loading, can, user } = useSession();
    if (loading) return null;
    if (!user || !can('reports.view')) return <p className="console-page">This account cannot view reports.</p>;
    return <Viewer key={user.id} userId={user.id} initial={initial} />;
}

function Viewer({ userId, initial }: { userId: string; initial: Report }) {
    const [report, setReport] = useState(initial);
    const [filters, setFilters] = useState(initialFilters);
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
            <h1>{initial === 'revenue' ? 'Revenue' : 'Analytics'}</h1>
            <form
                onSubmit={apply}
                aria-label="Report filters"
                className="flex flex-wrap items-end gap-3 text-sm [&_label]:grid [&_label]:gap-1"
            >
                <label>
                    Report
                    <select
                        className="staff-field"
                        value={report}
                        onChange={(e) => {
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
                <label>
                    Brand
                    <select {...field('brand')}>
                        {['All', 'CheapestGo', 'AirangGo', 'Unattributed'].map((b) => (
                            <option key={b} value={b}>
                                {b === 'All' ? 'All brands' : b}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    From (UTC)
                    <input {...field('from')} required type="date" max={draft.to} />
                </label>
                <label>
                    Through (UTC)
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
                    {filters.brand === 'All' ? 'All brands' : filters.brand} · {filters.from} – {filters.to} UTC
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
            ) : summary.data.groups.length === 0 ? (
                <p role="status">No records match these filters.</p>
            ) : (
                <div className="overflow-x-auto rounded-lg border">
                    <table className={tableStyle} aria-label="Report totals">
                        <thead>
                            <tr>
                                <th>Brand</th>
                                <th>Product</th>
                                {report === 'suppliers' && <th>Supplier</th>}
                                <th>{isCount(report) ? 'Status' : 'Measure'}</th>
                                <th>Records</th>
                                {!isCount(report) && <th>{measure(report)}</th>}
                                {report === 'commission' && <th>Margin %</th>}
                                <th>
                                    <span className="sr-only">Details</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {summary.data.groups.map(({ count, value, base, ...g }) => (
                                <tr key={JSON.stringify(g)}>
                                    <td>{g.brand}</td>
                                    <td>{g.product}</td>
                                    {report === 'suppliers' && <td>{g.supplier}</td>}
                                    <td>{g.segment}</td>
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
                                            onClick={() => select({ group: g, asOf: summary.data.asOf })}
                                        >
                                            View records
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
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
                                            <th>{report === 'support' ? 'First reply (min)' : 'Amount'}</th>
                                        )}
                                        {group.segment === 'Gross margin' && <th>Booked sales</th>}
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
                                                    {row.source}
                                                    <br />
                                                    <span className="text-xs text-muted-foreground">{row.id}</span>
                                                </td>
                                                <td>{new Date(row.at).toISOString().slice(0, 19).replace('T', ' ')}</td>
                                                <td>{row.status || 'Unknown'}</td>
                                                {!isCount(report) && <td>{amount(row.value, group.currency)}</td>}
                                                {group.segment === 'Gross margin' && (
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
