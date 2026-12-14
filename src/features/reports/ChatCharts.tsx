import { useId, useState } from 'react';
import { RankedBars } from './ReportCharts';
import { periodLabel as period, reportDate as date, type ChatActivity } from './reports';

export const topicLabels: Record<string, string> = {
    confirmation: 'Booking confirmations',
    refunds: 'Refunds',
    changes: 'Booking changes and cancellations',
    priceGap: 'Price differences',
    payment: 'Payment problems',
};

function VolumeChart({ volume, daysPerPoint }: ChatActivity) {
    const [index, setIndex] = useState(volume.length - 1);
    const id = useId();
    if (!volume.length) return <p className="text-sm text-muted-foreground">This date range has not started yet.</p>;
    const selected = Math.max(0, Math.min(index, volume.length - 1));
    const point = volume[selected];
    const peak = Math.max(1, ...volume.map((p) => p.count));
    const top = peak > 1 ? 2 * Math.ceil(peak / 2) : 1;
    const x = (i: number) => (volume.length === 1 ? 50 : (100 * i) / (volume.length - 1));
    const y = (count: number) => 100 - (100 * count) / top;
    const points = volume.map((p, i) => x(i) + ',' + y(p.count)).join(' ');
    return (
        <>
            <p className="mb-5 text-sm text-muted-foreground">
                {daysPerPoint === 1 ? 'New chats per day' : `New chats per ${daysPerPoint}-day period`} · UTC
            </p>
            <div className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-muted-foreground">
                <div className="relative h-36 min-w-4 text-right tabular-nums" aria-hidden="true">
                    <span className="absolute right-0 top-0 -translate-y-1/2">{top}</span>
                    {top > 1 && <span className="absolute right-0 top-1/2 -translate-y-1/2">{top / 2}</span>}
                    <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
                </div>
                <div
                    className="relative h-36 border-y focus-within:outline-2 focus-within:outline-primary"
                    onPointerMove={(event) => {
                        if (event.pointerType !== 'mouse' || event.buttons) return;
                        const box = event.currentTarget.getBoundingClientRect();
                        setIndex(Math.round(((event.clientX - box.left) / box.width) * (volume.length - 1)));
                    }}
                >
                    {top > 1 && (
                        <div aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed" />
                    )}
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="absolute inset-0 size-full overflow-visible"
                    >
                        <polyline
                            points={points}
                            fill="none"
                            stroke="var(--primary)"
                            strokeWidth="2.5"
                            vectorEffect="non-scaling-stroke"
                            strokeLinejoin="round"
                        />
                    </svg>
                    <span
                        aria-hidden="true"
                        className="absolute top-0 h-full border-l border-dashed border-muted-foreground"
                        style={{ left: x(selected) + '%' }}
                    />
                    <span
                        aria-hidden="true"
                        className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary ring-1 ring-primary"
                        style={{ left: x(selected) + '%', top: y(point.count) + '%' }}
                    />
                    {volume.length > 1 && (
                        <input
                            aria-label="Explore chat volume by date"
                            aria-describedby={id}
                            aria-valuetext={period(point) + ', ' + point.count + ' chats'}
                            className="absolute inset-0 m-0 h-full w-full cursor-crosshair opacity-0"
                            type="range"
                            min={0}
                            max={volume.length - 1}
                            value={selected}
                            onChange={(e) => setIndex(Number(e.target.value))}
                        />
                    )}
                </div>
                <div className="col-start-2 mt-2 flex justify-between gap-2">
                    <span>{date(volume[0].from)}</span>
                    {volume[0].from !== volume.at(-1)!.to && <span>{date(volume.at(-1)!.to)}</span>}
                </div>
            </div>
            <p id={id} className="mt-4 text-sm tabular-nums">
                <strong>
                    {point.count} {point.count === 1 ? 'chat' : 'chats'}
                </strong>{' '}
                · {period(point)}
            </p>
            <details className="mt-3 text-sm">
                <summary className="text-primary">View counts by date</summary>
                <div className="mt-2 max-h-60 overflow-auto">
                    <table className="w-full text-left tabular-nums" aria-label="Chat volume by date">
                        <thead>
                            <tr>
                                <th scope="col">Dates (UTC)</th>
                                <th scope="col">New chats</th>
                            </tr>
                        </thead>
                        <tbody>
                            {volume.map((p) => (
                                <tr className="border-t" key={p.from}>
                                    <td>{period(p)}</td>
                                    <td>{p.count}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </>
    );
}

export function ChatCharts({ activity }: { activity?: ChatActivity }) {
    if (!activity)
        return (
            <p role="status" className="text-sm">
                Chat volume and issue data are unavailable for this report.
            </p>
        );
    const total = activity.volume.reduce((sum, p) => sum + p.count, 0);
    const unknown = activity.topics.find((t) => t.key === 'unclassified')?.count ?? 0;
    const issues = activity.topics
        .filter((t) => t.key !== 'unclassified')
        .map((t) => ({ label: topicLabels[t.key] ?? t.key, value: t.count }));
    return (
        <div className="grid items-start gap-4 lg:grid-cols-[1.2fr_1fr]">
            <figure className="surface p-5 sm:p-6">
                <figcaption className="section-title">Customer chat volume</figcaption>
                <p className="mt-2 text-3xl font-semibold tabular-nums">
                    {total.toLocaleString()}{' '}
                    <span className="text-base font-medium">{total === 1 ? 'chat' : 'chats'}</span>
                </p>
                <p className="mb-5 mt-1 text-sm text-muted-foreground">
                    Counted on the day the conversation opened, once a customer sent a message.
                </p>
                <VolumeChart {...activity} />
            </figure>
            <figure className="surface p-5 sm:p-6">
                <figcaption id="common-issues" className="section-title">Common issues</figcaption>
                <p className="mb-5 mt-2 text-sm text-muted-foreground">
                    Number of chats about each issue. A chat can cover more than one issue.
                </p>
                {issues.length ? (
                    <RankedBars rows={issues} />
                ) : (
                    <p className="text-sm">
                        {total ? 'No topics could be identified in these chats.' : 'No customer chats in this period.'}
                    </p>
                )}
                {unknown > 0 && (
                    <p className="mt-4 border-t pt-3 text-sm">
                        Unclassified chats <strong className="ml-2 tabular-nums">{unknown.toLocaleString()}</strong>
                    </p>
                )}
                <details className="mt-4 text-sm">
                    <summary className="text-primary">How issues are identified</summary>
                    <p className="mt-2 text-muted-foreground">
                        We use the help topic a customer chose to send to staff. For other chats, we look for familiar
                        phrases in the first customer message. Chats without a match are unclassified.
                    </p>
                </details>
            </figure>
        </div>
    );
}
