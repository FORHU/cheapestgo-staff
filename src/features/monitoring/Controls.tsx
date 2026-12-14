'use client';

import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { http, ApiError } from '@/shared/lib/http';
import { useSession } from '@/shared/auth/useSession';
import { useInstanceBrand } from '@/shared/nav/BrandScope';
import type { Permission } from '@/shared/auth/permissions';
import { Button } from '@/shared/components/ui/button';
import { RefreshCw } from 'lucide-react';

export const panel = 'rounded-xl border bg-card p-4 sm:p-5';
export const number = (n: number | null | undefined, unit = '') =>
    n == null ? 'No sample' : `${n.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit}`;
export function responseTime(ms: number | null | undefined) {
    if (ms == null) return 'No sample';
    if (ms < 100) return number(ms, ' ms');
    return `${(ms / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} s`;
}
export const date = (s: string | null | undefined) => (s ? new Date(s).toLocaleString() : 'No observation');
export function Gate({ needs, children }: { needs: Permission; children: ReactNode }) {
    const { can, loading } = useSession();
    if (loading)
        return (
            <p className="console-page" role="status">
                Checking access…
            </p>
        );
    if (!can(needs)) return <p className="console-page">This account cannot view this monitoring screen.</p>;
    return <>{children}</>;
}
export function useWindow(initialRange = '1h', initialService = 'all') {
    const [range, setRange] = useState(initialRange),
        [service, setService] = useState(initialService),
        [refresh, setRefresh] = useState(0);
    return { range, setRange, service, setService, refresh, setRefresh };
}
export type LocalSource = {
    brand: string;
    started: string;
    since: string;
    capacity: number;
    partial: boolean;
    serviceObserved: boolean;
};
export function LocalCoverage({ source, events = true }: { source?: LocalSource; events?: boolean }) {
    if (!source) return null;
    return (
        <p className="text-sm text-muted-foreground">
            {source.brand} · This API instance · Started {date(source.started)}.
            {events &&
                (source.serviceObserved
                    ? ` Showing up to ${number(source.capacity)} recent events. Coverage begins ${date(source.since)}.${source.partial ? ' The selected range starts before retained history.' : ''}`
                    : ' The selected service is outside this instance’s coverage. Select All services or cheapestgo-api.')}
        </p>
    );
}
export function useMonitor<T>(view: string, params: Record<string, string>, refresh = 0, enabled = true) {
    const { user } = useSession();
    const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== ''));
    const instance = useInstanceBrand();
    const source = params.brand ?? instance;
    if (source !== 'All') search.set('brand', source);
    return useQuery({
        queryKey: ['monitoring', user?.id, view, search.toString()],
        queryFn: ({ signal }) =>
            http.get<T & { local?: LocalSource }>(`/admin/monitoring/${view}?${search}`, signal, 'no-store'),
        enabled: !!user && enabled,
        retry: false,
        gcTime: 0,
        refetchInterval: refresh || false,
    });
}
export function Controls({
    options,
    onRefresh,
    service = true,
    change,
}: {
    options: ReturnType<typeof useWindow>;
    onRefresh: () => void;
    service?: boolean;
    change?: () => void;
}) {
    return (
        <div className="surface flex flex-wrap items-end gap-3 p-4 text-sm [&_label]:grid [&_label]:gap-1.5 sm:p-5">
            <label>
                Time range
                <select
                    className="staff-field block"
                    value={options.range}
                    onChange={(e) => {
                        options.setRange(e.target.value);
                        change?.();
                    }}
                >
                    {[['15m', '15 minutes'], ['1h', '1 hour'], ['6h', '6 hours'], ['24h', '24 hours']].map(([v, label]) => (
                        <option key={v} value={v}>{label}</option>
                    ))}
                </select>
            </label>
            {service && (
                <label>
                    Request service
                    <select
                        className="staff-field block"
                        value={options.service}
                        onChange={(e) => {
                            options.setService(e.target.value);
                            change?.();
                        }}
                    >
                        {['all', 'cheapestgo-api', 'cheapestgo-web', 'airanggo-web', 'cheapestgo-staff'].map((v) => (
                            <option key={v} value={v}>
                                {v === 'all' ? 'All services' : v}
                            </option>
                        ))}
                    </select>
                </label>
            )}
            <RefreshControls
                refresh={options.refresh}
                setRefresh={(interval) => {
                    options.setRefresh(interval);
                    if (interval) change?.();
                }}
                onRefresh={onRefresh}
            />
        </div>
    );
}
export function RefreshControls({
    refresh,
    setRefresh,
    onRefresh,
}: {
    refresh: number;
    setRefresh: (interval: number) => void;
    onRefresh: () => void;
}) {
    return (
        <div className="flex flex-wrap items-end gap-3 text-sm">
            <label>
                Auto-refresh
                <select
                    className="staff-field block"
                    value={refresh}
                    onChange={(e) => setRefresh(Number(e.target.value))}
                >
                    {[
                        [0, 'Off'],
                        [30000, '30 seconds'],
                        [60000, '1 minute'],
                        [300000, '5 minutes'],
                    ].map(([v, label]) => (
                        <option key={v} value={v}>
                            {label}
                        </option>
                    ))}
                </select>
            </label>
            <Button variant="outline" onClick={onRefresh}>
                <RefreshCw aria-hidden />Refresh
            </Button>
        </div>
    );
}
export function Problem({ error }: { error: unknown }) {
    const message =
        error instanceof ApiError && error.code === 'BRAND_SOURCE_UNAVAILABLE' ? error.message :
          error instanceof ApiError && error.code === 'MONITORING_IDENTITY_MISSING'
            ? 'Telemetry is disconnected. Operations needs to connect the private monitoring reader and install the API client certificate.'
            : error instanceof ApiError && [401, 403].includes(error.status)
              ? 'Access to this monitoring screen was refused.'
              : 'Monitoring is unavailable. Refresh to try again.';
    return (
        <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">
            {message}
        </p>
    );
}
export function GridTable({
    headers,
    rows,
    empty = 'No observations in this time range.',
}: {
    headers: string[];
    rows: ReactNode[][];
    empty?: string;
}) {
    if (!rows.length) return <p className="rounded-lg border border-dashed p-4 text-muted-foreground">{empty}</p>;
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm">
                <thead className="bg-muted">
                    <tr>
                        {headers.map((h) => (
                            <th scope="col" key={h} className="whitespace-nowrap px-3 py-2">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => (
                        <tr key={i} className="border-t align-top">
                            {row.map((v, j) => (
                                <td key={j} className="px-3 py-2">
                                    {v ?? '—'}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
export function Pager({
    page,
    pageSize,
    count,
    total,
    more,
    onPage,
}: {
    page: number;
    pageSize?: number;
    count: number;
    total?: number;
    more?: boolean;
    onPage: (n: number, size: number) => void;
}) {
    const size = pageSize ?? 25;
    const first = (page - 1) * size + 1;
    const pages = total === undefined ? undefined : Math.max(1, Math.ceil(total / size));
    return (
        <nav aria-label="Results pagination" className="flex flex-wrap items-center gap-2 text-sm">
            <span aria-live="polite" className="mr-auto tabular-nums text-muted-foreground">
                {count
                    ? `Rows ${number(first)}–${number(first + count - 1)}${total === undefined ? '' : ' of ' + number(total)}`
                    : 'No rows on this page'}
            </span>
            {pageSize !== undefined && (
                <label>
                    Rows per page{' '}
                    <select className="staff-field" value={size} onChange={(e) => onPage(1, Number(e.target.value))}>
                        {[10, 25, 50].map((n) => (
                            <option key={n}>{n}</option>
                        ))}
                    </select>
                </label>
            )}
            <Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1, size)}>
                Previous
            </Button>
            {pages !== undefined && pages > 1 ? (
                <label>
                    Page{' '}
                    <select
                        aria-label="Jump to page"
                        className="staff-field"
                        value={page}
                        onChange={(e) => onPage(Number(e.target.value), size)}
                    >
                        {Array.from({ length: Math.max(page, pages) }, (_, i) => (
                            <option key={i + 1}>{i + 1}</option>
                        ))}
                    </select>{' '}
                    of {pages}
                </label>
            ) : (
                <span>Page {page}</span>
            )}
            <Button
                variant="outline"
                disabled={!(more ?? (pages !== undefined && page < pages))}
                onClick={() => onPage(page + 1, size)}
            >
                Next
            </Button>
        </nav>
    );
}
