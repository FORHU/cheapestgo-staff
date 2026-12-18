import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/shared/components/ui/button';
import { http } from '@/shared/lib/http';
import { useDeskRefresh } from '../hooks/queries';
import type { DeskConversation } from '../types';

const states = { team: 'Support is reviewing', hotel: 'Waiting for the hotel', payment: 'Waiting for the payment provider', traveler: 'Traveler needs to reply' };

function localTime(value?: string | null) {
    if (!value) return '';
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
}

export function CaseProgress({ conversation: c, canWrite }: { conversation: DeskConversation; canWrite: boolean }) {
    const [editing, setEditing] = useState(false);
    const [state, setState] = useState(c.waitingOn ?? 'team');
    const [time, setTime] = useState(localTime(c.nextUpdateAt));
    const refresh = useDeskRefresh();
    const change = useMutation({
        mutationFn: (take: boolean) => take
            ? http.post('/admin/support/conversations/' + c.id + '/take')
            : http.post('/admin/support/conversations/' + c.id + '/progress', {
                waitingOn: state, nextUpdateAt: time ? new Date(time).toISOString() : null }),
        onSuccess: async () => { setEditing(false); await refresh(); },
        onError: () => { void refresh(); },
    });
    return <section className="space-y-2 border-b bg-muted/30 px-4 py-2 text-sm" aria-label="Case progress">
        <div className="flex flex-wrap items-center gap-3">
            <strong>{states[c.waitingOn as keyof typeof states] ?? states.team}</strong>
            {c.nextUpdateAt && <span>{Date.parse(c.nextUpdateAt) <= Date.now() ? 'Update overdue' : 'Next update'} · {new Date(c.nextUpdateAt).toLocaleString()}</span>}
            {!c.assignedAdminId ? <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => change.mutate(true)}>Take this conversation</Button>
                : canWrite && <Button size="sm" variant="outline" onClick={() => {
                    setState(c.waitingOn ?? 'team'); setTime(localTime(c.nextUpdateAt)); setEditing(!editing);
                }}>{editing ? 'Cancel' : 'Update progress'}</Button>}
        </div>
        {editing && canWrite && c.assignedAdminId && <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); change.mutate(false); }}>
            <label>Traveler sees<select className="block rounded border bg-background p-2" value={state} onChange={e => setState(e.target.value)}>
                {Object.entries(states).map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></label>
            <label>Next update (your local time)<input className="block rounded border bg-background p-2" type="datetime-local"
                min={localTime(new Date(Date.now() + 60000).toISOString())} value={time} onChange={e => setTime(e.target.value)} /></label>
            <Button size="sm" disabled={change.isPending}>Save update</Button>
        </form>}
        {change.isError && <p role="alert">Couldn’t save this change. Check the current owner and update time, then try again.</p>}
    </section>;
}
