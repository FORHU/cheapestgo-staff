'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';

import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/textarea';
import { useReply } from '@/features/support/hooks/queries';

/**
 * Sending a reply.
 *
 * The box clears on success and not before. There is no optimistic turn: the server publishes
 * when it has stored the message, and that event invalidates this thread a moment later. An
 * optimistic message would be racing its own echo, and the failure mode — a reply that appears,
 * disappears and reappears — is worse than a reply that takes a round trip.
 */
export function Composer({ conversationId }: { conversationId: string }) {
    const [body, setBody] = useState('');
    const reply = useReply(conversationId);

    const send = () => {
        const text = body.trim();
        if (text.length === 0 || reply.isPending) return;
        reply.mutate({ body: text }, { onSuccess: () => setBody('') });
    };

    return (
        <div className="shrink-0 space-y-2 border-t bg-card p-3 sm:p-4">
            <label htmlFor="desk-reply" className="text-xs font-semibold">Reply to customer</label>
            <Textarea
                id="desk-reply"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a reply…"
                disabled={reply.isPending}
                // Enter sends, Shift+Enter breaks the line — what every chat does, and an
                // Agent types all day without thinking about it.
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            />
            <div className="flex items-center justify-between gap-3">
                {reply.isError ? <p className="text-xs text-destructive" role="alert">That did not send. Try again.</p>
                    : <p className="text-xs text-muted-foreground">Shift + Enter for a new line</p>}
                <Button onClick={send} disabled={body.trim().length === 0 || reply.isPending} size="sm">
                    <Send />{reply.isPending ? 'Sending…' : 'Send reply'}
                </Button>
            </div>
        </div>
    );
}
