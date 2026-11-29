import { Badge } from '@/shared/components/ui/badge';
import { cn } from '@/shared/lib/utils';

/**
 * A booking's status, as the database spells it.
 *
 * Deliberately not a closed set: `status` is free text from two different tables, and api-v2
 * substitutes `'unknown'` for a null. An unrecognised value is shown as it arrived rather than
 * dropped or mapped to a guess — this column exists to report what the row says.
 *
 * Both `cancelled` and `canceled` appear in api-v2, so both are spelled out here. Only the
 * console's own semantic tokens are used; the palette has no success colour, so a healthy
 * status is simply unaccented rather than invented green.
 */
const TONE: Record<string, string> = {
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
        <Badge variant={pending ? 'secondary' : 'outline'} className={cn('font-normal', TONE[key])}>
            {status}
        </Badge>
    );
}
