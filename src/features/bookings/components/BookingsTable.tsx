import { useState } from 'react';
import { AlertTriangle, ChevronRight } from 'lucide-react';

import { Skeleton } from '@/shared/components/ui/skeleton';
import { BookingHistory } from './BookingHistory';
import { StatusBadge } from './StatusBadge';
import { booked, money, products } from '../lib/bookingDisplay';
import { customerDisplay } from '../lib/customerDisplay';
import type { AdminBooking } from '../types';

export function BookingsTable({ rows }: { rows: AdminBooking[] }) {
    const [selected, setSelected] = useState<AdminBooking | null>(null);
    return (
        <>
            <div className="overflow-x-auto">
                <table className="booking-list w-full text-left text-sm">
                    <caption className="sr-only">Reservation list</caption>
                    <thead className="border-y text-xs font-semibold text-muted-foreground"><tr>
                        {['Booking', 'Trip and supplier', 'Status', 'Customer', 'Amount'].map(label =>
                            <th key={label} scope="col" className="px-4 last:text-right lg:px-5">{label}</th>)}
                    </tr></thead>
                    <tbody className="divide-y">
                        {rows.map(b => {
                            const { Icon, label } = products[b.type];
                            const reference = b.reference || b.id;
                            return (
                                <tr key={b.source + '-' + b.id} className="transition-colors hover:bg-accent/40">
                                    <td className="booking-ref px-4 lg:px-5">
                                        <div className="flex items-center gap-3">
                                            <span className="icon-tile"><Icon size={17} aria-hidden /></span>
                                            <div className="min-w-0">
                                                {b.source ? <button aria-haspopup="dialog" onClick={() => setSelected(b)}
                                                    className="flex max-w-full items-center gap-1 rounded text-left font-semibold text-primary hover:underline">
                                                    <span className="break-all">{reference}</span><ChevronRight size={13} aria-hidden />
                                                </button> : <strong className="break-all">{reference}</strong>}
                                                <p className="mt-0.5 text-xs text-muted-foreground">{label} · {booked(b.createdAt)}{b.brand && ' · ' + (b.brand === 'Unattributed' ? 'Brand unknown' : b.brand)}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="booking-trip px-4 lg:px-5">
                                        <div className="max-w-sm text-pretty">{b.summary || label + ' booking'}</div>
                                        {b.supplierReference && <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{b.supplierReference}</p>}
                                    </td>
                                    <td className="booking-state px-4 lg:px-5">
                                        <StatusBadge status={b.status} />
                                        {b.ticketingStatus && <p className="mt-1 text-xs text-muted-foreground">{b.ticketingStatus}</p>}
                                        {b.attention && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-destructive">
                                            <AlertTriangle size={12} aria-hidden />{b.attention}</p>}
                                    </td>
                                    <td className="booking-customer px-4 lg:px-5">{customerDisplay(b)}</td>
                                    <td className="booking-amount whitespace-nowrap px-4 text-right font-semibold tabular-nums lg:px-5">{money(b)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {selected && <BookingHistory booking={selected} onClose={() => setSelected(null)} />}
        </>
    );
}

export function BookingsTableSkeleton() {
    return <div role="status" aria-label="Loading bookings" className="space-y-3 p-4">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
    </div>;
}
