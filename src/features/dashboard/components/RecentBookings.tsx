import { BedDouble, CalendarDays, Plane } from 'lucide-react';
import { useBookings } from '@/features/bookings/hooks/queries';
import { StatusBadge } from '@/features/bookings/components/StatusBadge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { Button } from '@/shared/components/ui/button';

export function RecentBookings() {
    const { data, isPending, isError, isFetching, refetch } = useBookings(1, '', 'all', true);
    if (isPending) return <div role="status" aria-label="Loading bookings" className="space-y-3 p-4">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12" />)}
    </div>;
    if (isError) return <div className="space-y-3 p-5 text-sm" role="alert">
        <p>Recent bookings could not be read.</p>
        <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>Retry bookings</Button>
    </div>;
    if (data.bookings.length === 0) return <div className="grid justify-items-center gap-3 px-4 py-10 text-sm text-muted-foreground">
        <CalendarDays size={25} strokeWidth={1.5} aria-hidden /><p>No bookings recorded yet</p>
    </div>;

    return <ul className="divide-y">
        {data.bookings.slice(0, 5).map(booking => {
            const Icon = booking.type === 'flight' ? Plane : BedDouble;
            return (
                <li key={`${booking.type}-${booking.id}`} className="flex items-center gap-3 px-4 py-4 sm:px-5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Icon size={17} aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold" title={booking.summary}>{booking.summary || booking.reference || booking.id}</p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                            <span className="capitalize">{booking.type}</span> · <span className="font-mono">{booking.reference || booking.id.slice(0, 8)}</span>
                        </p>
                    </div>
                    <StatusBadge status={booking.status} />
                </li>
            );
        })}
    </ul>;
}
