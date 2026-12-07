import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import type { PaymentListItem } from '@/features/payments/types';

const ANOMALY_LABEL: Record<string, string> = {
    multiple_references: 'Two booking references on one payment',
    repeated_source: 'Two records from the same table',
};

function created(value: string) {
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const COLUMNS = ['Payment', 'Product', 'Booking', 'Customer', 'Amount', 'Provider', 'Created'];

export function PaymentsTable({
    rows, selectedId, onSelect,
}: {
    rows: PaymentListItem[];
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
                    {rows.map(p => {
                        const selected = p.paymentIntentId === selectedId;
                        return (
                            <tr
                                key={p.paymentIntentId}
                                onClick={() => onSelect(p.paymentIntentId)}
                                aria-selected={selected}
                                className={cn('cursor-pointer hover:bg-accent/40', selected && 'bg-accent')}
                            >
                                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                                    {p.paymentIntentId}
                                    {/* Said on the row rather than only in the detail: an
                                        investigation starts by scanning for exactly this. */}
                                    {p.anomaly && (
                                        <span
                                            className="ml-2 text-destructive"
                                            title={ANOMALY_LABEL[p.anomaly] ?? p.anomaly}
                                        >
                                            ⚠
                                        </span>
                                    )}
                                </td>
                                <td className="px-3 py-2">
                                    <Badge variant="outline" className="font-normal capitalize">{p.product}</Badge>
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                                    {p.bookingReference ?? '—'}
                                    {p.records.length > 1 && (
                                        <span className="ml-1 text-muted-foreground">
                                            ({p.records.length} records)
                                        </span>
                                    )}
                                </td>
                                <td className="max-w-[16rem] truncate px-3 py-2" title={p.customerEmail ?? ''}>
                                    {p.customerName ?? p.customerEmail ?? '—'}
                                </td>
                                {/* Printed as the string the API sent. `amount` is a decimal
                                    string on purpose, so that no total is ever a float; parsing
                                    it here to format it would undo precisely that. */}
                                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                    {p.amount ? `${p.amount} ${p.currency ?? ''}`.trim() : '—'}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                    {p.provider ?? '—'}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                    {created(p.createdAt)}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

export function PaymentsTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}
