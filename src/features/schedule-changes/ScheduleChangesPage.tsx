'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';

import { Button } from '@/shared/components/ui/button';
import { useTypedConfirmation } from '@/shared/components/TypedConfirmation';
import { useSession } from '@/shared/auth/useSession';
import { ApiError, http } from '@/shared/lib/http';

export interface ChangedSegment { origin: string | null; destination: string | null; departingAt: string | null; arrivingAt: string | null; flight: string | null }
export interface ChangedSlice { origin: string | null; destination: string | null; segments: ChangedSegment[] }
export interface ScheduleChange {
    id: string;
    duffelChangeId: string;
    orderId: string;
    brand: string | null;
    booking: { id: string; reference: string; status: string } | null;
    availableActions: string[];
    actionTaken: string | null;
    added: ChangedSlice[];
    removed: ChangedSlice[];
    detectedAt: string;
    resolvedAt: string | null;
    resolvedBy: string | null;
    resolutionNote: string | null;
    actionableHere: boolean;
}
interface ChangesPage { changes: ScheduleChange[]; total: number; page: number; totalPages: number }
type State = 'open' | 'resolved' | 'all';

/** Airline times are local to the airport, so they are shown as written, without a zone. */
export function airportTime(value: string | null) {
    if (!value) return '—';
    const [date, time] = value.split('T');
    return `${date} ${time?.slice(0, 5) ?? ''}`.trim();
}

function Itinerary({ label, slices }: { label: string; slices: ChangedSlice[] }) {
    return (
        <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">{label}</p>
            {slices.length === 0 ? <p className="text-sm">No flights</p> : slices.flatMap(s => s.segments).map((seg, i) => (
                <p key={i} className="text-sm tabular-nums">
                    <span className="font-medium">{seg.flight ?? 'Flight'}</span> · {seg.origin}→{seg.destination} · {airportTime(seg.departingAt)} – {airportTime(seg.arrivingAt)}
                </p>
            ))}
        </div>
    );
}

export function ScheduleChangesPage() {
    const { can, loading } = useSession();
    const [state, setState] = useState<State>('open');
    const [page, setPage] = useState(1);
    const query = useQuery({
        queryKey: ['schedule-changes', state, page],
        enabled: can('bookings.view'),
        placeholderData: keepPreviousData,
        queryFn: ({ signal }) => http.get<ChangesPage>(`/admin/schedule-changes?state=${state}&page=${page}`, signal, 'no-store'),
    });
    if (loading) return null;
    if (!can('bookings.view')) return <div className="console-page"><h1 className="page-title">Schedule changes</h1><p>This account may not read bookings.</p></div>;
    return (
        <div className="console-page">
            <header className="space-y-1.5">
                <h1 className="page-title">Schedule changes</h1>
                <p className="text-sm text-muted-foreground">
                    Flights an airline retimed, renumbered or cancelled after we sold them. Talk to the traveller, then accept the new
                    itinerary here or cancel the booking from its drawer and mark the change resolved.
                </p>
            </header>
            <div className="surface space-y-4 p-4 sm:p-5">
                <label className="block text-sm font-semibold">
                    Show
                    <select className="staff-field mt-1.5 block" value={state} onChange={e => { setState(e.target.value as State); setPage(1); }}>
                        <option value="open">Waiting for a decision</option>
                        <option value="resolved">Resolved</option>
                        <option value="all">All</option>
                    </select>
                </label>
                {query.isPending && <p role="status">Loading schedule changes…</p>}
                {query.isError && <p role="alert" className="text-destructive">Schedule changes could not be read.</p>}
                {query.data && (query.data.changes.length === 0
                    ? <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                        {state === 'open' ? 'No airline changes are waiting for a decision.' : 'No schedule changes recorded.'}
                    </p>
                    : <ul className="space-y-3">{query.data.changes.map(c => <ChangeRow key={c.id} change={c} />)}</ul>)}
                {query.data && query.data.totalPages > 1 && (
                    <footer className="flex items-center justify-between text-sm text-muted-foreground">
                        <span>Page {query.data.page} of {query.data.totalPages}</span>
                        <span className="flex gap-2">
                            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                            <Button size="sm" variant="outline" disabled={page >= query.data.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
                        </span>
                    </footer>
                )}
            </div>
        </div>
    );
}

function ChangeRow({ change }: { change: ScheduleChange }) {
    const { can } = useSession();
    const client = useQueryClient();
    const [note, setNote] = useState('');
    const { confirm, dialog } = useTypedConfirmation();
    const reference = change.booking?.reference ?? change.orderId;
    const refresh = () => Promise.all([
        client.invalidateQueries({ queryKey: ['schedule-changes'] }),
        client.invalidateQueries({ queryKey: ['bookings'] }),
    ]);
    const accept = useMutation({
        mutationFn: () => http.post(`/admin/schedule-changes/${change.id}/accept`, { note: note.trim() || undefined }),
        onSuccess: refresh,
    });
    const resolve = useMutation({
        mutationFn: () => http.post(`/admin/schedule-changes/${change.id}/resolve`, { note: note.trim() }),
        onSuccess: refresh,
    });
    const error = accept.error ?? resolve.error;
    const open = !change.resolvedAt;
    const canAct = open && can('bookings.modify');
    return (
        <li className="space-y-3 rounded-lg border p-4" aria-label={`Schedule change for ${reference}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">{reference}{change.brand && <span className="ml-2 text-xs font-normal text-muted-foreground">{change.brand}</span>}</p>
                <p className="text-xs text-muted-foreground">Detected {new Date(change.detectedAt).toLocaleString()}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <Itinerary label="Before" slices={change.removed} />
                <ArrowRight aria-hidden className="hidden shrink-0 sm:block" size={18} />
                <Itinerary label="After" slices={change.added} />
            </div>
            {!open && <p className="text-sm text-muted-foreground">
                Resolved {new Date(change.resolvedAt!).toLocaleString()} by {change.resolvedBy}
                {change.actionTaken && ` · ${change.actionTaken}`}{change.resolutionNote && ` · ${change.resolutionNote}`}
            </p>}
            {canAct && (
                <div className="space-y-2">
                    <label className="block text-sm">
                        Note (what the traveller chose)
                        <textarea className="staff-field block w-full" maxLength={500} value={note} onChange={e => setNote(e.target.value)} />
                    </label>
                    {!change.actionableHere && <p className="text-xs text-muted-foreground">This order is in {change.brand}’s Duffel account. Act on it there, then mark it resolved.</p>}
                    <div className="flex flex-wrap gap-2">
                        {change.actionableHere && change.availableActions.includes('accept') && (
                            <Button size="sm" disabled={accept.isPending} onClick={() => confirm({
                                title: 'Accept new itinerary',
                                phrase: reference,
                                consequence: 'The airline’s new flights are accepted for the traveller at Duffel. This cannot be undone.',
                                details: { Booking: reference, ...(note.trim() ? { Note: note.trim() } : {}) },
                                onConfirm: () => accept.mutate(),
                            })}>Accept new itinerary</Button>
                        )}
                        <Button size="sm" variant="outline" disabled={resolve.isPending || note.trim().length < 3}
                            onClick={() => resolve.mutate()}>Mark resolved</Button>
                    </div>
                    {error && <p role="alert" className="text-sm text-destructive">{error instanceof ApiError ? error.message : 'The request did not complete.'}</p>}
                </div>
            )}
            {dialog}
        </li>
    );
}
