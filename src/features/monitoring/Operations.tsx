'use client';

import { useInstanceBrand } from '@/shared/nav/BrandScope';
import { useState } from 'react';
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
    useMonitor,
    useWindow,
} from './Controls';

type Series = { name: string; target: string; points: [number, number][] };
function Trend({ series, step }: { series: Series; step: number }) {
    const { name, target, points } = series;
    const last = points[points.length - 1],
        min = Math.min(0, ...points.map((p) => p[1])),
        max = Math.max(min + 1, ...points.map((p) => p[1]));
    const x = (t: number) => 4 + (292 * (t - points[0][0])) / Math.max(1, last[0] - points[0][0]);
    const y = (v: number) => 58 - ((v - min) * 54) / (max - min);
    const path = points
        .map(([t, v], i) => `${!i || t - points[i - 1][0] > step * 1.6 ? 'M' : 'L'} ${x(t)} ${y(v)}`)
        .join(' ');
    const isState = name === 'Database availability' || name === 'Container running';
    return (
        <figure className={panel}>
            <figcaption>
                <h2 className="font-semibold">{name}</h2>
                <p className="break-all text-xs text-muted-foreground">{target}</p>
            </figcaption>
            <p className="my-2 text-xl tabular-nums">{isState ? (last[1] === 1 ? 'Up' : 'Down') : number(last[1])}</p>
            <svg
                role="img"
                aria-label={`${name} history, ${points.length} samples, minimum ${number(Math.min(...points.map((p) => p[1])))}, maximum ${number(Math.max(...points.map((p) => p[1])))}`}
                viewBox="0 0 300 62"
                className="h-16 w-full text-primary"
                preserveAspectRatio="none"
            >
                <path d={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                <circle cx={x(last[0])} cy={y(last[1])} r="2.5" fill="currentColor" />
            </svg>
            <p className="text-xs text-muted-foreground">
                {date(new Date(points[0][0] * 1000).toISOString())} – {date(new Date(last[0] * 1000).toISOString())}
            </p>
            <details className="mt-2 text-sm">
                <summary className="cursor-pointer">Sample values</summary>
                <ol className="mt-2 max-h-48 overflow-auto">
                    {points.map(([t, v]) => (
                        <li key={t}>
                            {date(new Date(t * 1000).toISOString())} · {number(v)}
                        </li>
                    ))}
                </ol>
            </details>
        </figure>
    );
}
export function Infrastructure() {
    return (
        <Gate needs="monitoring.diagnostics.view">
            <InfraContent />
        </Gate>
    );
}
function InfraContent() {
    const opt = useWindow(),
        q = useMonitor<{ series: Series[]; end: number; step?: number }>(
            'infrastructure',
            { range: opt.range },
            opt.refresh,
        );
    const seconds: Record<string, number> = { '15m': 900, '1h': 3600, '6h': 21600, '24h': 86400 };
    return (
        <section className="console-page">
            <h1>Infrastructure</h1>
            <LocalCoverage source={q.data?.local} events={false} />
            <Controls service={false} options={opt} onRefresh={() => void q.refetch()} />
            {q.isError ? (
                <Problem error={q.error} />
            ) : !q.data ? (
                <p>Loading infrastructure samples…</p>
            ) : !q.data.series.length ? (
                <p>No infrastructure samples in this time range.</p>
            ) : (
                <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {q.data.series.map((s) => (
                        <Trend
                            key={s.name + s.target}
                            series={s}
                            step={q.data.step ?? Math.ceil(seconds[opt.range] / 90)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}
type Last = { last_run: string; status: number; duration_ms: number; last_success: string | null };
type Attempt = {
    time: string;
    endpoint: string | null;
    event: string;
    delivery: string | null;
    status: number | null;
    duration: number | null;
    outcome: string | null;
    requestId: string | null;
};
type JobsResponse = {
    pageSize?: number;
    attemptsAvailable?: boolean;
    jobs: { schedule: string; endpoint: string; last: Last | null; expected: string | null }[];
    attempts: Attempt[];
    total: number;
    end: number;
    limited: boolean;
};
const outcome = (status: number | null) =>
    status == null ? 'Unknown' : status >= 200 && status < 400 ? 'Succeeded' : 'Failed';
export function Jobs() {
    return (
        <Gate needs="monitoring.diagnostics.view">
            <JobContent />
        </Gate>
    );
}
function JobContent() {
    const source = useInstanceBrand();
    const opt = useWindow(),
        [page, setPage] = useState(1),
        [size, setSize] = useState(25),
        [end, setEnd] = useState(''),
        [delivery, setDelivery] = useState(''),
        [sort, setSort] = useState('newest');
    const q = useMonitor<JobsResponse>(
        'jobs',
        { range: opt.range, page: String(page), pageSize: size === 25 ? '' : String(size), end, delivery, sort },
        end ? 0 : opt.refresh,
    );
    const reset = () => {
        setEnd('');
        setPage(1);
    };
    return (
        <section className="console-page">
            <h1>Jobs &amp; Webhooks</h1>
            <Controls
                options={opt}
                service={false}
                change={reset}
                onRefresh={() => {
                    if (end) reset();
                    else void q.refetch();
                }}
            />
            {q.isError ? (
                <Problem error={q.error} />
            ) : !q.data ? (
                <p>Loading job history…</p>
            ) : (
                <>
                    {source !== 'AirangGo' && <div>
                        <h2 className="mb-2 font-semibold">Supercronic schedule</h2>
                        <GridTable
                            headers={[
                                'Task',
                                'Schedule (UTC)',
                                'Latest execution',
                                'Last result',
                                'Last successful execution',
                                'Duration',
                            ]}
                            rows={q.data.jobs.map((j) => [
                                j.endpoint,
                                j.schedule,
                                j.last ? date(j.last.last_run) : 'Never observed since tracking began',
                                <>
                                    {j.last ? (
                                        <span className={`status-pill ${j.last.status == null ? 'tone-debug' : j.last.status >= 200 && j.last.status < 400 ? 'tone-ok' : 'tone-error'}`}>
                                            {outcome(j.last.status)}
                                        </span>
                                    ) : 'No run recorded'}
                                    {j.expected &&
                                        (!j.last || Date.parse(j.last.last_run) < Date.parse(j.expected)) && (
                                            <p className="mt-1.5 text-xs font-medium text-urgency-soon">Expected run missing · {date(j.expected)}</p>
                                        )}
                                </>,
                                date(j.last?.last_success),
                                number(j.last?.duration_ms, ' ms'),
                            ])}
                        />
                    </div>}
                    <div>
                        <h2 className="mb-2 font-semibold">Recorded attempts</h2>
                        <LocalCoverage source={q.data.local} />
                        <label>
                            Time order{' '}
                            <select
                                className="staff-field"
                                value={sort}
                                onChange={(e) => {
                                    setSort(e.target.value);
                                    reset();
                                }}
                            >
                                <option value="newest">Newest first</option>
                                <option value="oldest">Oldest first</option>
                            </select>
                        </label>
                    </div>
                    {delivery && (
                        <p>
                            History for <code>{delivery}</code>{' '}
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setDelivery('');
                                    reset();
                                }}
                            >
                                Show all attempts
                            </Button>
                        </p>
                    )}
                    {q.data.limited && <p>Showing a window of 1,000 events. Narrow the time range for more detail.</p>}
                    <GridTable
                        empty={
                            q.data.attemptsAvailable === false
                                ? 'Attempt history is unavailable from telemetry.'
                                : 'No recorded attempts in this time range.'
                        }
                        headers={[
                            'Time',
                            'Task or webhook',
                            'Outcome',
                            'HTTP status',
                            'Duration',
                            'Delivery / queue item',
                            'Request ID',
                        ]}
                        rows={q.data.attempts.map((a) => [
                            date(a.time),
                            a.event === 'queue.retry' ? 'Email queue retry' : a.endpoint,
                            a.outcome ?? outcome(a.status),
                            a.status,
                            number(a.duration, ' ms'),
                            a.delivery ? (
                                <button
                                    className="break-all text-left text-primary underline"
                                    onClick={() => {
                                        setDelivery(a.delivery!);
                                        reset();
                                    }}
                                >
                                    {a.delivery}
                                </button>
                            ) : null,
                            a.requestId,
                        ])}
                    />
                    <Pager
                        page={page}
                        total={q.data.total}
                        count={q.data.attempts.length}
                        pageSize={q.data.pageSize}
                        onPage={(p, nextSize) => {
                            setSize(nextSize);
                            opt.setRefresh(0);
                            setPage(p);
                            setEnd(String(q.data.end));
                        }}
                    />
                </>
            )}
        </section>
    );
}
