'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { useAssign, useDeskStaff } from '@/features/support/hooks/queries';
import type { DeskConversation } from '@/features/support/types';
import { actionErrorMessage } from '@/features/support/lib/errors';

export function Holder({ conversation }: { conversation: DeskConversation }) {
    const { assignedAdminId, assignedAdminName } = conversation;
    return <span>{assignedAdminId ? `Assigned to ${assignedAdminName || assignedAdminId}` : 'Unassigned'}</span>;
}

export function Assignment({ conversation, userId }: { conversation: DeskConversation; userId: string }) {
    const [editing, setEditing] = useState(false);
    if (!editing) {
        return <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            {conversation.assignedAdminId ? 'Reassign' : 'Assign'}
        </Button>;
    }
    return <AssignmentForm conversation={conversation} userId={userId} onClose={() => setEditing(false)} />;
}

function AssignmentForm({ conversation, userId, onClose }: {
    conversation: DeskConversation; userId: string; onClose: () => void;
}) {
    const roster = useDeskStaff();
    const assign = useAssign();
    const [selected, setSelected] = useState('');
    const colleagues = roster.data?.filter(person => person.id !== userId && person.id !== conversation.assignedAdminId) ?? [];
    const canSubmit = !roster.isError && colleagues.some(person => person.id === selected) && !assign.isPending;

    return (
        <form className="flex flex-wrap items-center gap-2" onSubmit={event => {
            event.preventDefault();
            if (canSubmit) assign.mutate({ id: conversation.id, toAdminId: selected }, { onSuccess: onClose });
        }}>
            {roster.isError ? <>
                <span role="alert">The staff list could not be loaded.</span>
                <Button type="button" size="sm" variant="outline" onClick={() => roster.refetch()}>Retry</Button>
            </> : <>
                <label className="text-sm" htmlFor="assignment-colleague">Assign to</label>
                <select id="assignment-colleague" className="rounded border bg-background p-1 text-sm"
                    value={selected} onChange={event => { assign.reset(); setSelected(event.target.value); }}
                    disabled={!colleagues.length || assign.isPending}>
                    <option value="">{roster.isPending ? 'Loading colleagues…' : colleagues.length ? 'Choose a colleague' : 'No eligible colleagues'}</option>
                    {colleagues.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
                <Button type="submit" size="sm" disabled={!canSubmit}>{assign.isPending ? 'Assigning…' : 'Confirm assignment'}</Button>
            </>}
            <Button type="button" size="sm" variant="ghost" disabled={assign.isPending} onClick={onClose}>Cancel</Button>
            {assign.isError && <span role="alert" className="text-sm text-destructive">{actionErrorMessage(assign.error)}</span>}
        </form>
    );
}
