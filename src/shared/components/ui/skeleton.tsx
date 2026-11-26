import { cn } from '@/shared/lib/utils';

/** A shape while a query is in flight. Never a spinner in a list — a list has a known shape. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}

export { Skeleton };
