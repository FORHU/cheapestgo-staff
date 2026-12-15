'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { useSession } from '@/shared/auth/useSession';
import { http } from '@/shared/lib/http';
import { Button } from '@/shared/components/ui/button';
import { QuestionBlock, questionSchema, type Question } from './QuestionBlock';

const examples: Question[] = [
    { id: 'dates', type: 'question', input: 'date_range', prompt: 'Which dates would you like to stay?' },
    { id: 'guests', type: 'question', input: 'guests', prompt: 'How many people are traveling?' },
    { id: 'style', type: 'question', input: 'choice', prompt: 'Which stay would you prefer?',
        options: [{ label: 'Hotel', value: 'Hotel' }, { label: 'Apartment', value: 'Apartment' }] },
];
const transcript = z.object({ mode: z.enum(['example','connected']), conversationId: z.string().optional(),
    messages: z.array(z.object({ role: z.enum(['assistant','user']), text: z.string(),
        ui: z.array(questionSchema), answerTo: z.string().optional(), answerIds: z.array(z.string().uuid()).optional() })) });
type Chat = z.infer<typeof transcript>;
type Reply = { conversationId: string; message: string; ui: Question[] };
function start(mode: Chat['mode']): Chat {
    return { mode, conversationId: mode === 'example' ? crypto.randomUUID() : undefined,
        messages: mode === 'example' ? [{ role: 'assistant', text: '', ui: [examples[0]] }] : [] };
}
export function PreviewPage() {
    const { user } = useSession();
    return user && <Conversation key={user.id} storageKey={'ai-preview-' + user.id} />;
}
function Conversation({ storageKey }: { storageKey: string }) {
    const [chat, setChat] = useState<Chat | null>(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const sending = useRef(false);
    const attempt = useRef<{ key: string; id: string }>();
    useEffect(() => {
        let restored: Chat | undefined;
        try { restored = transcript.parse(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')); } catch {}
        setChat(restored ?? start('example'));
    }, [storageKey]);
    useEffect(() => {
        if (chat) { try { sessionStorage.setItem(storageKey, JSON.stringify(chat)); } catch {} }
    }, [chat, storageKey]);
    function reset(mode: Chat['mode']) {
        setChat(start(mode)); setText(''); setError(''); attempt.current = undefined;
    }
    async function send(value: string, answerTo?: string, questionId?: string, answerId?: string) {
        const message = value.trim();
        if (!chat || !message || sending.current || (answerTo && chat.messages.some(m => m.answerTo === answerTo))) return;
        sending.current = true; setBusy(true); setError('');
        try {
            let reply: Reply;
            if (chat.mode === 'example') {
                const next = examples[examples.findIndex(q => q.id === questionId) + 1];
                reply = { conversationId: chat.conversationId!, message: next ? '' : 'Thanks. Your stay preferences are complete.', ui: next ? [next] : [] };
            } else {
                const key = JSON.stringify([chat.messages.length, message, answerTo]);
                if (key !== attempt.current?.key) attempt.current = { key, id: crypto.randomUUID() };
                reply = await http.post<Reply>('/admin/ai-preview', { conversationId: chat.conversationId,
                    turnId: answerId ?? attempt.current!.id, questionId, message });
            }
            setChat({ ...chat, conversationId: reply.conversationId, messages: [...chat.messages,
                { role: 'user', text: message, ui: [], answerTo }, { role: 'assistant', text: reply.message, ui: reply.ui,
                    answerIds: reply.ui.map(() => crypto.randomUUID()) }] });
            setText(''); attempt.current = undefined;
        } catch (err) { setError(err instanceof Error ? err.message : 'Could not send the answer. Try again.'); }
        finally { sending.current = false; setBusy(false); }
    }
    if (!chat) return null;
    return <div className="console-page"><header><h1>Chat preview</h1><p className="mt-2 text-muted-foreground">Test how the travel assistant collects missing information.</p></header>
        <section className="surface max-w-3xl"><header className="flex flex-wrap items-center justify-between gap-4 border-b p-4">
            <label className="grid gap-1 text-sm">Conversation mode<select className="staff-field" disabled={busy} value={chat.mode} onChange={e => reset(e.target.value as Chat['mode'])}>
                <option value="example">Example conversation</option><option value="connected">Connected to Chat-wonder</option></select></label>
            <Button variant="outline" disabled={busy} onClick={() => reset(chat.mode)}>New conversation</Button></header>
            <div className="space-y-4 p-5" role="log" aria-label="Conversation">
                {chat.messages.map((m,i) => <div key={i} className={m.role === 'user' ? 'ml-auto w-fit max-w-[90%] rounded-xl bg-secondary px-4 py-2' : ''}>
                    <p className="text-xs font-semibold text-muted-foreground">{m.role === 'user' ? 'You' : 'Travel assistant'}</p>
                    {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                    {m.ui.map((q,j) => { const key = i + '/' + j; return <QuestionBlock key={chat.conversationId + '/' + key} question={q} busy={busy}
                        answered={chat.messages.some(m => m.answerTo === key)} onAnswer={value => send(value, key, q.id, m.answerIds?.[j])} />; })}
                </div>)}
                {!chat.messages.length && <p>Send a travel question to start a connected conversation.</p>}
            </div>
            {error && <p role="alert" className="px-5 pb-3 text-sm text-destructive">{error}</p>}
            {busy && <p className="px-5 pb-3 text-sm" role="status">Waiting for the assistant…</p>}
            {chat.mode === 'connected' && <form className="flex gap-2 border-t p-4" onSubmit={e => { e.preventDefault(); send(text); }}>
                <input className="staff-field flex-1" aria-label="Message" placeholder="Write a message" maxLength={4000} value={text} onChange={e => setText(e.target.value)} />
                <Button disabled={busy || !text.trim()}>Send</Button></form>}
        </section></div>;
}
