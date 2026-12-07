'use client';

import { useRef, useState } from 'react';
import { Check, Paperclip, Send, X } from 'lucide-react';

import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/textarea';
import { useReply } from '@/features/support/hooks/queries';
import { MAX_FILES, useReplyAttachments } from '@/features/support/hooks/useReplyAttachments';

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
    const attachments = useReplyAttachments(conversationId);
    const picker = useRef<HTMLInputElement>(null);
    const ids = attachments.files.flatMap(({ upload }) => upload.status === 'ready' ? [upload.id] : []);
    const canSend = !!body.trim() && ids.length === attachments.files.length && !reply.isPending;

    const send = () => {
        if (!canSend) return;
        reply.mutate({ body: body.trim(), attachmentIds: ids }, { onSuccess: () => {
            setBody('');
            attachments.clear();
        } });
    };

    return (
        <div className="shrink-0 space-y-2 border-t bg-card p-3 sm:p-4">
            <label htmlFor="desk-reply" className="text-xs font-semibold">Reply to customer</label>
            <Textarea
                id="desk-reply"
                value={body}
                maxLength={4000}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a reply…"
                disabled={reply.isPending}
                // Enter sends, Shift+Enter breaks the line — what every chat does, and an
                // Agent types all day without thinking about it.
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            />
            {attachments.files.length > 0 && <ul aria-label="Files for this reply" className="max-h-36 space-y-1 overflow-y-auto">
                {attachments.files.map(({ key, file, upload }) => <li key={key} className="flex items-center gap-2 rounded-md bg-muted px-2.5 py-1 text-xs">
                    <Paperclip size={14} aria-hidden className="shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-medium" title={file.name}>{file.name}</p>
                        <div aria-live="polite">
                            {upload.status === 'uploading' && <div className="flex items-center gap-2 text-muted-foreground">
                                <progress value={upload.percent} max={100} aria-label={`Uploading ${file.name}`} className="h-1 w-16 accent-primary" />
                                {upload.percent === 100 ? 'Finishing upload…' : `Uploading ${upload.percent}%`}
                            </div>}
                            {upload.status === 'ready' && <span className="flex items-center gap-1 text-muted-foreground"><Check size={12} aria-hidden />Ready to send</span>}
                            {upload.status === 'failed' && <span className="text-destructive">{upload.message}</span>}
                        </div>
                    </div>
                    {upload.status === 'failed' && <Button size="sm" variant="outline" aria-label={`Retry ${file.name}`}
                        onClick={() => void attachments.retry(key, file)}>Retry</Button>}
                    <Button size="icon" variant="ghost" aria-label={`Remove ${file.name}`} disabled={reply.isPending} onClick={() => attachments.remove(key)}><X /></Button>
                </li>)}
            </ul>}
            {attachments.selectionError && <p role="alert" className="text-xs wrap-anywhere text-destructive">{attachments.selectionError}</p>}
            {reply.isError && <p className="text-xs text-destructive" role="alert">That did not send. Try again.</p>}
            <div className="flex items-center justify-between gap-2">
                <input ref={picker} type="file" aria-label="Choose attachments" hidden multiple
                    accept="image/jpeg,image/png,image/webp,image/gif,image/heic,.heic,application/pdf"
                    onChange={event => {
                        attachments.add(Array.from(event.currentTarget.files ?? []));
                        event.currentTarget.value = '';
                    }} />
                <Button size="sm" variant="outline" disabled={reply.isPending || attachments.files.length >= MAX_FILES}
                    title="Up to 5 images or PDFs, 10 MB each" onClick={() => picker.current?.click()}><Paperclip />Attach files</Button>
                <p className="hidden flex-1 text-xs text-muted-foreground sm:block">Shift + Enter for a new line</p>
                <Button onClick={send} disabled={!canSend} size="sm">
                    <Send />{reply.isPending ? 'Sending…' : 'Send reply'}
                </Button>
            </div>
            {attachments.files.length > 0 && !body.trim() && <p className="text-xs text-muted-foreground">Add a message to send your files.</p>}
        </div>
    );
}
