'use client';

import { useState } from 'react';
import { number, panel, responseTime } from './Controls';

type Interval = { from: number; to: number; succeeded: number; failed: number; coverage: 'full' | 'partial' | 'none' };
export type Traffic = {
    total: number;
    succeeded: number;
    failed: number;
    errorRate: number | null;
    average: number | null;
    p95: number | null;
    p99: number | null;
    observed: string | null;
    availability: { status: number; observed: string } | null;
    timeline?: Interval[];
};

const clockTime = (value: number) =>
    new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
function TrafficTimeline({ intervals }: { intervals: Interval[] }) {
    const [index, setIndex] = useState(intervals.length - 1);
    const selected = intervals[Math.min(index, intervals.length - 1)];
    const peak = Math.max(...intervals.map((i) => i.succeeded + i.failed));
    const scale = peak || 1;
    return (
        <figure className="mt-5">
            <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                <span className="font-medium">Requests over time</span>
                {peak > 0 && (
                    <span className="text-xs text-muted-foreground">Peak interval · {number(peak)} requests</span>
                )}
            </figcaption>
            <div className="flex h-32 items-stretch gap-1 border-b" role="group" aria-label="Traffic intervals">
                {intervals.map((i, n) => {
                    const missing = i.coverage === 'none';
                    const count = i.succeeded + i.failed;
                    const label =
                        clockTime(i.from) +
                        ' to ' +
                        clockTime(i.to) +
                        ', ' +
                        (missing
                            ? 'no retained history'
                            : i.succeeded +
                              ' successful, ' +
                              i.failed +
                              ' failed' +
                              (i.coverage === 'partial' ? ', partial history' : ''));
                    return (
                        <button
                            key={n}
                            type="button"
                            aria-label={label}
                            title={label}
                            aria-pressed={i === selected}
                            onClick={() => setIndex(n)}
                            onFocus={() => setIndex(n)}
                            className={
                                'relative flex min-w-0 flex-1 flex-col justify-end overflow-hidden rounded-t-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ' +
                                (i === selected
                                    ? 'bg-primary/10 ring-1 ring-inset ring-primary'
                                    : 'bg-muted/50 hover:bg-muted')
                            }
                        >
                            {missing ? (
                                <span
                                    className="absolute inset-0 opacity-25"
                                    aria-hidden="true"
                                    style={{
                                        backgroundImage:
                                            'repeating-linear-gradient(135deg,transparent 0 5px,currentColor 5px 6px)',
                                    }}
                                />
                            ) : (
                                <>
                                    <span
                                        className="w-full bg-destructive"
                                        style={{ height: (100 * i.failed) / scale + '%' }}
                                    />
                                    <span
                                        className="w-full bg-primary"
                                        style={{ height: (100 * i.succeeded) / scale + '%' }}
                                    />
                                    {count === 0 && <span className="w-full border-t border-muted-foreground" />}
                                </>
                            )}
                        </button>
                    );
                })}
            </div>
            <div className="mt-1 flex justify-between text-xs tabular-nums text-muted-foreground">
                <span>{clockTime(intervals[0].from)}</span>
                <span>{clockTime(intervals[intervals.length - 1].to)}</span>
            </div>
            <p className="mt-2 text-sm" aria-live="polite">
                {clockTime(selected.from)}–{clockTime(selected.to)} ·{' '}
                {selected.coverage === 'none' ? (
                    'No retained history'
                ) : (
                    <>
                        {number(selected.succeeded)} successful · {number(selected.failed)} failed
                        {selected.coverage === 'partial' && ' · Partial history'}
                    </>
                )}
            </p>
            {intervals.some((i) => i.coverage === 'none') && (
                <p className="mt-1 text-xs text-muted-foreground">Striped intervals have no retained history.</p>
            )}
        </figure>
    );
}

export function ResponseTimes({ traffic }: { traffic: Traffic }) {
    const durations = [
        { name: 'Average', value: traffic.average },
        { name: '95 in 100 requests finish within', value: traffic.p95 },
        { name: '99 in 100 requests finish within', value: traffic.p99 },
    ];
    const max = Math.max(1, ...durations.map((d) => d.value ?? 0));
    return (
        <dl className="mt-4 space-y-3">
            {durations.map((d) => (
                <div key={d.name}>
                    <div className="flex justify-between gap-2 text-sm">
                        <dt>{d.name}</dt>
                        <dd className="shrink-0 font-medium tabular-nums">{responseTime(d.value)}</dd>
                    </div>
                    <div className="mt-1 h-1.5 rounded-sm bg-muted" aria-hidden="true">
                        <div
                            className="h-full rounded-sm bg-primary"
                            style={{ width: (100 * (d.value ?? 0)) / max + '%' }}
                        />
                    </div>
                </div>
            ))}
        </dl>
    );
}

export function TrafficCharts({ traffic }: { traffic: Traffic }) {
    const { total, succeeded, failed, timeline } = traffic;
    return (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[3fr_2fr]">
            <section className={panel}>
                <h3 className="text-sm font-medium">Requests to this service</h3>
                <p className="mt-1 text-3xl font-semibold tabular-nums">{number(total)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
                    <span>
                        <i aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-primary" />
                        {number(succeeded)} successful
                    </span>
                    <span>
                        <i aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-destructive" />
                        {number(failed)} failed
                    </span>
                    {traffic.errorRate != null && (
                        <span className="text-muted-foreground">{number(traffic.errorRate, '%')} error rate</span>
                    )}
                </div>
                {timeline?.length ? (
                    <TrafficTimeline intervals={timeline} />
                ) : (
                    total > 0 && (
                        <div aria-hidden="true" className="mt-4 flex h-3 overflow-hidden rounded-sm bg-muted">
                            <div className="bg-primary" style={{ width: (100 * succeeded) / total + '%' }} />
                            <div className="bg-destructive" style={{ width: (100 * failed) / total + '%' }} />
                        </div>
                    )
                )}
            </section>
            <section className={panel}>
                <h3 className="font-semibold">Response time</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                    How long this service took to answer a request in the selected period.
                </p>
                <ResponseTimes traffic={traffic} />
                <details className="mt-4 text-sm">
                    <summary className="text-primary">What do these times mean?</summary>
                    <p className="mt-2 text-muted-foreground">
                        The average includes every measured request. The 95th and 99th percentiles show how long nearly
                        all requests took. The slowest 1% may take longer than both times.
                    </p>
                </details>
            </section>
        </div>
    );
}
