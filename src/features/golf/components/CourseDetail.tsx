'use client';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { ApiError } from '@/shared/lib/http';
import { useCourseExtras, useCourseSchedules } from '@/features/golf/hooks/queries';
import { day, days, humanise, money } from '@/features/golf/lib/format';
import { EXTRA_LABELS, type GolfCourse } from '@/features/golf/types';

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="space-y-0.5">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
            <dd className="text-sm">{children}</dd>
        </div>
    );
}

/** 401 and 403 are reported apart from an outage; a 404 is an answer about this course. */
function readError(error: unknown, subject: string) {
    if (error instanceof ApiError) {
        if (error.status === 401) return 'Your session is not recognised — sign in again.';
        if (error.status === 403) return `This account may not read ${subject} — the API refused the request.`;
        if (error.status === 404) return 'This course is no longer there.';
    }
    return `The ${subject} could not be read.`;
}

export function CourseDetail({ course, onClose }: { course: GolfCourse; onClose: () => void }) {
    const schedules = useCourseSchedules(course.id);
    const extras = useCourseExtras(course.id);

    return (
        <section className="space-y-6 rounded-lg border p-6">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                    <h2 className="text-sm font-semibold">{course.name}</h2>
                    <p className="font-mono text-xs text-muted-foreground">{course.slug}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
            </header>

            {/* ── The course itself, from the list response — no second request needed ── */}
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Fact label="Location">
                    {[course.city, course.country].filter(Boolean).join(', ') || '—'}
                    {course.address && (
                        <span className="block text-xs text-muted-foreground">{course.address}</span>
                    )}
                </Fact>
                <Fact label="Holes">
                    {course.holes}{course.par !== null ? ` · par ${course.par}` : ''}
                </Fact>
                <Fact label="Green fee from">{money(course.greenFeeFrom, course.currency)}</Fact>
                <Fact label="Status">
                    <Badge variant="outline" className="font-normal">{course.status}</Badge>
                </Fact>
                {/* Null blocks schedule creation server-side: tee times are made on this clock. */}
                <Fact label="Time zone">
                    {course.timezone ?? <span className="text-destructive">not set</span>}
                </Fact>
                <Fact label="Booking window">{course.bookingWindowDays} days</Fact>
                <Fact label="Free cancellation">{course.freeCancelHours} hours before</Fact>
                <Fact label="Updated">{day(course.updatedAt)}</Fact>
            </dl>

            {course.amenities.length > 0 && (
                <div className="space-y-1">
                    <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Amenities</h3>
                    <div className="flex flex-wrap gap-1">
                        {course.amenities.map(a => (
                            <Badge key={a} variant="outline" className="font-normal">{humanise(a)}</Badge>
                        ))}
                    </div>
                </div>
            )}

            {course.description && (
                <div className="space-y-1">
                    <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Description</h3>
                    <p className="max-w-3xl text-sm">{course.description}</p>
                </div>
            )}

            {/* ── Schedules ────────────────────────────────────────────────── */}
            <div className="space-y-2 border-t pt-4">
                <h3 className="text-sm font-semibold">Tee-time schedules</h3>
                <p className="text-xs text-muted-foreground">
                    Days and times are on the course&rsquo;s own clock, not yours.
                </p>

                {schedules.isPending && <Skeleton className="h-16 w-full" />}
                {schedules.isError && (
                    <p className="text-sm text-destructive">{readError(schedules.error, 'schedules')}</p>
                )}
                {schedules.data && (
                    schedules.data.data.length === 0 ? (
                        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                            No schedules — this course can offer no tee times.
                        </p>
                    ) : (
                        <div className="overflow-x-auto rounded-md border">
                            <table className="w-full text-sm">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        {['Name', 'Days', 'First tee', 'Last tee', 'Interval', 'Spots', 'Per player'].map(h => (
                                            <th key={h} scope="col"
                                                className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {schedules.data.data.map(s => (
                                        <tr key={s.id}>
                                            <td className="px-3 py-2">{s.name}</td>
                                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                                {days(s.daysOfWeek)}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 tabular-nums">{s.firstTee}</td>
                                            <td className="whitespace-nowrap px-3 py-2 tabular-nums">{s.lastTee}</td>
                                            <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                                                {s.intervalMinutes} min
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                                {s.spots}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                                {money(s.pricePerPlayer, course.currency)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )
                )}
            </div>

            {/* ── Extras ──────────────────────────────────────────────────── */}
            <div className="space-y-2 border-t pt-4">
                <h3 className="text-sm font-semibold">Extras</h3>

                {extras.isPending && <Skeleton className="h-10 w-full" />}
                {extras.isError && (
                    <p className="text-sm text-destructive">{readError(extras.error, 'extras')}</p>
                )}
                {extras.data && (
                    extras.data.data.length === 0 ? (
                        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                            No extras offered.
                        </p>
                    ) : (
                        <ul className="divide-y rounded-md border">
                            {extras.data.data.map(e => (
                                <li key={e.code} className="flex items-baseline justify-between px-3 py-2 text-sm">
                                    {/* A known five-code set; an unrecognised code shows as itself. */}
                                    <span>{EXTRA_LABELS[e.code] ?? humanise(e.code)}</span>
                                    <span className="tabular-nums">{money(e.price, course.currency)}</span>
                                </li>
                            ))}
                        </ul>
                    )
                )}
            </div>
        </section>
    );
}
