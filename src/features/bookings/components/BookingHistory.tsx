import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock3, History, TicketCheck, X } from 'lucide-react';

import { useSession } from '@/shared/auth/useSession';
import { http } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { RefundRequest } from '@/features/refunds/RefundRequest';
import { booked, money, products, statusLabel } from '../lib/bookingDisplay';
import { customerDisplay } from '../lib/customerDisplay';
import { StatusBadge } from './StatusBadge';
import { HotelBookingEarnings } from './HotelBookingEarnings';
import { DuffelOrderPanel } from './DuffelOrderPanel';
import { BookingActions } from './BookingActions';
import type { AdminBooking } from '../types';

type Fact = { label: string; detail: string | null };
type HistoryData = { events: (Fact & { at: string })[]; undated?: Fact[] };

function eventTitle(label: string) {
    // Lifecycle transitions and older staff actions can arrive as database status keys.
    return label.split(' → ').map(part => /^[a-z\d_]+$/i.test(part) ? statusLabel(part) : part).join(' → ');
}

export function BookingHistory({ booking, onClose }: { booking: AdminBooking; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const { user, can } = useSession();
    const { Icon, label } = products[booking.type];
    const history = useQuery({
        queryKey: ['bookings', 'history', user?.id, booking.source, booking.id],
        retry: false,
        queryFn: ({ signal }) => http.get<HistoryData>(
            `/admin/bookings/${booking.source}/${encodeURIComponent(booking.id)}/history`, signal, 'no-store'),
    });
    useEffect(() => { dialog.current?.showModal(); }, []);
    return (
        <dialog ref={dialog} aria-labelledby="booking-detail-title" onClose={onClose}
            onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}
            className="booking-drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-[38rem] overflow-y-auto bg-card text-foreground shadow-2xl backdrop:bg-slate-950/45">
            <div className="min-h-full">
                <header className="flex items-start justify-between gap-4 border-b bg-secondary/60 px-5 py-5 sm:px-8 sm:py-6">
                    <div className="min-w-0 space-y-2">
                        <p className="flex items-center gap-2 text-sm font-medium text-secondary-foreground"><Icon size={17} aria-hidden />{label} booking</p>
                        <h2 id="booking-detail-title" className="break-all text-2xl font-semibold tracking-tight">{booking.reference || booking.id}</h2>
                        {booking.summary && <p className="text-sm">{booking.summary}</p>}
                    </div>
                    <Button variant="outline" size="icon" aria-label="Close booking details" onClick={() => dialog.current?.close()}><X /></Button>
                </header>
                <div className="space-y-7 px-5 py-6 sm:px-8">
                    <dl className="grid grid-cols-2 gap-x-5 gap-y-4 text-sm">
                        <div><dt>Booking status</dt><dd><StatusBadge status={booking.status} /></dd></div>
                        <div><dt>Booking amount</dt><dd className="text-lg font-semibold tabular-nums">{money(booking)}</dd></div>
                        <div><dt>Customer</dt><dd>{customerDisplay(booking)}</dd></div>
                        <div><dt>Booked on</dt><dd>{booked(booking.createdAt)}</dd></div>
                        {booking.attention && <div className="col-span-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3">
                            <dt className="font-semibold text-destructive">Needs attention</dt><dd>{booking.attention}</dd></div>}
                        {booking.type === 'hotel' && booking.source === 'bookings' && !can('reports.view') && (
                            <div><dt>Recorded markup before fees</dt>
                                <dd>{booking.markupAmount == null ? 'Unavailable for this booking' :
                                    money({ ...booking, totalAmount: booking.markupAmount, amountKnown: true })}</dd>
                            </div>
                        )}
                        {booking.type === 'hotel' && (
                            <div><dt>Estimated margin after payment and exchange fees</dt>
                                <dd>{booking.estimatedMarginPhp == null ? 'Unavailable for this booking' :
                                    new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(booking.estimatedMarginPhp)}</dd>
                            </div>
                        )}
                        {booking.supplierReference && <div className="col-span-2"><dt>Supplier reference</dt><dd className="break-all font-mono text-xs">{booking.supplierReference}</dd></div>}
                    </dl>
                    {booking.source === 'bookings' && can('reports.view') && user &&
                        <HotelBookingEarnings id={booking.id} brand={booking.brand} userId={user.id} />}
                    {booking.source === 'flight_bookings' && booking.canCheckDuffelOrder &&
                        <DuffelOrderPanel bookingId={booking.id} brand={booking.brand} userId={user?.id} />}
                    <section aria-label="Booking history" className="space-y-4 border-t pt-5">
                        <h3 className="section-title flex items-center gap-2"><History size={19} aria-hidden />Booking history</h3>
                        {history.isPending && <p role="status" className="text-sm text-muted-foreground">Loading booking activity…</p>}
                        {history.isError && <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                            Couldn’t load booking history.<Button size="sm" variant="outline" onClick={() => history.refetch()}>Try again</Button>
                        </div>}
                        {history.data && <>
                            {!!history.data.undated?.length && <div className="space-y-2 rounded-lg border border-primary/20 bg-secondary/55 p-3 text-sm">
                                {history.data.undated.map(f => <div key={f.label}>
                                    <p className="flex items-center gap-2 font-semibold"><TicketCheck size={16} aria-hidden />{f.label}</p>
                                    <p className="mt-1 text-muted-foreground">{f.detail}</p>
                                </div>)}
                            </div>}
                            {history.data.events.length ? <ol aria-label="Recorded events" className="ml-1 space-y-0">
                                {history.data.events.map((e, i) => <li key={e.at + '-' + i} className="relative border-l pl-5 pb-5 last:border-transparent last:pb-0">
                                    <span aria-hidden className="absolute top-1.5 -left-[5px] size-[9px] rounded-full border-2 border-primary bg-card" />
                                    <p className="text-sm font-semibold">{eventTitle(e.label)}</p>
                                    <time dateTime={e.at} className="text-xs text-muted-foreground">{new Date(e.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                                    {e.detail && <p className="mt-1 break-words text-sm text-muted-foreground">{e.detail}</p>}
                                </li>)}
                            </ol> : <div className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm"><Clock3 size={17} className="mt-0.5 shrink-0" aria-hidden />
                                <p>{booking.ticketingStatus === 'Ticket issued' ? 'The booking shows a ticket was issued. No dated activity is available.' : 'No dated activity is available for this booking.'}</p>
                            </div>}
                        </>}
                    </section>
                    <BookingActions booking={booking} />
                    {booking.source && <RefundRequest booking={booking} />}
                </div>
            </div>
        </dialog>
    );
}
