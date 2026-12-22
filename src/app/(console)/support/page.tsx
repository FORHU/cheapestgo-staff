'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCheck, Inbox, RefreshCw, UserRound, UsersRound } from 'lucide-react';

import { InboxList, inboxHref } from '@/features/support/components/InboxList';
import { Thread } from '@/features/support/components/Thread';
import { useInbox } from '@/features/support/hooks/queries';
import { Button } from '@/shared/components/ui/button';
import { useSession } from '@/shared/auth/useSession';
import { SupportHoursEditor } from '@/features/support/components/DeskControls';

const filters = [
    { id: 'unassigned', label: 'Waiting', icon: Inbox, description: 'Unassigned conversations, highest priority first.' },
    { id: 'mine', label: 'Mine', icon: UserRound, description: 'Open conversations assigned to you.' },
    { id: 'assigned', label: 'Assigned', icon: UsersRound, description: 'Open conversations assigned to the support team.' },
    { id: 'resolved', label: 'Resolved', icon: CheckCheck, description: 'Resolved conversations, most recent activity first.' },
] as const;

export default function SupportPage() {
    const { can, loading } = useSession();
    if (loading) return null;
    if (!can('support.conversations.view')) return <div className="console-page">
        <h1 className="page-title">Support inbox</h1>
        <p className="text-sm text-muted-foreground">This account may not read support conversations.</p>
    </div>;
    return <Suspense fallback={null}><Desk mayReply={can('support.conversations.reply')} /></Suspense>;
}

function Desk({ mayReply }: { mayReply: boolean }) {
    const params = useSearchParams();
    const [hoursOpen, setHoursOpen] = useState(false);
    const available = filters.filter(f => mayReply || f.id !== 'mine');
    const current = available.find(f => f.id === params.get('filter')) ?? filters[0];
    const id = params.get('conversation');
    // The detail endpoint accepts a conversation UUID. A mistyped deep link stays in the desk.
    const validId = id && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id);
    const queue = useInbox(current.id, true);
    const backLink = useRef<HTMLAnchorElement>(null);
    const previousId = useRef<string | null>(null);
    useEffect(() => {
        // On phones the other pane is removed from the tab order when the selection changes.
        if (window.matchMedia('(max-width: 47.999rem)').matches) {
            if (id) backLink.current?.focus({ preventScroll: true });
            else if (previousId.current) document.getElementById(`queue-${previousId.current}`)?.focus();
        }
        previousId.current = id;
    }, [id]);

    return (
        <div className="mx-auto flex h-full max-w-[96rem] flex-col px-3 py-4 sm:px-7 sm:py-6 lg:px-9 lg:py-8">
            <header className={`mb-5 flex-wrap items-center justify-between gap-3 ${id ? 'hidden md:flex' : 'flex'}`}>
                <h1 className="page-title">Support inbox</h1>
                <Button size="sm" variant="outline" onClick={() => queue.refetch()} disabled={queue.isFetching}>
                    <RefreshCw className={queue.isFetching ? 'animate-spin' : ''} />Refresh queue
                </Button>
                {mayReply && <details className="basis-full rounded-lg border px-4 py-3" onToggle={e => setHoursOpen(e.currentTarget.open)}>
                    <summary className="cursor-pointer text-sm font-semibold">Support hours</summary>
                    {hoursOpen && <div className="mt-3"><SupportHoursEditor /></div>}
                </details>}
            </header>
            <div className={`surface flex min-h-0 flex-1 flex-col ${id ? 'md:grid md:grid-cols-[minmax(16rem,32%)_minmax(0,1fr)]' : ''}`}>
                <section aria-label="Conversation queue" className={`min-h-0 min-w-0 flex-1 flex-col ${id ? 'hidden md:flex md:border-r' : 'flex'}`}>
                    <nav aria-label="Inbox queues" className="flex shrink-0 flex-wrap gap-1 border-b p-2">
                        {available.map(({ id: filter, label, icon: Icon }) => (
                            <Link key={filter} href={inboxHref(filter, validId ? id : undefined)} scroll={false} aria-current={filter === current.id ? 'page' : undefined}
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold ${filter === current.id ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
                                <Icon size={14} aria-hidden />{label}
                            </Link>
                        ))}
                    </nav>
                    <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
                        <div>
                            <h2 className="section-title">{current.id === 'mine' ? 'My' : current.label} conversations</h2>
                            <p className="mt-1 text-xs text-muted-foreground">{current.description}</p>
                        </div>
                        {queue.isSuccess && <span title="Conversations returned by the queue" className="rounded-md bg-muted px-2 py-1 font-mono text-xs">{queue.data.length}{queue.data.length === 100 && ' shown'}</span>}
                    </header>
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        <InboxList queue={queue} filter={current.id} selectedId={id} expanded={!id} />
                    </div>
                </section>
                {id && <section aria-label="Selected conversation" className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <Link ref={backLink} href={inboxHref(current.id)} scroll={false} className="flex w-fit shrink-0 items-center gap-2 px-4 py-2.5 text-xs font-medium text-primary hover:underline">
                        <ArrowLeft size={14} />Back to queue
                    </Link>
                    {validId ? <Thread key={id} id={id} customer={queue.data?.find(row => row.id === id)?.customerEmail} />
                        : <p role="alert" className="p-4 text-sm">This conversation link is invalid. Choose a conversation from the queue.</p>}
                </section>}
            </div>
        </div>
    );
}
