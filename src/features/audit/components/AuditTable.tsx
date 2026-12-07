import { Badge } from '@/shared/components/ui/badge';
import { Fragment, useState } from 'react';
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
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'UTC',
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
    'permission_refused',
    'refund_failed',
    'payment_evidence_viewed',
    'payment_evidence_exported',
]);

const COLUMNS = ['When (UTC)', 'Action', 'Staff', 'Resource'];

function RecordedValue({ label, value }: { label: string; value: unknown }) {
    return (
        <div className="min-w-0">
            <dt className="mb-1 font-medium">{label}</dt>
            <dd>
                {value == null ? (
                    <span className="text-muted-foreground">Not recorded</span>
                ) : (
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-background p-2 text-xs">
                        {JSON.stringify(value, null, 2)}
                    </pre>
                )}
            </dd>
        </div>
    );
}

export function AuditTable({ rows }: { rows: AuditEntry[] }) {
    const [openId, setOpenId] = useState<string | null>(null);
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                    <tr>
                        {COLUMNS.map((c) => (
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
                    {rows.map((e) => (
                        <Fragment key={e.id}>
                            <tr className="hover:bg-accent/40">
                                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">
                                    <time dateTime={e.createdAt}>{when(e.createdAt)}</time>
                                </td>
                                <td className="whitespace-nowrap px-3 py-2">
                                    <button
                                        type="button"
                                        aria-expanded={openId === e.id}
                                        aria-controls={openId === e.id ? `record-${e.id}` : undefined}
                                        className="rounded focus-visible:outline-primary hover:underline"
                                        onClick={() => setOpenId(openId === e.id ? null : e.id)}
                                    >
                                        <Badge
                                            variant="outline"
                                            className={cn(
                                                'font-normal font-mono text-xs',
                                                NOTABLE.has(e.action) && 'text-destructive border-destructive/30',
                                            )}
                                        >
                                            {e.action} <span aria-hidden>{openId === e.id ? '▴' : '▾'}</span>
                                        </Badge>
                                    </button>
                                </td>
                                <td className="max-w-[20rem] px-3 py-2">
                                    {/* Either may be null: `logAction` accepts an absent admin, and
                                    rows written before the identity fix recorded neither. Said
                                    as unknown rather than filled in with a guess. */}
                                    {e.adminEmail ? (
                                        <span className="block truncate" title={e.adminEmail}>
                                            {e.adminEmail}
                                        </span>
                                    ) : (
                                        <span className="text-muted-foreground">{e.actorRole || 'Not recorded'}</span>
                                    )}
                                    {e.adminId && (
                                        <span
                                            className="block truncate font-mono text-xs text-muted-foreground"
                                            title={e.adminId}
                                        >
                                            {e.adminId}
                                        </span>
                                    )}
                                </td>
                                <td
                                    className="max-w-[16rem] truncate px-3 py-2 font-mono text-xs"
                                    title={e.targetId ?? ''}
                                >
                                    {e.targetId ?? <span className="font-sans text-muted-foreground">—</span>}
                                </td>
                            </tr>
                            {openId === e.id && (
                                <tr id={`record-${e.id}`}>
                                    <td colSpan={4} className="bg-muted/30 px-4">
                                        <dl className="grid gap-4 sm:grid-cols-2">
                                            <div>
                                                <dt className="font-medium">Reason</dt>
                                                <dd>{e.reason ?? 'Not recorded'}</dd>
                                            </div>
                                            <div>
                                                <dt className="font-medium">Actor role</dt>
                                                <dd>{e.actorRole ?? 'Not recorded'}</dd>
                                            </div>
                                            <RecordedValue label="Previous value" value={e.previousValue} />
                                            <RecordedValue label="New value" value={e.newValue} />
                                            <RecordedValue label="Event details" value={e.details} />
                                            <div>
                                                <dt className="font-medium">Correlation ID</dt>
                                                <dd className="break-all font-mono text-xs">
                                                    {e.correlationId ?? 'Not recorded'}
                                                </dd>
                                            </div>
                                        </dl>
                                    </td>
                                </tr>
                            )}
                        </Fragment>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function AuditTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
            ))}
        </div>
    );
}
