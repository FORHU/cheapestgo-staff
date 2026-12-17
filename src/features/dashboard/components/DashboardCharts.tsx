'use client';

import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/shared/auth/useSession';
import { BrandInstances, useInstanceBrand, useStaffBrand } from '@/shared/nav/BrandScope';
import { useMonitor, number } from '@/features/monitoring/Controls';
import { ResponseTimes, type Traffic } from '@/features/monitoring/TrafficCharts';
import { RankedBars, readable } from '@/features/reports/ReportCharts';
import { topicLabels } from '@/features/reports/ChatCharts';
import {
    fetchSummary,
    initialFilters,
    periodLabel,
    type Filters,
    type Report,
    type Summary,
} from '@/features/reports/reports';

const metric = 'text-2xl font-semibold tracking-tight tabular-nums';
const note = 'text-xs text-muted-foreground';

function Card({ title, href, children }: { title: string; href: string; children: ReactNode }) {
    const description = useId();
    const source = useInstanceBrand();
    const { brand } = useStaffBrand();
    const target = brand === 'All' && source !== 'All' ? href + '#activity-' + source.toLowerCase() : href;
    return (
        <Link
            href={target}
            aria-label={'Review ' + title.toLowerCase()}
            aria-describedby={description}
            className="surface block space-y-3 p-4 hover:border-primary focus-visible:border-primary sm:p-5"
        >
            <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">{title}</h3>
                <ArrowUpRight size={16} aria-hidden className="shrink-0 text-primary" />
            </div>
            <div id={description} className="space-y-3">
                {children}
            </div>
        </Link>
    );
}

// Leave gaps in the series where there is no measurement. Negative values extend below zero.
function Columns({ values, label, errors = false }: { values: (number | null)[]; label: string; errors?: boolean }) {
    if (!values.length) return null;
    const observed = values.filter((n): n is number => n !== null);
    const high = Math.max(0, ...observed),
        low = Math.min(0, ...observed),
        span = high - low || 1;
    return (
        <div role="img" aria-label={label} className="relative flex h-12 gap-px border-b">
            {values.map((v, i) => (
                <div key={i} className="relative flex-1">
                    {v === null ? (
                        <span className="absolute inset-0 bg-muted" />
                    ) : (
                        <span
                            className={`absolute inset-x-0 rounded-t-sm ${errors || v < 0 ? 'bg-destructive' : 'bg-primary'}`}
                            style={{
                                bottom: ((Math.min(v, 0) - low) * 100) / span + '%',
                                height: (Math.abs(v) * 100) / span + '%',
                                minHeight: v === 0 ? 1 : undefined,
                            }}
                        />
                    )}
                </div>
            ))}
        </div>
    );
}

function byCount(groups: Summary[], label: (g: Summary) => string) {
    const sums = new Map<string, number>();
    for (const g of groups) sums.set(label(g), (sums.get(label(g)) ?? 0) + g.count);
    return [...sums].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

const reportCards = {
    revenue: ['Booked sales', '/revenue'],
    markup: ['Hotel markup revenue', '/revenue?report=markup'],
    bookings: ['Booking outcomes', '/analytics'],
    support: ['Customer chats', '/support-reports'],
    suppliers: ['Bookings by supplier', '/analytics?report=suppliers'],
    refunds: ['Refund requests', '/analytics?report=refunds'],
    commission: ['Commission and gross margin', '/revenue?report=commission'],
} as const;

function ReportCard({ report, filters, userId }: { report: Report; filters: Filters; userId: string }) {
    const { data, isError } = useQuery({
        queryKey: ['reports', userId, report, filters],
        queryFn: ({ signal }) => fetchSummary(report, filters, signal),
        retry: false,
        gcTime: 0,
        staleTime: 60_000,
    });
    const [title, href] = reportCards[report];
    let content: ReactNode;
    if (!data)
        content = (
            <p className={note}>{isError ? 'Report unavailable. Open the report to retry.' : 'Loading report…'}</p>
        );
    else if (!data.groups.length) content = <p className={note}>No records in this period.</p>;
    else if (report === 'support') {
        const activity = data.activity;
        content = activity ? (
            <>
                <p className={metric}>{number(activity.volume.reduce((n, p) => n + p.count, 0))} chats</p>
                <Columns
                    values={activity.volume.map((p) => p.count)}
                    label="New customer chats over the reporting period"
                />
                <p className={note}>Chats opened each day with a customer message</p>
            </>
        ) : (
            <p className={note}>Chat volume is unavailable.</p>
        );
    } else if (report === 'revenue' || report === 'commission' || report === 'markup') {
        const measures = new Map<string, Summary[]>();
        for (const g of data.groups) {
            if (g.value === null || !g.currency) continue;
            const key = report !== 'commission' ? g.currency : g.segment + ' · ' + g.currency;
            const rows = measures.get(key) ?? [];
            rows.push(g);
            measures.set(key, rows);
        }
        content = measures.size ? (
            [...measures].map(([label, rows]) => {
                const amount = rows.reduce((sum, g) => sum + Number(g.value), 0);
                const trend = data.sales?.find((s) => s.currency === label);
                return (
                    <div key={label} className="space-y-2">
                        <p className={report !== 'commission' ? metric : 'font-semibold tabular-nums'}>
                            {label} {amount.toLocaleString('en', { maximumFractionDigits: 4 })}
                        </p>
                        {trend && (
                            <Columns
                                values={trend.periods.map((p) => (p.amount === null ? null : Number(p.amount)))}
                                label={(report === 'markup' ? 'Hotel markup in ' : 'Daily booked sales in ') + label}
                            />
                        )}
                        {!trend && (
                            <RankedBars
                                rows={rows.map((g) => ({ label: g.brand + ' · ' + g.product, value: Number(g.value) }))}
                                currency={rows[0].currency}
                            />
                        )}
                        {report === 'revenue' && <p className={note}>Booked sales before refunds</p>}
                        {report === 'markup' && <p className={note}>
                            Recorded across {number(rows.reduce((n, g) => n + g.count, 0))} hotel bookings, before fees and refunds
                        </p>}
                    </div>
                );
            })
        ) : (
            <p className={note}>Recorded amounts are unavailable.</p>
        );
    } else {
        const rows = byCount(data.groups, (g) => (report === 'suppliers' ? g.supplier : readable(g.segment)));
        const total = data.groups.reduce((n, g) => n + g.count, 0);
        const countLabels =
            report === 'refunds' ? ['refund request', 'refund requests'] : ['booking or attempt', 'bookings and attempts'];
        content = (
            <>
                <p className={note}>
                    {number(total)} {countLabels[total === 1 ? 0 : 1]} · share of total
                </p>
                <RankedBars rows={rows.slice(0, 4)} shareOf={total} />
                {rows.length > 4 && <p className={note}>Showing the four largest groups</p>}
            </>
        );
    }
    const missingMarkup = report === 'markup'
        ? data?.groups.reduce((n, g) => n + (g.value === null ? g.count : 0), 0) ?? 0
        : 0;
    const issues = data?.activity?.topics
        .filter((t) => t.key !== 'unclassified')
        .map((t) => ({ label: topicLabels[t.key] ?? t.key, value: t.count }))
        .sort((a, b) => b.value - a.value);
    return (
        <>
            <Card title={title} href={href}>
                {content}
                {missingMarkup > 0 && <p className={note}>Markup unavailable for {number(missingMarkup)} {missingMarkup === 1 ? 'booking' : 'bookings'}.</p>}
            </Card>
            {report === 'support' && (
                <Card title="Common support issues" href="/support-reports#common-issues">
                    {issues?.length ? (
                        <RankedBars rows={issues.slice(0, 4)} />
                    ) : (
                        <p className={note}>
                            {!data
                                ? isError
                                    ? 'Report unavailable.'
                                    : 'Loading report…'
                                : data.activity
                                  ? 'No identified topics in this period.'
                                  : 'Issue counts are unavailable.'}
                        </p>
                    )}
                    {!!issues?.length && <p className={note}>Chats by topic · a chat can have multiple topics</p>}
                </Card>
            )}
        </>
    );
}

function TrafficCards({ diagnostics }: { diagnostics: boolean }) {
    const q = useMonitor<{ traffic: { available: boolean; data: Traffic | null }; end: number }>(
        'overview',
        { range: '1h', service: 'all' },
        60_000,
    );
    const traffic = q.data?.traffic?.available ? q.data.traffic.data : null;
    const coverage = q.data?.local?.partial ? 'Partial history for the last hour' : 'Last hour';
    return (
        <>
            {['API requests', 'Request errors'].map((title, i) => {
                const errors = i === 1;
                const href =
                    errors && diagnostics
                        ? '/monitoring/apis?status=failed&range=1h&service=all' + (q.data ? '&end=' + q.data.end : '')
                        : '/monitoring/overview';
                return (
                    <Card key={title} title={title} href={href}>
                        {traffic ? (
                            <>
                                <p className={metric}>{errors ? number(traffic.failed) : number(traffic.total)}</p>
                                {traffic.timeline?.length ? (
                                    <Columns
                                        errors={errors}
                                        values={traffic.timeline.map((p) =>
                                            p.coverage === 'none' ? null : errors ? p.failed : p.failed + p.succeeded,
                                        )}
                                        label={title + ' per interval in the last hour'}
                                    />
                                ) : (
                                    traffic.total > 0 && (
                                        <RankedBars
                                            rows={[
                                                { label: 'Successful', value: traffic.succeeded },
                                                { label: 'Failed', value: traffic.failed },
                                            ]}
                                            shareOf={traffic.total}
                                        />
                                    )
                                )}
                                <p className={note}>
                                    {errors &&
                                        traffic.errorRate != null &&
                                        number(traffic.errorRate, '%') + ' of requests · '}
                                    {coverage}
                                </p>
                            </>
                        ) : (
                            <p className={note}>{q.isPending ? 'Loading traffic…' : 'Traffic history unavailable.'}</p>
                        )}
                    </Card>
                );
            })}
            <Card title="Response time" href="/monitoring/overview">
                {traffic && traffic.average != null ? (
                    <>
                        <p className={note}>{coverage}</p>
                        <ResponseTimes traffic={traffic} />
                    </>
                ) : (
                    <p className={note}>{q.isPending ? 'Loading response times…' : 'No timing samples available.'}</p>
                )}
            </Card>
        </>
    );
}

function SupplierCalls() {
    const q = useMonitor<{ rows: { provider: string; total: number }[] }>('integrations', { range: '1h' }, 60_000);
    const rows = q.data?.rows
        .filter((p) => p.total > 0)
        .map((p) => ({ label: readable(p.provider), value: p.total }))
        .sort((a, b) => b.value - a.value);
    return (
        <Card title="Supplier calls" href="/monitoring/integrations">
            {rows?.length ? (
                <RankedBars rows={rows.slice(0, 4)} />
            ) : (
                <p className={note}>
                    {q.isPending
                        ? 'Loading calls…'
                        : q.isError
                          ? 'Supplier activity unavailable.'
                          : 'No calls observed in the last hour.'}
                </p>
            )}
            <p className={note}>{q.data?.local?.partial ? 'Partial history for the last hour' : 'Last hour'}</p>
        </Card>
    );
}

export function DashboardCharts() {
    const { can, user } = useSession();
    const { brand } = useStaffBrand();
    const [filters] = useState(() => ({ ...initialFilters(), brand }));
    return (
        <>
            {can('reports.view') && user && (
                <section aria-label="Business reports" className="space-y-3">
                    <h2 className="section-title">Business reports</h2>
                    <p className={note}>{periodLabel(filters)} UTC · {brand === 'All' ? 'All brands' : brand}</p>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {(Object.keys(reportCards) as Report[]).map((report) => (
                            <ReportCard key={report} report={report} filters={filters} userId={user.id} />
                        ))}
                    </div>
                </section>
            )}
            {(can('monitoring.summary.view') || can('monitoring.diagnostics.view')) && (
                <section aria-label="System activity" className="space-y-3">
                    <h2 className="section-title">System activity</h2>
                    <BrandInstances>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {can('monitoring.summary.view') && (
                            <TrafficCards diagnostics={can('monitoring.diagnostics.view')} />
                        )}
                        {can('monitoring.diagnostics.view') && <SupplierCalls />}
                    </div>
                    </BrandInstances>
                </section>
            )}
        </>
    );
}
