'use client';

import { useState } from 'react';

import { Skeleton } from '@/shared/components/ui/skeleton';
import type { Destination } from '@/features/destinations/types';
import { DestinationActions } from './DestinationActions';

function day(value: string | null) {
    if (!value) return '—';
    const parsed = new Date(value);
    return isNaN(parsed.getTime())
        ? '—'
        : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * `average_price` arrives as a Decimal, which may be a JSON string or a number depending on
 * serialisation. Coerced and checked, so a bad value shows a dash rather than `NaN`.
 *
 * No currency symbol: the column has no currency field beside it anywhere in the schema, and
 * app-v2 labels its own input "Average Price (USD)" by convention rather than by data. Printing
 * a symbol this response cannot justify would be inventing the unit.
 */
function price(value: number | string | null) {
    if (value === null || value === '') return '—';
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—';
}

/**
 * The image cell.
 *
 * A plain `<img>`, not `next/image`: these are arbitrary remote URLs and `next/image` refuses a
 * host that is not listed in `images.remotePatterns`, which this project does not configure — it
 * would throw at runtime for every row. A URL that fails to load falls back to the dash, so a
 * dead link reads as missing rather than as a broken page.
 */
function Thumb({ url, alt }: { url: string | null; alt: string }) {
    const [broken, setBroken] = useState(false);

    if (!url || broken) return <span className="text-muted-foreground">—</span>;

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={url}
            alt={alt}
            onError={() => setBroken(true)}
            className="h-7 w-12 rounded border object-cover"
            loading="lazy"
        />
    );
}

const COLUMNS = ['City', 'Country', 'Image', 'Average price', 'Created'];
const MANAGED_COLUMNS = [...COLUMNS, 'Manage'];

export function DestinationsTable({ rows, manage = false }: { rows: Destination[]; manage?: boolean }) {
    return (
        <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                    <tr>
                        {(manage ? MANAGED_COLUMNS : COLUMNS).map(c => (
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
                    {rows.map(d => (
                        <tr key={d.id} className="hover:bg-accent/40">
                            <td className="max-w-[14rem] truncate px-3 py-2">{d.city}</td>
                            <td className="max-w-[12rem] truncate px-3 py-2 text-muted-foreground">{d.country}</td>
                            <td className="px-3 py-2"><Thumb url={d.image_url} alt={`${d.city}, ${d.country}`} /></td>
                            <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                {price(d.average_price)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{day(d.created_at)}</td>
                            {manage && <td className="px-3 py-2"><DestinationActions destination={d} /></td>}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function DestinationsTableSkeleton() {
    return (
        <div className="space-y-2 rounded-lg border p-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
    );
}
