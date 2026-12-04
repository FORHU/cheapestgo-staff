'use client';

import { useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { useSession } from '@/shared/auth/useSession';
import { Button } from '@/shared/components/ui/button';
import { departments, type EscalationStatus } from '@/features/support/api/escalations';
import { useDepartmentQueue, useHandleEscalation } from '@/features/support/hooks/escalations';
import { EscalationDetails } from '@/features/support/components/Escalations';
import { Thread } from '@/features/support/components/Thread';

export default function EscalationsPage() {
    const { can, loading } = useSession();
    if (loading) return null;
    if (!can('support.escalations.receive')) return <div className="console-page"><h1 className="page-title">Escalations</h1>
        <p>Your account does not receive department escalations.</p></div>;
    return <DepartmentInbox />;
}

function DepartmentInbox() {
    const [status, setStatus] = useState<EscalationStatus>('open');
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<string | null>(null);
    const queue = useDepartmentQueue(status, page);
    const handle = useHandleEscalation();
    if (selected) return <section className="console-page flex h-full min-h-0 flex-col">
        <Button size="sm" variant="outline" className="w-fit" onClick={() => setSelected(null)}><ArrowLeft />Back to escalations</Button>
        <div className="surface flex min-h-0 flex-1 flex-col pt-2"><Thread key={selected} id={selected} /></div>
    </section>;
    return <section className="console-page">
        <header><h1 className="page-title">Escalations</h1>
            {queue.data && <p className="mt-1 text-sm text-muted-foreground">{departments[queue.data.department]} queue</p>}
        </header>
        <div className="surface">
            <div role="group" aria-label="Escalation status" className="flex gap-1 border-b p-2">
                {(['open', 'handled'] as const).map(s => <Button key={s} size="sm" variant={status === s ? 'secondary' : 'ghost'}
                    aria-pressed={s === status} onClick={() => { setStatus(s); setPage(1); handle.reset(); }}>{s === 'open' ? 'Open' : 'Handled'}</Button>)}
            </div>
            {queue.isPending && <p className="p-5 text-sm" role="status">Loading escalations…</p>}
            {queue.isError && <p role="alert" className="p-5 text-sm">Could not load your queue. <Button size="sm" variant="outline" onClick={() => queue.refetch()}>Retry</Button></p>}
            {queue.isSuccess && (queue.data.items.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No {status} escalations on this page.</p>
                : <ol aria-label="Department escalations" className="divide-y">{queue.data.items.map(item => <li key={item.id} className="p-4 text-sm sm:px-5">
                    <h2 className="mb-1 font-mono text-sm font-semibold">{item.reference}</h2>
                    <EscalationDetails item={item} />
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setSelected(item.conversationId)}>View conversation</Button>
                        {item.status === 'open' && <Button size="sm" disabled={handle.isPending} onClick={() => handle.mutate(item.id)}>
                            <Check />{handle.isPending && handle.variables === item.id ? 'Saving…' : 'Mark handled'}</Button>}
                    </div>
                    {handle.isError && handle.variables === item.id && <p role="alert" className="mt-2 text-xs text-destructive">Could not mark this escalation handled. Try again.</p>}
                </li>)}</ol>)}
            {(page > 1 || queue.data?.hasMore) && <div className="flex items-center justify-between gap-2 border-t p-3">
                <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="text-xs">Page {page}</span>
                <Button size="sm" variant="outline" disabled={!queue.data?.hasMore} onClick={() => setPage(page + 1)}>Next</Button>
            </div>}
        </div>
    </section>;
}
