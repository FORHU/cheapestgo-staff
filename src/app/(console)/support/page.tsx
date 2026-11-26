import type { Metadata } from 'next';

import { ConversationList } from '@/features/support/components/ConversationList';

export const metadata: Metadata = { title: 'Support' };

export default function SupportPage() {
    return (
        <div className="space-y-6 p-8">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold">Support</h1>
                <p className="text-sm text-muted-foreground">
                    Conversations, read-only. Answering happens on the support host.
                </p>
            </header>
            <ConversationList />
        </div>
    );
}
