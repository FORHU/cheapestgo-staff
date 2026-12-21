'use client';

import Link from 'next/link';
import { useInstanceBrand, useStaffBrand } from '@/shared/nav/BrandScope';
import { useSearchParams } from 'next/navigation';
import { useState, Suspense } from 'react';
import { Button } from '@/shared/components/ui/button';
import {
    Controls,
    Gate,
    GridTable,
    LocalCoverage,
    Pager,
    Problem,
    date,
    number,
    panel,
    responseTime,
    useMonitor,
    useWindow,
} from './Controls';

type View = 'apis' | 'integrations' | 'logs' | 'errors';
const titles = { apis: 'APIs', integrations: 'Integrations', logs: 'Logs', errors: 'Errors' };

/**
 * Which client reported the failure, in words a person reading the inbox can act on.
 *
 * `flutter` is what the app sends and what the free-text search matches, but it names the
 * toolkit rather than the thing the guest was holding, so it is not what gets shown.
 */
const surfaceLabels: Record<string, string> = {
    cheapestgo: 'CheapestGo website',
    airanggo:   'AirangGo website',
    staff:      'Staff console',
    flutter:    'Mobile app',
};
const surfaceLabel = (s: string) => surfaceLabels[s] ?? s;
type Event = {
    time: string;
    event: string;
    service: string;
    surface: string | null;
    environment: string | null;
    severity: string | null;
    method: string | null;
    endpoint: string | null;
    status: number | null;
    duration: number | null;
    requestId: string | null;
    traceId: string | null;
    category: string | null;
    kind: string | null;
    site: string | null;
    workflow: string | null;
    provider: string | null;
    code: string | null;
    attempt?: string | null;
    business?: string | null;
    delivery?: string | null;
    outcome?: string | null;
};
type EventPage = { rows: Event[]; total: number; pageSize?: number; end: number; limited: boolean };
const link = 'break-all font-medium text-primary underline decoration-primary/35 underline-offset-3 hover:decoration-primary';
// Display only: a tinted pill per log level and per HTTP result, so errors stand out in a long list.
function severityTone(level: string) {
    const v = level.toUpperCase();
    return v === 'ERROR' || v === 'FATAL' ? 'tone-error' : v.startsWith('WARN') ? 'tone-warn' : v === 'INFO' ? 'tone-info' : 'tone-debug';
}
const Severity = ({ value }: { value: string | null }) =>
    value ? <span className={`log-level ${severityTone(value)}`}>{value}</span> : null;
function statusTone(status: number, quiet: boolean) {
    if (quiet) return 'tone-debug';
    return status >= 500 ? 'tone-error' : status >= 400 ? 'tone-warn' : status >= 300 ? 'tone-info' : 'tone-ok';
}
const filterNames = ['search', 'endpoint', 'method', 'status', 'severity', 'category', 'trace'] as const;
function responseMeaning(status: number) {
    const known: Record<number, string> = {
        200: 'OK',
        201: 'Created',
        204: 'No content',
        304: 'Unchanged',
        400: 'Invalid request',
        401: 'Sign-in required',
        403: 'Access denied',
        404: 'Resource not found',
        409: 'Conflict',
        422: 'Validation failed',
        429: 'Too many requests',
        499: 'Connection closed before completion',
        500: 'Internal server error',
        502: 'Bad gateway',
        503: 'Service unavailable',
        504: 'Gateway timeout',
    };
    return (
        known[status] ??
        (status >= 500
            ? 'Server error'
            : status >= 400
              ? 'Request error'
              : status >= 300
                ? 'Redirect'
                : status >= 200
                  ? 'Success'
                  : 'Informational')
    );
}
function eventDetail(r: Event, range: string, end: number) {
    return (
        <details>
            <summary className="cursor-pointer text-primary">Details</summary>
            <dl className="mt-2 min-w-48 space-y-1">
                {Object.entries({
                    Time: date(r.time),
                    Operation: [r.method, r.endpoint].filter(Boolean).join(' ') || null,
                    'HTTP response': r.status == null ? null : `${r.status} · ${responseMeaning(r.status)}`,
                    'Live inbox connection': r.status === 499 && r.endpoint === '/api/v2/admin/support/stream'
                        ? 'The browser or a proxy closed the connection. Older records include the time the inbox stayed connected.'
                        : null,
                    'Time taken': r.duration == null ? null : number(r.duration, ' ms'),
                    Service: r.service,
                    'Reported by': r.surface && surfaceLabel(r.surface),
                    Environment: r.environment,
                    Severity: r.severity,
                    Message: r.event,
                    'Request ID': r.requestId,
                    'Trace ID': r.traceId,
                    'Booking workflow': r.workflow,
                    Category: r.category,
                    'Error detail': r.kind,
                    'Stack location': r.site,
                    Provider: r.provider,
                    'Provider code': r.code,
                    'Supplier attempt ID': r.attempt,
                    'Supplier result': r.business,
                    'Delivery ID': r.delivery,
                    'Job outcome': r.outcome,
                })
                    .filter(([, v]) => v != null)
                    .map(([k, v]) => (
                        <div key={k}>
                            <dt className="text-xs text-muted-foreground">{k}</dt>
                            <dd className="break-all">{v}</dd>
                        </div>
                    ))}
            </dl>
            {traceLink(r, range, end)}
        </details>
    );
}
const traceLink = (r: Event, range: string, end: number) =>
    r.traceId ? (
        <Link className={link} href={`/monitoring/traces/${r.traceId}?range=${range}&end=${end}`}>
            View trace
        </Link>
    ) : null;
function Events({ view }: { view: 'apis' | 'logs' }) {
    const params = useSearchParams(),
        opt = useWindow(params.get('range') ?? '1h', params.get('service') ?? 'all');
    const initial = Object.fromEntries(filterNames.map((k) => [k, params.get(k) ?? '']));
    const [draft, setDraft] = useState(initial),
        [filters, setFilters] = useState(initial),
        [sort, setSort] = useState('newest');
    const [page, setPage] = useState(1),
        [size, setSize] = useState(25),
        [end, setEnd] = useState(params.get('end') ?? '');
    const reset = () => {
        setPage(1);
        setEnd('');
    };
    const query = useMonitor<EventPage>(
        view,
        {
            ...filters,
            range: opt.range,
            service: opt.service,
            sort,
            page: String(page),
            pageSize: size === 25 ? '' : String(size),
            end,
        },
        end ? 0 : opt.refresh,
    );
    const rows = query.data?.rows ?? [],
        until = query.data?.end ?? 0;
    const choices: Record<string, string[]> = {
        method: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'OTHER'],
        severity: ['INFO', 'WARN', 'ERROR', 'DEBUG', 'FATAL'],
        category: ['client', 'backend', 'database', 'supplier', 'booking', 'payment'],
    };
    return (
        <>
            <Controls
                options={opt}
                change={reset}
                onRefresh={() => {
                    if (end) reset();
                    else void query.refetch();
                }}
            />
            <form
                className="filter-bar text-sm"
                onSubmit={(e) => {
                    e.preventDefault();
                    setFilters(draft);
                    setPage(1);
                }}
            >
                {filterNames
                    .filter((k) => view === 'logs' || k !== 'severity')
                    .map((k) => (
                        <label className="capitalize" key={k}>
                            {k === 'endpoint'
                                ? 'Route template'
                                : k === 'trace'
                                  ? 'Trace ID'
                                  : k === 'status'
                                    ? 'HTTP status'
                                    : k}
                            {choices[k] ? (
                                <select
                                    className="staff-field block"
                                    value={draft[k]}
                                    onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                                >
                                    <option value="">All</option>
                                    {choices[k].map((v) => (
                                        <option key={v}>{v}</option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    className="staff-field block max-w-full"
                                    value={draft[k]}
                                    type="search"
                                    maxLength={k === 'trace' ? 32 : k === 'endpoint' ? 160 : 100}
                                    pattern={
                                        k === 'trace'
                                            ? '[a-f0-9]{32}'
                                            : k === 'status'
                                              ? 'failed|[1-5]([0-9]{2}|xx)'
                                              : undefined
                                    }
                                    list={k === 'status' ? 'http-status-filters' : undefined}
                                    placeholder={k === 'status' ? 'failed, 5xx or 500' : undefined}
                                    onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                                />
                            )}
                        </label>
                    ))}
                <datalist id="http-status-filters">
                    <option value="failed">All failures (4xx and 5xx)</option>
                    <option value="4xx">Client errors</option>
                    <option value="5xx">Server errors</option>
                </datalist>
                <Button>Apply filters</Button>
            </form>
            <label className="block text-sm">
                Sort{' '}
                <select
                    className="staff-field"
                    value={sort}
                    onChange={(e) => {
                        setSort(e.target.value);
                        setPage(1);
                    }}
                >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="slowest">Longest duration</option>
                </select>
            </label>
            {query.isError ? (
                <Problem error={query.error} />
            ) : !query.data ? (
                <p>Loading events…</p>
            ) : (
                <>
                    <LocalCoverage source={query.data.local} />
                    {query.data.limited && (
                        <p className="callout callout-warn">
                            Showing a window of 1,000 matching events. Narrow the time range for other events.
                        </p>
                    )}
                    <GridTable
                        headers={
                            view === 'apis'
                                ? ['Time', 'Method', 'Endpoint', 'Status', 'Duration', 'Trace', 'Details']
                                : ['Time', 'Severity', 'Service', 'Message', 'Trace', 'Details']
                        }
                        rows={rows.map((r) =>
                            view === 'apis'
                                ? [
                                      date(r.time),
                                      r.method,
                                      r.endpoint,
                                      r.status == null ? null : (
                                          <span
                                              title={responseMeaning(r.status)}
                                              className={`status-pill ${statusTone(r.status, r.status === 499 && r.endpoint === '/api/v2/admin/support/stream')}`}
                                          >
                                              {r.status} · {responseMeaning(r.status)}
                                          </span>
                                      ),
                                      number(r.duration, ' ms'),
                                      traceLink(r, opt.range, until),
                                      eventDetail(r, opt.range, until),
                                  ]
                                : [
                                      date(r.time),
                                      <Severity key="severity" value={r.severity} />,
                                      r.service,
                                      r.event,
                                      traceLink(r, opt.range, until),
                                      eventDetail(r, opt.range, until),
                                  ],
                        )}
                    />
                    <Pager
                        page={page}
                        total={query.data.total}
                        count={rows.length}
                        pageSize={query.data.pageSize}
                        onPage={(p, nextSize) => {
                            setSize(nextSize);
                            opt.setRefresh(0);
                            setEnd(String(until));
                            setPage(p);
                        }}
                    />
                </>
            )}
        </>
    );
}
type Group = { category: string; operation: string; kind: string; count: string; first: string; last: string };
function Errors() {
    const { brand } = useStaffBrand();
    const source = useInstanceBrand();
    const showStored = !(brand === 'All' && source === 'AirangGo');
    const opt = useWindow(),
        [page, setPage] = useState(1),
        [size, setSize] = useState(25),
        [end, setEnd] = useState(''),
        [sort, setSort] = useState('newest');
    const q = useMonitor<{
        rows: Group[];
        pageSize?: number;
        hasMore: boolean;
        end: number;
        recentErrors?: (Pick<Group, 'operation' | 'kind' | 'last'> & { count: number })[];
    }>(
        'errors',
        {
            range: opt.range,
            service: opt.service,
            page: String(page),
            pageSize: size === 25 ? '' : String(size),
            sort,
            end,
        },
        end ? 0 : opt.refresh,
    );
    const reset = () => {
        setEnd('');
        setPage(1);
    };
    return (
        <>
            <Controls
                options={opt}
                change={reset}
                onRefresh={() => {
                    if (end) reset();
                    else void q.refetch();
                }}
            />
            <label>
                Last occurrence{' '}
                <select
                    className="staff-field"
                    value={sort}
                    onChange={(e) => {
                        reset();
                        setSort(e.target.value);
                    }}
                >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                </select>
            </label>
            {q.isError ? (
                <Problem error={q.error} />
            ) : q.data ? (
                <>
                    {q.data.local && <LocalCoverage source={q.data.local} />}
                    {q.data.recentErrors && (
                        <>
                            <h2 className="font-semibold">Recent server errors on this instance</h2>
                            <GridTable
                                headers={['Operation', 'Error', 'Observed count', 'Last seen']}
                                rows={q.data.recentErrors.map((e) => [e.operation, e.kind, e.count, date(e.last)])}
                            />
                        </>
                    )}
                    {showStored && <>{q.data.local && <h2 className="font-semibold">Stored error groups</h2>}
                    <GridTable
                        headers={['Category', 'Operation', 'Error', 'Lifetime occurrences', 'First seen', 'Last seen']}
                        rows={q.data.rows.map((r) => [
                            r.category,
                            r.operation,
                            r.kind,
                            r.count,
                            date(r.first),
                            date(r.last),
                        ])}
                    />
                    <Pager
                        page={page}
                        more={q.data.hasMore}
                        count={q.data.rows.length}
                        pageSize={q.data.pageSize}
                        onPage={(n, nextSize) => {
                            setSize(nextSize);
                            opt.setRefresh(0);
                            setEnd(String(q.data.end));
                            setPage(n);
                        }}
                    /></>}
                </>
            ) : (
                <p>Loading groups…</p>
            )}
        </>
    );
}
type Provider = {
    provider: string;
    state: string;
    total: number;
    successes: number;
    failures: number;
    timeouts: number;
    failureRate: number | null;
    average: number | null;
    p95: number | null;
    success: string | null;
    failure: string | null;
    recentFailures: { time: string; code: string | null; status: number | null }[];
    codes: string[];
    incidents: string[];
};
function Integrations() {
    const opt = useWindow(),
        [order, setOrder] = useState('provider');
    const q = useMonitor<{ rows: Provider[]; statusAvailable: boolean; alertsAvailable: boolean }>(
        'integrations',
        { range: opt.range },
        opt.refresh,
    );
    const rows = [...(q.data?.rows ?? [])].sort((a, b) =>
        order === 'provider' ? a.provider.localeCompare(b.provider) : b.failures - a.failures,
    );
    const peak = Math.max(1, ...rows.map((r) => r.total));
    return (
        <>
            <Controls options={opt} service={false} onRefresh={() => void q.refetch()} />
            <label>
                Sort{' '}
                <select className="staff-field" value={order} onChange={(e) => setOrder(e.target.value)}>
                    <option value="provider">Provider name</option>
                    <option value="failures">Most failures</option>
                </select>
            </label>
            {q.isError ? (
                <Problem error={q.error} />
            ) : q.data ? (
                <>
                    <LocalCoverage source={q.data.local} />
                    {!q.data.statusAvailable && <p role="alert">Provider status is unavailable.</p>}
                    <GridTable
                        headers={[
                            'Provider',
                            'Availability',
                            'Recorded calls',
                            'Failures',
                            'Failure rate',
                            'Average response',
                            'Details',
                        ]}
                        rows={rows.map((r) => [
                            r.provider,
                            r.state,
                            <div className="min-w-20 tabular-nums">
                                {number(r.total)}
                                <div aria-hidden="true" className="mt-1 h-1.5 rounded-sm bg-muted">
                                    <div
                                        className="h-full rounded-sm bg-primary"
                                        style={{ width: (100 * r.total) / peak + '%' }}
                                    />
                                </div>
                            </div>,
                            r.failures,
                            number(r.failureRate, '%'),
                            responseTime(r.average),
                            <details>
                                <summary className="cursor-pointer text-primary">Call details</summary>
                                <dl className="mt-2 min-w-48 space-y-1">
                                    {Object.entries({
                                        'Successful calls': number(r.successes),
                                        'Timed out': number(r.timeouts),
                                        '95 in 100 calls finish within': responseTime(r.p95),
                                        'Last success': date(r.success),
                                        'Last failure': date(r.failure),
                                        'Recent error codes': r.codes.join(', ') || 'None recorded',
                                        'Active incidents': q.data.alertsAvailable
                                            ? r.incidents.join(', ') || 'None'
                                            : 'Unavailable',
                                    }).map(([label, value]) => (
                                        <div key={label}>
                                            <dt className="text-xs text-muted-foreground">{label}</dt>
                                            <dd>{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                                {r.recentFailures.length > 0 && (
                                    <>
                                        <p className="mt-2 font-medium">Recent failed calls</p>
                                        <ul>
                                            {r.recentFailures.map((f, i) => (
                                                <li key={i}>
                                                    {date(f.time)} · {f.code ?? f.status ?? 'Failure'}
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                )}
                            </details>,
                        ])}
                    />
                </>
            ) : (
                <p>Loading providers…</p>
            )}
        </>
    );
}
export function Diagnostic({ view }: { view: View }) {
    return (
        <Gate needs="monitoring.diagnostics.view">
            <section className="console-page">
                <h1>{titles[view]}</h1>
                <Suspense fallback={<p>Loading…</p>}>
                    {view === 'integrations' ? (
                        <Integrations />
                    ) : view === 'errors' ? (
                        <Errors />
                    ) : (
                        <Events view={view} />
                    )}
                </Suspense>
            </section>
        </Gate>
    );
}
export function Trace({ id }: { id: string }) {
    return (
        <Gate needs="monitoring.diagnostics.view">
            <Suspense>
                <TraceContent id={id} />
            </Suspense>
        </Gate>
    );
}
function TraceContent({ id }: { id: string }) {
    const params = useSearchParams(),
        q = useMonitor<{
            retained: boolean;
            spans: { time: string; method: string; endpoint: string; duration: number; status: number }[];
        }>(`traces/${encodeURIComponent(id)}`, {});
    const search = new URLSearchParams({ trace: id, range: params.get('range') ?? '1h' });
    const end = params.get('end');
    if (end) search.set('end', end);
    return (
        <section className="console-page">
            <h1>Request trace</h1>
            <LocalCoverage source={q.data?.local} />
            {q.data?.local && <p className="text-sm">The span covers the request handled by this API instance.</p>}
            <div className={panel}>
                <p className="break-all font-mono">{id}</p>
                <Link className={link} href={`/monitoring/logs?${search}`}>
                    View correlated logs
                </Link>
            </div>
            {q.isError ? (
                <Problem error={q.error} />
            ) : q.data ? (
                q.data.retained ? (
                    <GridTable
                        headers={['Started', 'Method', 'Endpoint', 'Status', 'Duration']}
                        rows={q.data.spans.map((s) => [
                            date(s.time),
                            s.method,
                            s.endpoint,
                            s.status,
                            number(s.duration, ' ms'),
                        ])}
                    />
                ) : (
                    <p>This trace was not retained. Its logs can still be queried.</p>
                )
            ) : (
                <p>Loading trace…</p>
            )}
        </section>
    );
}
