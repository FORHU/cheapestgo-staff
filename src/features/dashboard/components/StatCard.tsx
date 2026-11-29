import { Skeleton } from '@/shared/components/ui/skeleton';

/**
 * One figure, said plainly.
 *
 * `tabular-nums` so a row of these does not jitter as digits change width, and the figure is
 * the largest thing in the card because it is the only part read at a glance. The label is
 * what the figure actually counts, not what the API's field happens to be called.
 */
export function StatCard({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div className="rounded-lg border p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
            {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
        </div>
    );
}

/** The same shape while the query is in flight — a card has a known shape, so never a spinner. */
export function StatCardSkeleton() {
    return (
        <div className="rounded-lg border p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-20" />
        </div>
    );
}
