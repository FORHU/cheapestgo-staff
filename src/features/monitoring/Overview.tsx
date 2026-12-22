'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { useStaffBrand, useInstanceBrand } from '@/shared/nav/BrandScope';
import { incidentLabel, useOpenIncidents } from './incidentFeed';
import { IncidentActions } from '@/features/operations/OpsControls';
import { useSession } from '@/shared/auth/useSession';
import {
    Controls,
    Gate,
    GridTable,
    LocalCoverage,
    Problem,
    RefreshControls,
    date,
    number,
    panel,
    useMonitor,
    useWindow,
} from './Controls';
import { diagnosticsSections } from './diagnostics-sections';
import { TrafficCharts, type Traffic } from './TrafficCharts';

type Source<T> = { available: boolean; data: T | null; reason?: string };
type Summary = {
    process?: { uptimeSeconds: number; rssMiB: number };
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
        host?.['Database availability'] === 0 ||
        data.databaseReadyNow === false ||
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
        state =
            data &&
            (data.local
                ? !data.databaseReadyNow
                    ? 'Database unavailable'
                    : data.alerts.data
                      ? 'Elevated API server errors'
                      : 'API responding · database ready'
                : health(data));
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
                        <h2 className="text-sm text-muted-foreground">
                            {data.local ? 'Current API health' : 'Overall health'}
                        </h2>
                        <p
                            className={`text-2xl font-semibold ${state === 'Healthy' || state === 'API responding · database ready' ? 'text-emerald-500' : data.local || state === 'Monitoring unavailable' || state === 'Degraded' ? 'text-destructive' : 'text-amber-500'}`}
                        >
                            {state}
                        </p>
                        <p className="text-sm">Latest request · {date(t?.observed)}</p>
                        <LocalCoverage source={data.local} />
                        {data.traffic.reason === 'identity_missing' && (
                            <p>
                                The API has no monitoring client certificate. Operations needs to connect the private
                                monitoring reader to collect traffic, traces and alerts.
                            </p>
                        )}
                    </div>
                    <div>
                        <h2 className="mb-2 font-semibold">Request traffic</h2>
                        {data.local?.serviceObserved === false ? (
                            <p>Request traffic is outside local coverage for this service.</p>
                        ) : !data.traffic.available ? (
                            data.traffic.reason === 'identity_missing' ? (
                                <p>Traffic history is unavailable.</p>
                            ) : (
                                <Problem error={null} />
                            )
                        ) : (
                            <>
                                {t && <TrafficCharts traffic={t} />}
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
                            <p>
                                {data.local ? 'Active local checks' : 'Active incidents'} ·{' '}
                                {data.alerts.available ? number(data.alerts.data) : 'Unavailable'}
                            </p>
                            {data.databaseReadyNow !== undefined && (
                                <p>Database readiness now · {data.databaseReadyNow ? 'Available' : 'Unavailable'}</p>
                            )}
                            {data.process ? (
                                <>
                                    <p>Process memory · {number(data.process.rssMiB, ' MiB')}</p>
                                    <p>Process uptime · {number(data.process.uptimeSeconds, ' s')}</p>
                                </>
                            ) : data.host.available ? (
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
                            ) : data.host.reason === 'identity_missing' ? (
                                <p>Host metrics are unavailable.</p>
                            ) : (
                                <Problem error={null} />
                            )}
                        </div>
                        <div className={panel}>
                            <h2 className="mb-2 font-semibold">Providers</h2>
                            {data.suppliers.available ? (
                                <GridTable
                                    headers={['Provider', 'Last known status']}
                                    rows={(data.suppliers.data ?? []).map((p) => [p.provider, p.state])}
                                    empty={
                                        data.local?.serviceObserved === false
                                            ? 'Outside local coverage for this service.'
                                            : 'No supplier activity observed in this time range.'
                                    }
                                />
                            ) : data.suppliers.reason === 'identity_missing' ? (
                                <p>Provider telemetry is unavailable.</p>
                            ) : (
                                <Problem error={null} />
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
    const [incidentPage, setIncidentPage] = useState(1);
    const opt = useWindow();
    const { brand } = useStaffBrand();
    const instance = useInstanceBrand();
    const showRecords = view === 'incidents' && !(brand === 'All' && instance === 'AirangGo');
    const recorded = useOpenIncidents(showRecords, incidentPage, opt.refresh);
    const q = useMonitor<{
        rows: { name: string; state: string; severity?: string; time?: string }[];
        total?: number;
        partial?: boolean;
    }>(view, {}, opt.refresh);
    return (
        <section className="console-page">
            <h1>{view === 'rules' ? 'Alert rules' : 'Alerts & Incidents'}</h1>
            {showRecords && (
                <section id="open-incidents" className={panel}>
                    <h2 className="mb-3 font-semibold">Open incidents</h2>
                    {recorded.isError ? (
                        <p role="status">Recorded incidents are unavailable.</p>
                    ) : recorded.data ? (
                        <GridTable
                            headers={['Incident', 'Service', 'Severity', 'State', 'Started', 'Action']}
                            rows={(recorded.data.rows ?? [])
                                .filter((r) => r.alertname)
                                .map((r) => [
                                    incidentLabel(r.alertname),
                                    r.service,
                                    r.severity ? (
                                        <span key="severity" className={`log-level ${/crit|error|page|high/i.test(r.severity) ? 'tone-error' : /warn|medium/i.test(r.severity) ? 'tone-warn' : 'tone-info'}`}>
                                            {incidentLabel(r.severity)}
                                        </span>
                                    ) : null,
                                    incidentLabel(r.status),
                                    date(r.first_seen),
                                    <IncidentActions key="act" id={r.id} status={r.status} />,
                                ])}
                            empty="No open incidents on this page."
                        />
                    ) : (
                        <p>Loading incidents…</p>
                    )}
                    {(incidentPage > 1 || recorded.data?.hasMore) && (
                        <nav aria-label="Open incident pages" className="mt-3 flex items-center gap-3 text-sm">
                            <Button
                                variant="outline"
                                disabled={incidentPage === 1}
                                onClick={() => setIncidentPage(incidentPage - 1)}
                            >
                                Previous
                            </Button>
                            Page {incidentPage}
                            {recorded.data && ' · ' + number(recorded.data.total) + ' open incidents'}
                            <Button
                                variant="outline"
                                disabled={!recorded.data?.hasMore}
                                onClick={() => setIncidentPage(incidentPage + 1)}
                            >
                                Next
                            </Button>
                        </nav>
                    )}
                </section>
            )}
            {view === 'incidents' && (
                <h2 id="live-alerts" className="section-title">
                    Live alerts
                </h2>
            )}
            <RefreshControls
                refresh={opt.refresh}
                setRefresh={opt.setRefresh}
                onRefresh={() => {
                    void q.refetch();
                    if (view === 'incidents') void recorded.refetch();
                }}
            />
            {q.isError ? (
                <Problem error={q.error} />
            ) : q.data ? (
                <>
                    {q.data.local && (
                        <>
                            <LocalCoverage source={q.data.local} events={false} />
                            <p>Checks run when this page refreshes. External notifications are off.</p>
                            {q.data.partial && <p>Available history covers less than five minutes.</p>}
                        </>
                    )}
                    <GridTable
                        headers={
                            view === 'rules'
                                ? ['Rule', 'State']
                                : ['Alert', 'State', 'Severity', q.data.local ? 'Last observed' : 'Started']
                        }
                        rows={q.data.rows.map((r) =>
                            view === 'rules' ? [r.name, r.state] : [r.name, r.state, r.severity, date(r.time)],
                        )}
                        empty={
                            view === 'rules'
                                ? 'No alert rules configured.'
                                : q.data.local
                                  ? 'No local checks are currently firing.'
                                  : 'No active incidents.'
                        }
                    />
                    {(q.data.total ?? 0) > 100 && <p>Showing 100 of {q.data.total} alerts.</p>}
                </>
            ) : (
                <p>Loading…</p>
            )}
        </section>
    );
}
