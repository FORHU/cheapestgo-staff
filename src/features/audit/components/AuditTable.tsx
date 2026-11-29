import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import type { AuditEntry } from '@/features/audit/types';

/**
 * Date **and** time, to the second.
 *
 * A date alone is no use here: two refunds on the same booking an hour apart is exactly the
 * sequence somebody reads this table to establish.
 */
function when(value: string) {
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleString('en-GB', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
}

/**
 * Actions that moved money or exposed a customer's records, marked.
 *
 * Not a severity scale — a list of the ones worth finding at a glance. Everything else is
 * rendered plainly rather than being ranked by a judgement this console invented.
 */
const NOTABLE = new Set([
    'refund_booking',
    'hotel_cancel_refund_override',
    'payment_evidence_viewed',
    'payment_evidence_exported',
]);

const COLUMNS = ['When', 'Action', 'Administrator', 'Target'];

export function AuditTable({ rows }: { rows: AuditEntry[] }) {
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
                    {rows.map(e => (
                        <tr key={e.id} className="hover:bg-accent/40">
                            <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">
                                {when(e.createdAt)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2">
                                <Badge
                                    variant="outline"
                                    className={cn('font-normal font-mono text-xs',
                                        NOTABLE.has(e.action) && 'text-destructive border-destructive/30')}
                                >
                                    {e.action}
                                </Badge>
                            </td>
                            <td className="max-w-[20rem] px-3 py-2">
                                {/* Either may be null: `logAction` accepts an absent admin, and
                                    rows written before the identity fix recorded neither. Said
                                    as unknown rather than filled in with a guess. */}
                                {e.adminEmail
                                    ? <span className="block truncate" title={e.adminEmail}>{e.adminEmail}</span>
                                    : <span className="text-muted-foreground">not recorded</span>}
                                {e.adminId && (
                                    <span className="block truncate font-mono text-xs text-muted-foreground"
                                          title={e.adminId}>
                                        {e.adminId}
                                    </span>
                                )}
                            </td>
                            <td className="max-w-[16rem] truncate px-3 py-2 font-mono text-xs"
                                title={e.targetId ?? ''}>
                                {e.targetId ?? <span className="font-sans text-muted-foreground">—</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function AuditTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}
