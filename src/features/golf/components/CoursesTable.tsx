import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { money } from '@/features/golf/lib/format';
import type { GolfCourse } from '@/features/golf/types';

const COLUMNS = ['Course', 'Location', 'Holes', 'Green fee from', 'Status', 'Schedules', 'Bookable'];

export function CoursesTable({
    rows, selectedId, onSelect,
}: {
    rows: GolfCourse[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}) {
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
                    {rows.map(c => {
                        const selected = c.id === selectedId;
                        return (
                            <tr
                                key={c.id}
                                onClick={() => onSelect(c.id)}
                                aria-selected={selected}
                                className={cn('cursor-pointer hover:bg-accent/40', selected && 'bg-accent')}
                            >
                                <td className="max-w-[18rem] px-3 py-2">
                                    <span className="block truncate" title={c.name}>{c.name}</span>
                                    {/* The slug is the storefront's URL for this course. */}
                                    <span className="block truncate font-mono text-xs text-muted-foreground">
                                        {c.slug}
                                    </span>
                                </td>
                                <td className="max-w-[14rem] truncate px-3 py-2 text-muted-foreground">
                                    {[c.city, c.country].filter(Boolean).join(', ') || '—'}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                                    {c.holes}
                                    {c.par !== null && (
                                        <span className="ml-1 text-xs text-muted-foreground">par {c.par}</span>
                                    )}
                                </td>
                                {/* A guide price, never a quote — api-v2 says so on the field. */}
                                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                    {money(c.greenFeeFrom, c.currency)}
                                </td>
                                <td className="px-3 py-2">
                                    <Badge
                                        variant="outline"
                                        className={cn('font-normal', c.status === 'draft' && 'text-muted-foreground')}
                                    >
                                        {c.status}
                                    </Badge>
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                    {c.scheduleCount.toLocaleString()}
                                </td>
                                {/* Derived by api-v2: a time zone *and* at least one schedule. A
                                    published course that is not bookable has no tee times to sell,
                                    which is the one thing this column is here to surface. */}
                                <td className="whitespace-nowrap px-3 py-2">
                                    {c.bookable
                                        ? <span title="Has a time zone and at least one schedule">yes</span>
                                        : <span className="text-destructive"
                                                title="No time zone, or no schedule — no tee times can be made">
                                              no
                                          </span>}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

export function CoursesTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
    );
}
