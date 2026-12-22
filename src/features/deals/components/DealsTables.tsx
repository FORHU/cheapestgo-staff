import { VoucherActions } from './VoucherControls';
import { Badge } from '@/shared/components/ui/badge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { amount, day, dayRange, isPast, money, toNumber, wasPrice } from '@/features/deals/lib/format';
import type { FlightDeal, HotelDeal, Voucher } from '@/features/deals/types';

/**
 * The three tab tables, together.
 *
 * One module rather than three files: they are one screen's worth of markup, share a header and
 * a skeleton, and differ only in their columns. Splitting them would spread the shared shell
 * across four files to save nothing.
 */
function Head({ columns }: { columns: string[] }) {
    return (
        <thead className="border-b bg-muted/40">
            <tr>
                {columns.map(c => (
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
    );
}

function Shell({ columns, children }: { columns: string[]; children: React.ReactNode }) {
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
                <Head columns={columns} />
                <tbody className="divide-y">{children}</tbody>
            </table>
        </div>
    );
}

export function DealsTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}

/* ── Vouchers ─────────────────────────────────────────────────────────────── */

const VOUCHER_COLUMNS = ['Code', 'Description', 'Discount', 'Category', 'Validity', 'Usage', 'Status'];
const MANAGED_VOUCHER_COLUMNS = [...VOUCHER_COLUMNS, 'Manage'];

/** `25%`, or a bare `25` for a fixed amount — the column has no currency field beside it. */
function discount(v: Voucher): string {
    const value = amount(v.discount_value);
    if (value === '—') return '—';
    return v.discount_type === 'percent' ? `${value}%` : value;
}

/**
 * Expiry beats the flag.
 *
 * `active` is a switch somebody set; `valid_until` is a fact about today. A voucher left active
 * but past its date is expired, and showing "active" for it would be the screen disagreeing
 * with what the checkout will do.
 */
function voucherStatus(v: Voucher): { label: string; tone?: string } {
    if (isPast(v.valid_until)) return { label: 'expired', tone: 'text-destructive border-destructive/30' };
    if (v.active === false) return { label: 'inactive', tone: 'text-muted-foreground' };
    return { label: 'active' };
}

export function VouchersTable({ rows, manage = false }: { rows: Voucher[]; manage?: boolean }) {
    return (
        <Shell columns={manage ? MANAGED_VOUCHER_COLUMNS : VOUCHER_COLUMNS}>
            {rows.map(v => {
                const status = voucherStatus(v);
                const used = v.times_used ?? 0;
                return (
                    <tr key={v.id} className="hover:bg-accent/40">
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{v.code}</td>
                        <td className="max-w-[18rem] truncate px-3 py-2" title={v.description ?? ''}>
                            {v.description || '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">{discount(v)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{v.category || '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                            {dayRange(v.valid_from, v.valid_until)}
                        </td>
                        {/* Null limit is unlimited, not zero. */}
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                            {v.usage_limit === null || v.usage_limit === undefined
                                ? `${used.toLocaleString()} · unlimited`
                                : `${used.toLocaleString()} / ${v.usage_limit.toLocaleString()}`}
                        </td>
                        <td className="px-3 py-2">
                            <Badge variant="outline" className={cn('font-normal', status.tone)}>{status.label}</Badge>
                        </td>
                        {manage && <td className="px-3 py-2"><VoucherActions voucher={v} /></td>}
                    </tr>
                );
            })}
        </Shell>
    );
}

/* ── Flight deals ─────────────────────────────────────────────────────────── */

const FLIGHT_COLUMNS = ['Route', 'Airline', 'Price', 'Was', 'Discount', 'Dates', 'Refreshed'];

export function FlightDealsTable({ rows }: { rows: FlightDeal[] }) {
    return (
        <Shell columns={FLIGHT_COLUMNS}>
            {rows.map(f => (
                <tr key={f.id} className="hover:bg-accent/40">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                        {f.origin}→{f.destination}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                        {f.airline || '—'}
                        {f.cabin_class && (
                            <span className="ml-2 text-xs text-muted-foreground">{f.cabin_class}</span>
                        )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {money(f.price, f.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground line-through">
                        {wasPrice(f.original_price, f.price, f.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                        {f.discount_tag
                            ? <Badge variant="secondary" className="font-normal">{f.discount_tag}</Badge>
                            : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                        {dayRange(f.departure_date, f.return_date)}
                    </td>
                    {/* The freshness signal for rows a sync job maintains. */}
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{day(f.last_refreshed_at)}</td>
                </tr>
            ))}
        </Shell>
    );
}

/* ── Hotel deals ──────────────────────────────────────────────────────────── */

const HOTEL_COLUMNS = ['Hotel', 'Destination', 'Rating', 'Price', 'Was', 'Discount', 'Stay'];

/**
 * Stars and rating are different things and are shown as different things.
 *
 * `stars` is an integer property classification; `rating` is a `Decimal(3,1)` guest score. Both
 * default to 0, which means "unset" rather than "zero stars" or "scored zero" — so a 0 is
 * omitted rather than drawn as an empty row of stars or a score of 0.0.
 */
function Rating({ stars, rating }: { stars: number | null; rating: HotelDeal['rating'] }) {
    const count = stars && stars > 0 ? Math.min(5, Math.round(stars)) : 0;
    const score = toNumber(rating);
    const hasScore = score !== null && score > 0;

    if (count === 0 && !hasScore) return <span className="text-muted-foreground">—</span>;

    return (
        <span className="whitespace-nowrap">
            {count > 0 && (
                <span title={`${count}-star property`} aria-label={`${count} star property`}>
                    {'★'.repeat(count)}
                </span>
            )}
            {count > 0 && hasScore && <span className="mx-1 text-muted-foreground">·</span>}
            {hasScore && (
                <span className="tabular-nums" title="Guest rating">{score.toFixed(1)}</span>
            )}
        </span>
    );
}

export function HotelDealsTable({ rows }: { rows: HotelDeal[] }) {
    return (
        <Shell columns={HOTEL_COLUMNS}>
            {rows.map(h => (
                <tr key={h.id} className="hover:bg-accent/40">
                    <td className="max-w-[18rem] truncate px-3 py-2" title={h.name}>{h.name}</td>
                    <td className="max-w-[14rem] truncate px-3 py-2 text-muted-foreground"
                        title={h.location ?? ''}>
                        {h.destination}
                        {h.location && h.location !== h.destination && (
                            <span className="ml-1 text-xs">({h.location})</span>
                        )}
                    </td>
                    <td className="px-3 py-2"><Rating stars={h.stars} rating={h.rating} /></td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        {money(h.price, h.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground line-through">
                        {wasPrice(h.original_price, h.price, h.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                        {h.discount_tag
                            ? <Badge variant="secondary" className="font-normal">{h.discount_tag}</Badge>
                            : h.discount_pct && h.discount_pct > 0
                                ? <Badge variant="secondary" className="font-normal">{h.discount_pct}%</Badge>
                                : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                        {dayRange(h.check_in, h.check_out)}
                    </td>
                </tr>
            ))}
        </Shell>
    );
}
