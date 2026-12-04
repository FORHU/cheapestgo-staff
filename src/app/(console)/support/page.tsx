'use client';

import { useState } from 'react';

import { InboxList } from '@/features/support/components/InboxList';
import { Thread } from '@/features/support/components/Thread';
import { Button } from '@/shared/components/ui/button';
import { useSession } from '@/shared/auth/useSession';
import type { InboxFilter } from '@/features/support/types';

/**
 * The desk, as everyone entitled to it sees it.
 *
 * One screen rather than a desk and an oversight copy: what an Admin reading a conversation
 * for reference needs to see is exactly what the Agent answering it sees, and two renderings
 * of one thread is how they come to disagree about what was said.
 *
 * What differs is whether a reply can be sent, and that is decided inside `Thread` by the
 * permission plus the API's own `canWrite` — not here, and not by hiding this page.
 */
const FILTERS: { id: InboxFilter; label: string }[] = [
    { id: 'unassigned', label: 'Waiting' },
    { id: 'mine',       label: 'Mine' },
    { id: 'assigned',   label: 'Being answered' },
    { id: 'resolved',   label: 'Resolved' },
];

export default function SupportPage() {
    const { can, loading: sessionLoading } = useSession();
    const [filter, setFilter] = useState<InboxFilter>('unassigned');
    const [open, setOpen] = useState<string | null>(null);

    // Nothing is drawn until it is known what may be drawn — the same rule as the sidebar.
    if (sessionLoading) return null;

    if (!can('support.conversations.view')) {
        return (
            <div className="space-y-6 p-8">
                <h1 className="text-xl font-semibold">Inbox</h1>
                <p className="text-sm text-muted-foreground">This account may not read support conversations.</p>
            </div>
        );
    }

    // "Mine" is a question about your own queue. Somebody who cannot reply has no queue, so
    // offering it would be a filter that is always empty for them.
    const filters = can('support.conversations.reply')
        ? FILTERS
        : FILTERS.filter(f => f.id !== 'mine');

    return (
        <div className="grid h-full grid-cols-[22rem_1fr] overflow-hidden">
            <section className="flex min-h-0 flex-col border-r">
                <header className="space-y-3 border-b px-4 py-3">
                    <h1 className="text-sm font-semibold">Inbox</h1>
                    <nav className="flex flex-wrap gap-1">
                        {filters.map(f => (
                            <Button
                                key={f.id}
                                size="sm"
                                variant={filter === f.id ? 'secondary' : 'ghost'}
                                onClick={() => setFilter(f.id)}
                                aria-pressed={filter === f.id}
                            >
                                {f.label}
                            </Button>
                        ))}
                    </nav>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <InboxList
                        filter={filter}
                        selectedId={open}
                        onOpen={setOpen}
                        enabled={can('support.conversations.view')}
                    />
                </div>
            </section>

            <section className="min-h-0 overflow-hidden">
                {open
                    ? <Thread key={open} id={open} />
                    : <div className="grid h-full place-items-center p-6">
                          <p className="text-sm text-muted-foreground">Pick a conversation.</p>
                      </div>}
            </section>
        </div>
    );
}
