'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/shared/components/ui/button';
import { ApiError, http } from '@/shared/lib/http';
import { deskKeys } from '@/features/support/hooks/keys';

const failure = (e: unknown) => (e instanceof ApiError ? e.message : 'The request did not complete. Try again.');

export const URGENCIES = ['low', 'normal', 'high', 'critical'] as const;

/**
 * Re-rank a chat in the waiting queue. "Automatic" hands the order back to the server, which
 * ranks by how close the traveller is to travelling.
 */
export function PrioritySelect({ conversationId }: { conversationId: string }) {
    const client = useQueryClient();
    const [value, setValue] = useState('');
    const save = useMutation({
        mutationFn: (priority: string | null) =>
            http.patch(`/admin/support/conversations/${encodeURIComponent(conversationId)}/priority`, { priority }),
        onSuccess: () => client.invalidateQueries({ queryKey: deskKeys.inbox() }),
    });
    return (
        <label className="flex items-center gap-2 text-xs">
            Priority
            <select className="staff-field h-8 text-xs" value={value} disabled={save.isPending}
                onChange={e => { setValue(e.target.value); save.mutate(e.target.value || null); }}>
                <option value="">Automatic</option>
                {URGENCIES.map(u => <option key={u} value={u}>{u[0].toUpperCase() + u.slice(1)}</option>)}
            </select>
            {save.isError && <span role="alert" className="text-destructive">{failure(save.error)}</span>}
        </label>
    );
}

type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
type Window = { open: string; close: string } | null;
interface Hours { timezone: string; days: Partial<Record<Day, Window>> }
const DAYS: { id: Day; label: string }[] = [
    { id: 'mon', label: 'Monday' }, { id: 'tue', label: 'Tuesday' }, { id: 'wed', label: 'Wednesday' },
    { id: 'thu', label: 'Thursday' }, { id: 'fri', label: 'Friday' }, { id: 'sat', label: 'Saturday' }, { id: 'sun', label: 'Sunday' },
];

/**
 * When the customer chat offers a person rather than leaving a message. The whole week is saved
 * at once, and the API refuses a schedule it cannot honour rather than guessing.
 */
export function SupportHoursEditor() {
    const client = useQueryClient();
    const hours = useQuery({
        queryKey: [...deskKeys.all, 'hours'], retry: false,
        queryFn: ({ signal }) => http.get<{ data: { hours: Hours } }>('/admin/support/hours', signal, 'no-store'),
    });
    const [draft, setDraft] = useState<Hours | null>(null);
    const current = draft ?? hours.data?.data.hours ?? null;
    const save = useMutation({
        mutationFn: (next: Hours) => http.put('/admin/support/hours', { hours: next }),
        onSuccess: () => { setDraft(null); return client.invalidateQueries({ queryKey: [...deskKeys.all, 'hours'] }); },
    });
    if (hours.isError) return <p className="text-sm text-muted-foreground">Support hours are set by the support team.</p>;
    if (!current) return <p role="status" className="text-sm">Loading support hours…</p>;
    const setDay = (day: Day, window: Window) => setDraft({ ...current, days: { ...current.days, [day]: window } });
    return (
        <form aria-label="Support hours" className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(current); }}>
            <p className="text-xs text-muted-foreground">Times are in {current.timezone}. A closed day offers a message instead of a person.</p>
            <ul className="space-y-2">{DAYS.map(({ id, label }) => {
                const w = current.days[id] ?? null;
                return (
                    <li key={id} className="flex flex-wrap items-center gap-2 text-sm">
                        <label className="flex w-36 items-center gap-2">
                            <input type="checkbox" checked={!!w} onChange={e => setDay(id, e.target.checked ? { open: '09:00', close: '18:00' } : null)} />
                            {label}
                        </label>
                        {w ? <>
                            <input aria-label={`${label} opens`} type="time" className="staff-field h-8" value={w.open} onChange={e => setDay(id, { ...w, open: e.target.value })} />
                            <span>to</span>
                            <input aria-label={`${label} closes`} type="time" className="staff-field h-8" value={w.close} onChange={e => setDay(id, { ...w, close: e.target.value })} />
                        </> : <span className="text-muted-foreground">Closed</span>}
                    </li>
                );
            })}</ul>
            {save.isError && <p role="alert" className="text-sm text-destructive">{failure(save.error)}</p>}
            {save.isSuccess && <p role="status" className="text-sm">Support hours saved.</p>}
            <Button size="sm" type="submit" disabled={!draft || save.isPending}>Save hours</Button>
        </form>
    );
}
