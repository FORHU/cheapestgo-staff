import { useQuery } from '@tanstack/react-query';
import { http } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import type { AdminBooking } from '../types';
import { RefundRequest } from '@/features/refunds/RefundRequest';

export function BookingHistory({ booking, onClose }: { booking: AdminBooking; onClose: () => void }) {
    const history = useQuery({
        queryKey: ['bookings', 'history', booking.source, booking.id],
        queryFn: () =>
            http.get<{ events: { at: string; label: string; detail: string | null }[] }>(
                `/admin/bookings/${booking.source}/${encodeURIComponent(booking.id)}/history`,
            ),
    });
    return (
        <section className="space-y-3 rounded-lg border p-4" aria-label="Booking history">
            <header className="flex items-center justify-between">
                <h2 className="font-semibold">History for {booking.reference || booking.id}</h2>
                <Button size="sm" variant="ghost" onClick={onClose}>
                    Close
                </Button>
            </header>
            {history.isPending && <p role="status">Loading history…</p>}
            {history.isError && <p role="alert">Booking history could not be read.</p>}
            {history.data &&
                (history.data.events.length ? (
                    <ol className="divide-y">
                        {history.data.events.map((e, i) => (
                            <li className="py-2 text-sm" key={`${e.at}-${i}`}>
                                <time className="text-muted-foreground">{new Date(e.at).toLocaleString()}</time>
                                {' · '}
                                {e.label}
                                {e.detail && <p>{e.detail}</p>}
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p>No booking history recorded.</p>
                ))}
            {booking.source && <RefundRequest booking={booking} />}
        </section>
    );
}
