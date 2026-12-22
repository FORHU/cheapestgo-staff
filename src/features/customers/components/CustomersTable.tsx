import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import type { Customer } from '@/features/customers/types';

function day(value: string | null) {
    if (!value) return '—';
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const COLUMNS = ['Name', 'Email', 'Status', 'Bookings', 'Last booking', 'Joined'];

export function CustomersTable({ rows, onOpen }: { rows: Customer[]; onOpen?: (id: string) => void }) {
    return (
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
                    {rows.map(c => (
                        <tr key={c.id} className="hover:bg-accent/40">
                            <td className="max-w-[16rem] truncate px-3 py-2">
                                {onOpen
                                    ? <button aria-haspopup="dialog" className="truncate font-semibold text-primary hover:underline" onClick={() => onOpen(c.id)}>{c.name}</button>
                                    : c.name}
                            </td>
                            {/* Selectable rather than a mailto link: the common action here is
                                copying the address to look it up elsewhere, not writing to it. */}
                            <td className="max-w-[20rem] truncate px-3 py-2 text-muted-foreground" title={c.email}>
                                {c.email}
                            </td>
                            <td className="px-3 py-2">
                                <Badge
                                    variant="outline"
                                    className={cn('font-normal capitalize',
                                        c.status === 'banned' && 'text-destructive border-destructive/30')}
                                >
                                    {c.status}
                                </Badge>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                {c.totalBookings.toLocaleString()}
                            </td>
                            {/* Null for somebody who has never booked, which is most of a
                                young list — said as a dash rather than a zero date. */}
                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                {day(c.lastBooking)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{day(c.joined)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function CustomersTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}
