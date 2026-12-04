'use client';

import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/textarea';
import { useAddInternalNote, type useInternalNotes } from '@/features/support/hooks/queries';

export function InternalNotes({ id, active, notes }: {
    id: string; active: boolean; notes: ReturnType<typeof useInternalNotes>;
}) {
    const add = useAddInternalNote(id);
    const [draft, setDraft] = useState('');

    if (!active) return null;

    return (
        <section aria-label="Internal notes" className="flex min-h-0 flex-1 flex-col">
            <p id="note-visibility" className="flex items-center gap-2 border-b bg-muted px-4 py-2 text-xs font-semibold sm:px-5">
                <LockKeyhole size={14} aria-hidden />Only visible to support staff
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                {notes.isPending && <p role="status" className="text-sm text-muted-foreground">Loading notes…</p>}
                {notes.isError && <div className="flex flex-wrap items-center gap-3 text-sm" role="alert">
                    <p>Internal notes could not be loaded.</p>
                    <Button size="sm" variant="outline" disabled={notes.isFetching} onClick={() => notes.refetch()}>Retry notes</Button>
                </div>}
                {notes.isSuccess && (notes.data.length === 0
                    ? <p className="py-2 text-sm text-muted-foreground">No internal notes yet.</p>
                    : <ol aria-label="Saved notes" className="divide-y">
                        {notes.data.slice().reverse().map(note => <li key={note.id} className="py-3">
                            <div className="flex flex-wrap items-baseline gap-x-3 text-xs">
                                <span className="font-semibold">{note.authorName || 'Support staff'}</span>
                                <time dateTime={note.createdAt} className="text-muted-foreground">
                                    {new Date(note.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                                </time>
                            </div>
                            <p className="mt-1.5 max-w-prose text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">{note.body}</p>
                        </li>)}
                    </ol>)}
            </div>
            <form className="shrink-0 space-y-2 border-t bg-muted/50 p-3 sm:p-4" onSubmit={event => {
                event.preventDefault();
                const body = draft.trim();
                if (body && !add.isPending) add.mutate(body, { onSuccess: () => setDraft('') });
            }}>
                <label htmlFor="desk-note" className="text-xs font-semibold">New internal note</label>
                <Textarea id="desk-note" aria-describedby="note-visibility" value={draft} disabled={add.isPending}
                    maxLength={4000} onChange={event => {
                        if (add.isSuccess || add.isError) add.reset();
                        setDraft(event.target.value);
                    }} />
                <div className="flex items-center justify-between gap-3">
                    {add.isError ? <p role="alert" className="text-xs text-destructive">Could not save your note. Try again.</p>
                        : <p role="status" className="text-xs text-muted-foreground">{add.isSuccess ? 'Note saved.' : ''}</p>}
                    <Button type="submit" size="sm" disabled={!draft.trim() || add.isPending}>
                        <LockKeyhole aria-hidden />{add.isPending ? 'Saving…' : 'Save note'}
                    </Button>
                </div>
            </form>
        </section>
    );
}
