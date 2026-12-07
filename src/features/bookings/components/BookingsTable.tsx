import { useState } from 'react';
import { BookingHistory } from './BookingHistory';
import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { StatusBadge } from '@/features/bookings/components/StatusBadge';
import { customerDisplay } from '@/features/bookings/lib/customerDisplay';
import type { AdminBooking } from '@/features/bookings/types';

/** Each row carries its own currency: a hotel in PHP and a flight in USD sit in the same list. */
function money(amount: number, currency: string) {
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
    } catch {
        return `${amount.toLocaleString()} ${currency}`;
    }
}

function booked(value: string) {
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const COLUMNS = ['Reference', 'Supplier reference', 'Trip', 'Type', 'Status', 'Ticketing', 'Amount', 'Customer', 'Booked'];

export function BookingsTable({ rows }: { rows: AdminBooking[] }) {
    const [selected, setSelected] = useState<AdminBooking | null>(null);
    return (<>
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                    <tr>
                        {COLUMNS.map(c => (
                            <th
                                key={c}
                                scope="col"
                                className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
                            >
                                {c}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {rows.map(b => (
                        <tr key={`${b.type}-${b.id}`} className="hover:bg-accent/40">
                            {/* The reference is what a caller reads out. Falls back to the row id
                                so the cell is never blank — a blank reads as a loading fault. */}
                            <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                                {b.source ? <button className="underline" onClick={() => setSelected(b)}>{b.reference || b.id}</button> : b.reference || b.id}
                            </td>
                            <td className="px-3 py-2 font-mono text-xs">{b.supplierReference || '—'}</td>
                            <td className="max-w-[22rem] truncate px-3 py-2" title={b.summary ?? ''}>
                                {b.summary ?? '—'}
                            </td>
                            <td className="px-3 py-2">
                                <Badge variant="outline" className="font-normal capitalize">{b.type}</Badge>
                            </td>
                            <td className="px-3 py-2"><StatusBadge status={b.status} /></td>
                            <td className="px-3 py-2">{b.ticketingStatus ?? '—'}</td>
                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                {b.amountKnown === false ? 'Not recorded' : money(b.totalAmount, b.currency)}
                            </td>
                            {/* A name reads better than an id for matching a caller; falls back to
                                the id's first 8 characters, then to an em dash, when the row has
                                none to give. */}
                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                {customerDisplay(b)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                {booked(b.createdAt)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
        {selected && <BookingHistory booking={selected} onClose={() => setSelected(null)} />}
        </>
    );
}

/** The table's own shape while the first page is in flight. */
export function BookingsTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}
