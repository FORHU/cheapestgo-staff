'use client';

import Link from 'next/link';
import { useSession } from '@/shared/auth/useSession';
import { Controls, Gate, GridTable, Problem, RefreshControls, date, number, panel, useMonitor, useWindow } from './Controls';
import { diagnosticsSections } from './diagnostics-sections';

type Source<T> = { available: boolean; data: T | null; reason?: string };
type Traffic = {
    total: number;
    succeeded: number;
    failed: number;
    average: number | null;
    p95: number | null;
    p99: number | null;
    errorRate: number | null;
    observed: string | null;
    availability: { status: number; observed: string } | null;
};
type Summary = {
    databaseReadyNow?: boolean;
    traffic: Source<Traffic>;
    host: Source<Record<string, number | null>>;
    alerts: Source<number>;
    suppliers: Source<{ provider: string; state: string }[]>;
    end: number;
};
const stale = (time: string | null | undefined) => !!time && Date.now() - Date.parse(time) > 15 * 60000;
export function health(data: Summary) {
    const traffic = data.traffic.data,
        host = data.host.data,
        probe = traffic?.availability;
    if (
        (data.alerts.data ?? 0) > 0 ||
        (host?.['Database availability'] === 0 || data.databaseReadyNow === false) ||
        (probe && !stale(probe.observed) && probe.status >= 400) ||
        data.suppliers.data?.some((p) => p.state === 'Failing')
    )
        return 'Degraded';
    if ([data.traffic, data.host, data.alerts, data.suppliers].some((s) => !s.available))
        return 'Monitoring unavailable';
    const hostTime = host?.['Last infrastructure sample'];
    if (stale(traffic?.observed) || stale(probe?.observed) || (hostTime && Date.now() - hostTime * 1000 > 900000))
        return 'Stale observations';
    if (!probe || host?.['Database availability'] == null) return 'Insufficient observations';
    return 'Healthy';
}
export function Overview() {
    return (
        <Gate needs="monitoring.summary.view">
            <OverviewContent />
        </Gate>
    );
}
function OverviewContent() {
    const opt = useWindow(),
        { can } = useSession();
    const q = useMonitor<Summary>('overview', { range: opt.range, service: opt.service }, opt.refresh),
        data = q.data;
    const t = data?.traffic.data,
        h = data?.host.data,
        state = data && health(data);
    const cards = [
        ['Requests', number(t?.total)],
        ['Successful', number(t?.succeeded)],
        ['Failed', number(t?.failed)],
        ['Error rate', number(t?.errorRate, '%')],
        ['Average latency', number(t?.average, ' ms')],
        ['p95 latency', number(t?.p95, ' ms')],
        ['p99 latency', number(t?.p99, ' ms')],
    ];
    return (
        <section className="console-page">
            <h1>Monitoring overview</h1>
            <Controls options={opt} onRefresh={() => void q.refetch()} />
            {q.isError ? (
                <Problem error={q.error} />
            ) : !data ? (
                <p role="status">Loading observations…</p>
            ) : (
                <>
                    <div className={panel}>
                        <h2 className="text-sm text-muted-foreground">Overall health</h2>
                        <p
                            className={`text-2xl font-semibold ${state === 'Healthy' ? 'text-emerald-500' : state === 'Monitoring unavailable' || state === 'Degraded' ? 'text-destructive' : 'text-amber-500'}`}
                        >
                            {state}
                        </p>
                        <p className="text-sm">Latest request · {date(t?.observed)}</p>
                        {data.traffic.reason === 'identity_missing' && (
                            <p>The API has no monitoring client certificate. Operations needs to connect the private monitoring reader to collect traffic, traces and alerts.</p>
                        )}
                    </div>
                    <div>
                        <h2 className="mb-2 font-semibold">Request traffic</h2>
                        {!data.traffic.available ? (
                            data.traffic.reason === 'identity_missing' ? <p>Traffic history is unavailable.</p> : <Problem error={null} />
                        ) : (
                            <>
                                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                                    {cards.map(([label, value]) => (
                                        <div className={panel} key={label}>
                                            <dt className="text-sm text-muted-foreground">{label}</dt>
                                            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
                                        </div>
                                    ))}
                                </div>
                                {t?.total === 0 && <p>No requests observed in this time range.</p>}
                                {can('monitoring.diagnostics.view') && diagnosticsSections.length > 0 && (
                                    <Link
                                        className="text-primary underline"
                                        href={`/monitoring/apis?status=failed&range=${opt.range}&service=${opt.service}&end=${data.end}`}
                                    >
                                        Investigate failed requests
                                    </Link>
                                )}
                            </>
                        )}
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className={panel}>
                            <h2 className="mb-2 font-semibold">Platform</h2>
                            <p>
                                API health check ·{' '}
                                {t?.availability
                                    ? `HTTP ${t.availability.status} · ${date(t.availability.observed)}`
                                    : data.traffic.available
                                      ? 'No observation'
                                      : 'Unavailable'}
                            </p>
                            <p>Active incidents · {data.alerts.available ? number(data.alerts.data) : 'Unavailable'}</p>
                            {data.databaseReadyNow !== undefined && <p>Database readiness now · {data.databaseReadyNow ? 'Available' : 'Unavailable'}</p>}
                            {data.host.available ? (
                                <>
                                    <p>
                                        Database ·{' '}
                                        {h?.['Database availability'] == null
                                            ? 'No sample'
                                            : h['Database availability'] === 1
                                              ? 'Available'
                                              : 'Down'}
                                    </p>
                                    {['CPU (%)', 'Memory (%)', 'Disk (%)'].map((k) => (
                                        <p key={k}>
                                            {k} · {number(h?.[k])}
                                        </p>
                                    ))}
                                </>
                            ) : (
                                data.host.reason === 'identity_missing' ? <p>Host metrics are unavailable.</p> : <Problem error={null} />
                            )}
                        </div>
                        <div className={panel}>
                            <h2 className="mb-2 font-semibold">Providers</h2>
                            {data.suppliers.available ? (
                                <GridTable
                                    headers={['Provider', 'Last known status']}
                                    rows={(data.suppliers.data ?? []).map((p) => [p.provider, p.state])}
                                />
                            ) : (
                                data.suppliers.reason === 'identity_missing' ? <p>Provider telemetry is unavailable.</p> : <Problem error={null} />
                            )}
                        </div>
                    </div>
                </>
            )}
        </section>
    );
}
export function Alerts({ view }: { view: 'incidents' | 'rules' }) {
    return (
        <Gate needs={view === 'rules' ? 'monitoring.rules.manage' : 'monitoring.incidents.manage'}>
            <AlertList view={view} />
        </Gate>
    );
}
function AlertList({ view }: { view: 'incidents' | 'rules' }) {
    const opt = useWindow(),
        q = useMonitor<{ rows: { name: string; state: string; severity?: string; time?: string }[]; total?: number }>(
            view,
            {},
            opt.refresh,
        );
    return (
        <section className="console-page">
            <h1>{view === 'rules' ? 'Alert rules' : 'Alerts & Incidents'}</h1>
            <RefreshControls refresh={opt.refresh} setRefresh={opt.setRefresh} onRefresh={() => void q.refetch()} />
            {q.isError ? (
                <Problem error={q.error} />
            ) : q.data ? (
                <>
                    <GridTable
                        headers={view === 'rules' ? ['Rule', 'State'] : ['Alert', 'State', 'Severity', 'Started']}
                        rows={q.data.rows.map((r) =>
                            view === 'rules' ? [r.name, r.state] : [r.name, r.state, r.severity, date(r.time)],
                        )}
                        empty={view === 'rules' ? 'No alert rules configured.' : 'No active incidents.'}
                    />
                    {(q.data.total ?? 0) > 100 && <p>Showing 100 of {q.data.total} alerts.</p>}
                </>
            ) : (
                <p>Loading…</p>
            )}
        </section>
    );
}
