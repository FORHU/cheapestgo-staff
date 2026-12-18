'use client';

import { useState } from 'react';

import { useStaffBrand } from '@/shared/nav/BrandScope';
import { useSession } from '@/shared/auth/useSession';
import { ApiError } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { useReconciliationReport } from '@/features/reconciliation/hooks/queries';
import { UnrecordedTable, UnrecordedTableSkeleton } from '@/features/reconciliation/components/UnrecordedTable';
import { RebuildPanel } from '@/features/reconciliation/components/RebuildPanel';
import { when } from '@/features/reconciliation/lib/format';

/**
 * Charges that succeeded with no booking behind them — ADR-0026's Unrecorded Reservations (#120).
 *
 * Two rules carried straight from the ADR. There is no dismiss button: an item leaves only when
 * its booking exists, because a "resolved" flag would be a third record free to disagree with
 * the two it summarises. And nothing is repaired automatically — a hotel charge gets a
 * pre-filled form that a person checks against the supplier before submitting.
 *
 * Reading the list and repairing it are separate permissions on purpose. A Finance Manager
 * holds `payments.view` and sees every gap; an Operations Manager holds `bookings.modify` and
 * can close one. Finance finding the money and Operations writing the stay is how this work
 * actually divides, and the API enforces it either way — this only decides what is drawn.
 */
const WINDOWS = [7, 30, 90] as const;

export default function ReconciliationPage() {
    const { brand } = useStaffBrand();
    const { can, loading: sessionLoading } = useSession();

    const [windowDays, setWindowDays] = useState<number>(30);
    const [rebuilding, setRebuilding] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const { data, isPending, isFetching, isError, error } =
        useReconciliationReport(windowDays, can('payments.view'));

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('payments.view')) {
        return (
            <div className="console-page">
                <h1 className="page-title">Reconciliation</h1>
                <p className="text-sm text-muted-foreground">This account may not read payments.</p>
            </div>
        );
    }

    const refused = isError && error instanceof ApiError && (error.status === 401 || error.status === 403);

    return (
        <div className="console-page">
            <header className="space-y-1">
                <h1 className="page-title">Reconciliation</h1>
                <p className="text-sm text-muted-foreground">
                    Payments Stripe captured with no booking behind them. Worked out fresh on every visit:
                    an item disappears once its booking exists, and there is nothing to dismiss.
                </p>
            </header>

            <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-muted-foreground">Look back</span>
                <div className="segmented">
                {WINDOWS.map(d => (
                    <Button
                        key={d}
                        size="sm"
                        variant="ghost"
                        aria-pressed={d === windowDays}
                        onClick={() => { setWindowDays(d); setRebuilding(null); }}
                    >
                        {d} days
                    </Button>
                ))}
                </div>
                {isFetching && <span className="text-xs text-muted-foreground">updating…</span>}
            </div>

            {notice && (
                <p role="status" className="rounded-md border border-dashed p-4 text-sm">{notice}</p>
            )}

            {isPending && <UnrecordedTableSkeleton />}

            {isError && (
                <p className="callout callout-error text-destructive">
                    {refused
                        ? 'This account may not run the reconciliation — the API refused the request.'
                        : 'The reconciliation could not be run.'}
                </p>
            )}

            {/* "Cannot tell" is not "nothing wrong", so a refusal is never drawn as an empty list. */}
            {data && !data.ok && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">
                    <span className="font-medium text-destructive">Not checked.</span>{' '}
                    <span className="text-muted-foreground">{data.refusedReason}</span>
                </p>
            )}

            {data && data.ok && (
                <div className="space-y-8" aria-busy={isFetching}>
                    {/* A partial scan is announced for the same reason: the list below it is
                        incomplete, and silence would read as clean. */}
                    {data.warnings.map(w => (
                        <p key={w} role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">
                            <span className="font-medium text-destructive">Not checked:</span>{' '}
                            <span className="text-muted-foreground">{w}</span>
                        </p>
                    ))}

                    <section className="space-y-3">
                        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Paid, no booking — {data.unrecorded.length} of {data.scanned.toLocaleString()} payments
                            in {data.windowDays} days
                        </h2>

                        {data.unrecorded.length === 0 ? (
                            <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                                Every captured payment in this window has its booking.
                            </p>
                        ) : (
                            <UnrecordedTable
                                rows={data.unrecorded}
                                selectedId={rebuilding}
                                canRebuild={can('bookings.modify')}
                                onRebuild={id => { setNotice(null); setRebuilding(id); }}
                            />
                        )}
                    </section>

                    {rebuilding && can('bookings.modify') && (
                        <RebuildPanel
                            key={rebuilding}
                            paymentIntentId={rebuilding}
                            onClose={() => setRebuilding(null)}
                            onDone={reference => {
                                setRebuilding(null);
                                setNotice(`Booking ${reference} recorded.`);
                            }}
                        />
                    )}

                    {brand === 'All' && <section className="space-y-3">
                        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Hotel bookings with no brand — {data.missingBrand.total.toLocaleString()}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            The brand write after a booking is allowed to fail so the stay is never lost; these are
                            the bookings where it did. The authority is the charge&apos;s own brand, so nothing here
                            is filled in by guess.
                        </p>

                        {data.missingBrand.items.length === 0 ? (
                            <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                                Every hotel booking records the brand it was sold under.
                            </p>
                        ) : (
                            <ul className="divide-y rounded-lg border text-sm">
                                {data.missingBrand.items.map(b => (
                                    <li key={b.bookingReference} className="flex flex-wrap items-baseline justify-between gap-3 px-3 py-2">
                                        <span className="font-medium">{b.bookingReference}</span>
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {b.paymentIntentId ?? 'no payment'}
                                        </span>
                                        <span className="text-muted-foreground">{b.status ?? '—'}</span>
                                        <span className="text-xs text-muted-foreground">{when(b.createdAt)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>}
                </div>
            )}
        </div>
    );
}
