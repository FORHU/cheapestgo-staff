'use client';

import Link from 'next/link';
import { useSession } from '@/shared/auth/useSession';
import { useState } from 'react';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { ApiError, http } from '@/shared/lib/http';
import { env } from '@/shared/lib/env';
import { useMutation } from '@tanstack/react-query';
import { cn } from '@/shared/lib/utils';
import { useEvidence, usePaymentSources } from '@/features/payments/hooks/queries';
import type { Provenance } from '@/features/payments/types';

/**
 * How a fact is known, said on every item.
 *
 * `verified` is the strongest claim the pack can make and is given the most emphasis; `internal`
 * deliberately is not, because our own row is not evidence of the world. `unavailable` is shown
 * rather than hidden — a fact looked for and not found is itself informative, and omitting it
 * would read as a negative finding.
 */
const PROVENANCE: Record<Provenance, { label: string; variant: 'default' | 'secondary' | 'outline'; tone?: string }> = {
    verified: { label: 'Verified now', variant: 'default' },
    provider_recorded: { label: 'Provider, at the time', variant: 'secondary' },
    internal: { label: 'Our record', variant: 'outline' },
    unavailable: { label: 'Not found', variant: 'outline', tone: 'text-muted-foreground' },
};

function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
    const p = PROVENANCE[provenance] ?? { label: provenance, variant: 'outline' as const };
    return <Badge variant={p.variant} className={cn('font-normal', p.tone)}>{p.label}</Badge>;
}

function when(value: string | null) {
    if (!value) return null;
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed.toLocaleString('en-GB');
}

export function PaymentDetail({ id, onClose }: { id: string; onClose: () => void }) {
    // Evidence is only gathered on request: it reads Stripe live and api-v2 records who looked.
    const { can } = useSession();
    const [asked, setAsked] = useState(false);

    const sources = usePaymentSources(id);
    const evidence = useEvidence(id, asked);

    const notRecorded = sources.error instanceof ApiError && sources.error.code === 'NOT_RECORDED';
    const refused = sources.error instanceof ApiError
        && (sources.error.status === 401 || sources.error.status === 403);

    return (
        <section className="space-y-6 rounded-lg border p-6">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                    <h2 className="font-mono text-sm font-semibold">{id}</h2>
                    <p className="text-xs text-muted-foreground">
                        One payment, and every internal record that references it.
                    </p>
                </div>
                <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
            </header>

            {/* ── The records behind the payment ───────────────────────────── */}
            {sources.isPending && <Skeleton className="h-20 w-full" />}

            {notRecorded && (
                <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4">
                    <p className="text-sm font-medium text-destructive">No internal record references this payment.</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Money may have been taken with nothing here to show what it bought. This is the
                        finding the screen exists to surface, not a fault in reading it.
                    </p>
                </div>
            )}

            {sources.isError && !notRecorded && (
                <p className="text-sm text-destructive">
                    {refused
                        ? 'This account may not read this payment — the API refused the request.'
                        : 'The records behind this payment could not be read.'}
                </p>
            )}

            {sources.data && sources.data.sources.length > 0 && (
                <div className="space-y-2">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Records ({sources.data.sources.length})
                    </h3>
                    <div className="overflow-x-auto rounded-md border">
                        <table className="w-full text-sm">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    {['Table', 'Internal id', 'Booking reference', 'Booking status'].map(c => (
                                        <th key={c} scope="col"
                                            className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                            {c}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {sources.data.sources.map(r => (
                                    <tr key={`${r.source}-${r.internalId}`}>
                                        <td className="px-3 py-2 font-mono text-xs">{r.source}</td>
                                        <td className="px-3 py-2 font-mono text-xs">{r.internalId}</td>
                                        <td className="px-3 py-2 font-mono text-xs">{r.bookingReference && can('bookings.view') ? <Link className="underline" href={{ pathname:'/bookings', query:{ q:r.bookingReference } }}>{r.bookingReference}</Link> : r.bookingReference ?? '—'}</td>
                                        <td className="px-3 py-2">{r.bookingStatus ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Two records for one payment is normal for a hotel — the attempt and the sale it
                        became. It is only a finding when they disagree.
                    </p>
                </div>
            )}

            {/* ── Evidence, on request ─────────────────────────────────────── */}
            <div className="space-y-3 border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-semibold">Evidence</h3>
                        <p className="text-xs text-muted-foreground">
                            Reads Stripe live. Opening this is recorded against your account.
                        </p>
                    </div>
                    {!asked && (
                        <Button size="sm" variant="secondary" onClick={() => setAsked(true)}>
                            Gather evidence
                        </Button>
                    )}
                </div>

                {asked && evidence.isSuccess && <EvidenceExport id={id} />}
                {asked && evidence.isPending && (
                    <div className="space-y-2">
                        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
                    </div>
                )}

                {asked && evidence.isError && (
                    <p className="text-sm text-destructive">
                        {evidence.error instanceof ApiError
                            && (evidence.error.status === 401 || evidence.error.status === 403)
                            ? 'This account may not read payment evidence — the API refused the request.'
                            : 'The evidence could not be gathered.'}
                    </p>
                )}

                {evidence.data && (
                    <div className="space-y-5">
                        <p className="text-xs text-muted-foreground">
                            Gathered {when(evidence.data.generatedAt) ?? '—'}
                        </p>

                        <ul className="divide-y rounded-md border">
                            {evidence.data.items.map(item => (
                                <li key={item.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2">
                                    <span className="w-48 shrink-0 text-xs uppercase tracking-wide text-muted-foreground">
                                        {item.label}
                                    </span>
                                    <span className={cn('flex-1 text-sm', item.value === null && 'text-muted-foreground')}>
                                        {item.value ?? '—'}
                                    </span>
                                    <ProvenanceBadge provenance={item.provenance} />
                                    {when(item.observedAt) && (
                                        <span className="text-xs text-muted-foreground">
                                            observed {when(item.observedAt)}
                                        </span>
                                    )}
                                    {item.note && (
                                        <p className="w-full text-xs text-muted-foreground">{item.note}</p>
                                    )}
                                </li>
                            ))}
                        </ul>

                        {evidence.data.timeline.length > 0 && (
                            <div className="space-y-2">
                                <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    Timeline
                                </h4>
                                <ol className="space-y-2">
                                    {evidence.data.timeline.map((e, i) => (
                                        <li key={`${e.at}-${e.kind}-${i}`} className="text-sm">
                                            <span className="text-muted-foreground">{when(e.at) ?? '—'}</span>
                                            {' · '}
                                            <span>{e.label}</span>
                                            <span className="ml-2 text-xs text-muted-foreground">
                                                {e.source}
                                                {e.reference ? ` · ${e.reference}` : ''}
                                            </span>
                                            {e.detail && Object.keys(e.detail).length > 0 && (
                                                <details className="mt-1">
                                                    <summary className="cursor-pointer text-xs text-muted-foreground">
                                                        What the source recorded
                                                    </summary>
                                                    <pre className="mt-1 overflow-x-auto rounded bg-muted p-2 text-xs">
                                                        {JSON.stringify(e.detail, null, 2)}
                                                    </pre>
                                                </details>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        )}

                        {/* Stated, not hidden: these are things api-v2 cannot know, and their
                            absence from the pack above must not read as a negative finding. */}
                        {evidence.data.limitations.length > 0 && (
                            <div className="space-y-1 rounded-md border border-dashed p-3">
                                <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    What this cannot tell you
                                </h4>
                                <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                                    {evidence.data.limitations.map((l, i) => <li key={i}>{l}</li>)}
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}

/**
 * Save the evidence as a PDF for a dispute response. The file is stored by the API and the
 * export is recorded against the account that made it.
 */
function EvidenceExport({ id }: { id: string }) {
    const exportPack = useMutation({
        mutationFn: () => http.post<{ path: string; sizeBytes: number }>(`/admin/payments/${encodeURIComponent(id)}/evidence/export`),
    });
    return (
        <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" disabled={exportPack.isPending} onClick={() => exportPack.mutate()}>
                {exportPack.isPending ? 'Preparing PDF…' : 'Export evidence as PDF'}
            </Button>
            {exportPack.isSuccess && <a className="text-sm text-primary underline" href={env.NEXT_PUBLIC_API_URL + exportPack.data.path}
                target="_blank" rel="noopener noreferrer">Download the evidence PDF</a>}
            {exportPack.isError && <p role="alert" className="text-sm text-destructive">
                {exportPack.error instanceof ApiError ? exportPack.error.message : 'The PDF could not be prepared.'}</p>}
        </div>
    );
}
