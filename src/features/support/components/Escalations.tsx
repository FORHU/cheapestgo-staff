'use client';

import { useState } from 'react';
import { Flag } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/textarea';
import { ApiError } from '@/shared/lib/http';
import { departments, type Department, type Escalation } from '../api/escalations';
import { useEscalate, useThreadEscalations } from '../hooks/escalations';

export function EscalationDetails({ item }: { item: Escalation }) {
    const when = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    return <>
        <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{departments[item.department]}</span>
            <span className="rounded bg-secondary px-2 py-0.5 text-xs font-medium">{item.status === 'open' ? 'Open' : 'Handled'}</span>
        </div>
        <p className="my-1.5 text-sm wrap-anywhere whitespace-pre-wrap">{item.reason}</p>
        <p className="text-xs text-muted-foreground">Sent by {item.requestedBy || 'Support staff'} · <time dateTime={item.createdAt}>{when(item.createdAt)}</time></p>
        {item.handledAt && <p className="mt-1 text-xs text-muted-foreground">Handled by {item.handledBy || 'Department staff'} · <time dateTime={item.handledAt}>{when(item.handledAt)}</time></p>}
    </>;
}

export function ThreadEscalations({ id, active, canSend }: { id: string; active: boolean; canSend: boolean }) {
    const [department, setDepartment] = useState<Department | ''>('');
    const [reason, setReason] = useState('');
    const history = useThreadEscalations(id, active);
    const send = useEscalate(id);
    if (!active) return null;
    const alreadyOpen = history.data?.some(item => item.department === department && item.status === 'open');
    return <section aria-label="Conversation escalations" className="flex min-h-0 flex-1 flex-col overflow-auto">
        <div className="flex-1 px-4 py-3 sm:px-5">
            {history.isPending && <p role="status" className="text-sm text-muted-foreground">Loading escalations…</p>}
            {history.isError && <p role="alert" className="text-sm">Could not load escalations. <Button size="sm" variant="outline" onClick={() => history.refetch()}>Retry</Button></p>}
            {history.isSuccess && (history.data.length === 0
                ? <p className="text-sm text-muted-foreground">No department escalations yet.</p>
                : <ol aria-label="Escalation history" className="divide-y">{history.data.map(item =>
                    <li key={item.id} className="py-3 text-sm"><EscalationDetails item={item} /></li>)}</ol>)}
        </div>
        {canSend && <form className="space-y-2 border-t bg-card p-3 sm:p-4" onSubmit={event => {
            event.preventDefault();
            if (department && reason.trim() && !alreadyOpen && !send.isPending) {
                send.mutate({ department, reason: reason.trim() }, { onSuccess: () => { setReason(''); setDepartment(''); } });
            }
        }}>
            <label className="block text-xs font-semibold" htmlFor="escalation-department">Send to department</label>
            <select id="escalation-department" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                value={department} disabled={send.isPending} onChange={e => { setDepartment(e.target.value as Department | ''); send.reset(); }}>
                <option value="">Choose a department</option>
                {Object.entries(departments).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <label className="block text-xs font-semibold" htmlFor="escalation-reason">Reason for escalation</label>
            <Textarea id="escalation-reason" maxLength={4000} value={reason} disabled={send.isPending}
                onChange={e => { setReason(e.target.value); send.reset(); }} />
            {alreadyOpen && <p className="text-xs text-muted-foreground">This department already has an open escalation.</p>}
            {send.isError && <p role="alert" className="text-xs text-destructive">{send.error instanceof ApiError && send.error.status < 500
                ? send.error.message : 'Could not send the escalation. Try again.'}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">Only visible to staff.</p>
                <Button size="sm" disabled={!department || !reason.trim() || alreadyOpen || send.isPending}><Flag />{send.isPending ? 'Sending…' : 'Send escalation'}</Button>
            </div>
        </form>}
    </section>;
}
