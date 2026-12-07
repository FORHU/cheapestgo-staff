import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { stripeMoney, when } from '@/features/reconciliation/lib/format';
import type { UnrecordedReservation } from '@/features/reconciliation/types';

const COLUMNS = ['Reference', 'Product', 'Customer', 'Charged', 'Paid', 'What we know', ''];

/**
 * Where to look for the products this console cannot repair.
 *
 * Only hotels have a rebuild: a flight is an order at Duffel and golf is a tee time at the
 * course, and writing our row without touching theirs would record a booking that does not
 * exist anywhere a traveller could use it. So these say where the truth lives instead.
 */
function whereToLook(item: UnrecordedReservation): string {
    if (item.product === 'flight') {
        const session = item.lookup.bookingSessionId;
        return `Check the order in Duffel${session ? ` (checkout session ${session})` : ''}, then record it by hand.`;
    }
    if (item.product === 'golf') {
        return `Check golf booking ${item.lookup.golfBookingId ?? '(no id on the charge)'}, then record it by hand.`;
    }
    return '';
}

export function UnrecordedTable({
    rows, selectedId, canRebuild, onRebuild,
}: {
    rows: UnrecordedReservation[];
    selectedId: string | null;
    /** Reading the list and repairing it are different jobs — see the page for who holds which. */
    canRebuild: boolean;
    onRebuild: (paymentIntentId: string) => void;
}) {
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[56rem] text-sm">
                <thead className="border-b bg-muted/40">
                    <tr>
                        {COLUMNS.map((c, i) => (
                            <th
                                key={c || `col-${i}`}
                                scope="col"
                                className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
                            >
                                {c}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {rows.map(u => (
                        <tr
                            key={u.paymentIntentId}
                            aria-selected={u.paymentIntentId === selectedId}
                            className={cn('align-top', u.paymentIntentId === selectedId && 'bg-accent')}
                        >
                            <td className="px-3 py-2">
                                <div className="font-medium">
                                    {u.hasReference
                                        ? u.bookingReference
                                        : <span className="text-muted-foreground">no reference</span>}
                                </div>
                                <div className="font-mono text-xs text-muted-foreground">{u.paymentIntentId}</div>
                            </td>
                            <td className="px-3 py-2">
                                <Badge variant="outline" className="font-normal capitalize">{u.product}</Badge>
                            </td>
                            <td className="max-w-[14rem] px-3 py-2">
                                <div className="truncate" title={u.holderEmail ?? ''}>{u.holderEmail ?? '—'}</div>
                                <div className="text-xs text-muted-foreground">{u.brand ?? 'brand unknown'}</div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                {stripeMoney(u.amount, u.currency)}
                                {u.refunded && (
                                    <div>
                                        <Badge variant="secondary" className="mt-1 font-normal">refunded</Badge>
                                    </div>
                                )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
                                {when(u.created)}
                            </td>
                            <td className="px-3 py-2 text-xs">
                                {u.product === 'hotel'
                                    ? u.attempt
                                        ? (
                                            <>
                                                Attempt <strong className="font-medium">{u.attempt.status}</strong>
                                                {u.attempt.supplierReference && <> · supplier ref {u.attempt.supplierReference}</>}
                                                {u.attempt.checkIn && (
                                                    <div className="text-muted-foreground">
                                                        {u.attempt.propertyName ?? ''} {u.attempt.checkIn} → {u.attempt.checkOut}
                                                    </div>
                                                )}
                                            </>
                                        )
                                        : (
                                            <span className="text-muted-foreground">
                                                {u.description ?? 'No attempt row; only Stripe holds this.'}
                                            </span>
                                        )
                                    : <span className="text-muted-foreground">{whereToLook(u)}</span>}
                            </td>
                            <td className="px-3 py-2 text-right">
                                {/* A rebuild needs the reference to write the booking under, so a
                                    charge that never carried one is repaired by hand. */}
                                {u.product === 'hotel' && u.hasReference && canRebuild && (
                                    <Button size="sm" variant="outline" onClick={() => onRebuild(u.paymentIntentId)}>
                                        Rebuild
                                    </Button>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function UnrecordedTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
    );
}
