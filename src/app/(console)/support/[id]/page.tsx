import { ReadOnlyThread } from '@/features/support/components/ReadOnlyThread';

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <div className="p-8"><ReadOnlyThread id={id} /></div>;
}
