'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, http } from '@/shared/lib/http';
import { useSession } from '@/shared/auth/useSession';
import { BrandInstances, useInstanceBrand } from '@/shared/nav/BrandScope';
import { HotelMarkupSettings } from './HotelMarkupSettings';
import { RunJobNow, SupplierCheckNow, jobName } from './OpsControls';
import { sectionFor } from '@/shared/nav/sections';
import { Button } from '@/shared/components/ui/button';
import { Gate, GridTable, date } from '@/features/monitoring/Controls';

type Call = { provider: string; response_status: number | null; duration_ms: number; created_at: string | null; operation?: string | null };
type Review = {
    id: string;
    hotel_id: string;
    score: string | null;
    review_date: string | null;
    headline: string | null;
    pros: string | null;
    cons: string | null;
};
type Job = {
    endpoint: string;
    schedule: string;
    last: { last_run: string; last_success: string | null; status: number; duration_ms: number } | null;
};
type Screens = {
    reviews: { rows: Review[]; next: string | null };
    suppliers: { recentCalls?: Call[]; calls: Call[] };
    travelgatex: { recentCalls?: Call[]; calls: Call[]; configured: boolean; context: string };
    duffel: { recentCalls?: Call[]; calls: Call[]; configured: boolean; balances: { currency: string; available: number }[] | null };
    mobile: { versions: { platform: string | null; version: string | null; devices: number; last: string | null }[] };
    communication: { transport: string; configured: boolean; html: string };
    crons: { jobs: Job[]; runnable?: string[] };
    settings: {
        brand: string;
        sender: string;
        maintenance: boolean;
        supplierStatus: string | null;
        checked: string | null;
    };
};
export type OperationsSlug = keyof Screens;

function Read<K extends OperationsSlug>({
    view,
    query = '',
    children,
}: {
    view: K;
    query?: string;
    children: (data: Screens[K]) => ReactNode;
}) {
    const { user } = useSession();
    const brand = useInstanceBrand();
    const params = new URLSearchParams(query);
    if (brand !== 'All') params.set('brand', brand);
    const search = params.size ? '?' + params : '';
    const result = useQuery({
        queryKey: ['operations', user?.id, view, search],
        enabled: !!user,
        retry: false,
        gcTime: 0,
        queryFn: ({ signal }) => http.get<Screens[K]>(`/admin/operations/${view}${search}`, signal, 'no-store'),
    });
    return (
        <>
            <Button variant="outline" disabled={result.isFetching} onClick={() => void result.refetch()}>
                Refresh
            </Button>
            {result.isError ? (
                <p role="alert">
                    {result.error instanceof ApiError && result.error.code === 'BRAND_SOURCE_UNAVAILABLE' ? result.error.message :
                     result.error instanceof ApiError && [401, 403].includes(result.error.status)
                        ? 'Access to this section was refused.'
                        : 'This data source is unavailable. Refresh to try again.'}
                </p>
            ) : result.data ? (
                children(result.data)
            ) : (
                <p role="status">Loading…</p>
            )}
        </>
    );
}

function SupplierActivity({ calls, recentCalls }: { calls: Call[]; recentCalls?: Call[] }) {
    const source = useInstanceBrand();
    const { can } = useSession();
    return <>
        <section className="space-y-2">
            <h2 className="font-semibold">Supplier calls in the last 24 hours</h2>
            {recentCalls ? <>
                <p className="text-sm text-muted-foreground">Up to 50 calls captured on this API since its last restart.</p>
                <Calls rows={recentCalls} />
            </> : <p>Recent activity is unavailable for this API.</p>}
            {can('monitoring.diagnostics.view') && <Link href="/monitoring/integrations" className="inline-block text-sm text-primary underline">Review recent supplier traffic</Link>}
        </section>
        {source === 'All' && (calls.length ? <details className="rounded-lg border bg-card px-4 py-3">
            <summary className="cursor-pointer font-medium">Saved supplier history
                <span className="ml-2 text-sm font-normal text-muted-foreground">Latest saved call · {date(calls[0].created_at)}</span>
            </summary>
            <p className="my-3 text-sm text-muted-foreground">The latest {calls.length === 1 ? 'saved call' : calls.length + ' saved calls'} across both brands. Each status describes the call at the time shown.</p>
            <Calls rows={calls} />
        </details> : <p className="text-sm text-muted-foreground">No saved supplier history.</p>)}
    </>;
}

function Calls({ rows }: { rows: Call[] }) {
    return <GridTable
        headers={['Observed', 'Supplier', 'Operation', 'HTTP status', 'Duration']}
        rows={rows.map((r) => [
            date(r.created_at),
            r.provider,
            r.operation ?? 'Unspecified',
            r.response_status === 429 ? '429 · Supplier rate limit reached' : r.response_status ?? 'Unknown',
            r.duration_ms + ' ms',
        ])}
        empty="No recent supplier calls observed on this API."
    />;
}

function Reviews() {
    const [cursors, setCursors] = useState<string[]>([]);
    const cursor = cursors[cursors.length - 1];
    return (
        <Read view="reviews" query={cursor ? '?before=' + encodeURIComponent(cursor) : ''}>
            {(data) => (
                <>
                    <GridTable
                        headers={[
                            'Hotel ID',
                            'Review date',
                            'Score',
                            'Headline',
                            'Positive feedback',
                            'Negative feedback',
                        ]}
                        rows={data.rows.map((r) => [r.hotel_id, r.review_date, r.score, r.headline, r.pros, r.cons])}
                        empty="No supplier reviews have been synced."
                    />
                    <div className="flex gap-3">
                        <Button
                            variant="outline"
                            disabled={!cursors.length}
                            onClick={() => setCursors(cursors.slice(0, -1))}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            disabled={!data.next}
                            onClick={() => data.next && setCursors([...cursors, data.next])}
                        >
                            Next
                        </Button>
                    </div>
                </>
            )}
        </Read>
    );
}

function Communication() {
    const [template, setTemplate] = useState('hotel-confirmation'),
        [locale, setLocale] = useState('en');
    return (
        <>
            <div className="flex flex-wrap gap-3">
                <label>
                    Template
                    <select
                        className="staff-field block"
                        value={template}
                        onChange={(e) => setTemplate(e.target.value)}
                    >
                        <option value="hotel-confirmation">Hotel confirmation</option>
                        <option value="hotel-cancellation">Hotel cancellation</option>
                        <option value="flight-confirmation">Flight confirmation</option>
                    </select>
                </label>
                {template !== 'flight-confirmation' && (
                    <label>
                        Language
                        <select
                            className="staff-field block"
                            value={locale}
                            onChange={(e) => setLocale(e.target.value)}
                        >
                            <option value="en">English</option>
                            <option value="ko">한국어</option>
                            <option value="ja">日本語</option>
                            <option value="zh">中文</option>
                        </select>
                    </label>
                )}
            </div>
            <Read
                view="communication"
                query={`?template=${template}&locale=${template === 'flight-confirmation' ? 'en' : locale}`}
            >
                {(data) => (
                    <>
                        <p>
                            Delivery transport · {data.transport} · {data.configured ? 'Configured' : 'Unconfigured'}
                        </p>
                        <p>Template preview with sample booking details</p>
                        <iframe
                            title="Booking email preview"
                            sandbox=""
                            referrerPolicy="no-referrer"
                            className="h-[65vh] w-full rounded border bg-white"
                            srcDoc={data.html.replace(
                                /<head[^>]*>/i,
                                (head) =>
                                    head +
                                    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">`,
                            )}
                        />
                    </>
                )}
            </Read>
        </>
    );
}

const screens: Record<OperationsSlug, () => ReactNode> = {
    reviews: Reviews,
    suppliers: () => <Read view="suppliers">{(data) => <SupplierActivity {...data} />}</Read>,
    travelgatex: () => (
        <>
            <Button asChild variant="outline" className="w-fit">
                <a href="https://app.travelgate.com/monitoring/logging" target="_blank" rel="noopener noreferrer">
                    Open Travelgate Logs Manager <ExternalLink aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                </a>
            </Button>
            <BrandInstances sharedHistory>
                <Read view="travelgatex">
                    {(data) => (
                        <>
                            <p>
                                API credentials · {data.configured ? 'Configured' : 'Unconfigured'} · Context · {data.context}
                            </p>
                            <SupplierActivity {...data} />
                        </>
                    )}
                </Read>
            </BrandInstances>
        </>
    ),
    duffel: () => (
        <Read view="duffel">
            {(data) => (
                <>
                    <h2 className="font-semibold">Available balance</h2>
                    {data.balances ? (
                        <GridTable
                            headers={['Currency', 'Available']}
                            rows={data.balances.map((b) => [b.currency, b.available])}
                            empty="Duffel returned no balances."
                        />
                    ) : (
                        <p>
                            {data.configured
                                ? 'Duffel balance is unavailable.'
                                : 'Duffel credentials are unconfigured.'}
                        </p>
                    )}
                    <SupplierActivity {...data} />
                </>
            )}
        </Read>
    ),
    mobile: () => (
        <Read view="mobile">
            {(data) => (
                <>
                    <a className="text-primary underline" href="https://github.com/FORHU/cheapest-go-mobile/releases">
                        Mobile releases and changelog
                    </a>
                    <h2 className="font-semibold">Versions reported by registered devices</h2>
                    <GridTable
                        headers={['Platform', 'App version', 'Devices', 'Last registered or updated']}
                        rows={data.versions.map((v) => [
                            v.platform,
                            v.version ?? 'Unreported',
                            v.devices,
                            date(v.last),
                        ])}
                        empty="No devices registered."
                    />
                </>
            )}
        </Read>
    ),
    communication: Communication,
    crons: () => (
        <Read view="crons">
            {(data) => (
                <GridTable
                    headers={[
                        'Scheduled task',
                        'Schedule (UTC)',
                        'Last run',
                        'HTTP status',
                        'Duration',
                        'Last success',
                        ...(data.runnable ? ['Run'] : []),
                    ]}
                    rows={data.jobs.map((j) => [
                        j.endpoint,
                        j.schedule,
                        j.last ? date(j.last.last_run) : 'No recorded run',
                        j.last?.status,
                        j.last && j.last.duration_ms + ' ms',
                        date(j.last?.last_success),
                        ...(data.runnable ? [data.runnable.includes(jobName(j.endpoint))
                            ? <RunJobNow key="run" name={jobName(j.endpoint)} />
                            : <span key="run" className="text-xs text-muted-foreground">Scheduler only</span>] : []),
                    ])}
                />
            )}
        </Read>
    ),
    settings: () => (
        <Read view="settings">
            {(data) => (
                <GridTable
                    headers={['Setting', 'Current value']}
                    rows={[
                        ['Active brand', data.brand],
                        ['Email sender', data.sender],
                        ['Stays maintenance', data.maintenance ? 'On' : 'Off'],
                        ['Recorded stays supplier status', data.supplierStatus ?? 'No observation'],
                        ['Supplier last checked', date(data.checked)],
                    ]}
                />
            )}
        </Read>
    ),
};

export function OperationsPage({ slug }: { slug: OperationsSlug }) {
    const section = sectionFor(slug)!;
    const Content = screens[slug];
    return (
        <Gate needs={section.needs}>
            <section className="console-page">
                <h1>{section.label}</h1>
                {slug === 'settings' && <HotelMarkupSettings />}
                {slug === 'settings' && <SupplierCheckNow />}
                {slug === 'settings' ? <BrandInstances><Content /></BrandInstances> : <Content />}
            </section>
        </Gate>
    );
}
