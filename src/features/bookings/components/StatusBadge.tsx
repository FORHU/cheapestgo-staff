import { Badge } from '@/shared/components/ui/badge';
import { cn } from '@/shared/lib/utils';
import { statusLabel } from '../lib/bookingDisplay';

/**
 * A booking's status, as the database spells it.
 *
 * Deliberately not a closed set: `status` is free text from two different tables, and api-v2
 * substitutes `'unknown'` for a null. An unrecognised value is shown as it arrived rather than
 * dropped or mapped to a guess — this column exists to report what the row says.
 *
 * Both `cancelled` and `canceled` appear in api-v2, so both are spelled out here. Only the
 * console's semantic tokens are used, so the label stays legible in either theme.
 */
const TONE: Record<string, string> = {
    ticketed: 'text-positive border-positive/25 bg-positive/10',
    booked: 'text-positive border-positive/25 bg-positive/10',
    cancel_failed: 'text-destructive border-destructive/25 bg-destructive/10',
    awaiting_ticket: 'text-urgency-soon border-urgency-soon/25 bg-urgency-soon/10',
    needs_review: 'text-urgency-soon border-urgency-soon/25 bg-urgency-soon/10',
    confirmed: 'text-positive border-positive/20 bg-positive/8',
    pending:   'text-urgency-soon border-urgency-soon/20 bg-urgency-soon/8',
    processing: 'text-urgency-soon border-urgency-soon/20 bg-urgency-soon/8',
    failed:    'text-destructive border-destructive/30',
    expired:   'text-destructive border-destructive/30',
    cancelled: 'text-muted-foreground',
    canceled:  'text-muted-foreground',
    refunded:  'text-muted-foreground',
    unknown:   'text-muted-foreground',
};

export function StatusBadge({ status }: { status: string }) {
    const key = status.toLowerCase();
    const pending = key === 'pending' || key === 'processing';

    return (
        <Badge variant={pending ? 'secondary' : 'outline'} className={cn('gap-1.5 rounded-full px-2.5 py-1 font-medium', TONE[key])}>
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />{statusLabel(status)}
        </Badge>
    );
}
