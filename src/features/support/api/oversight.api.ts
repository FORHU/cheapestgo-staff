import { http } from '@/shared/lib/http';
import type { AgentConversation, InboxFilter, InboxRow, SupportAttachmentView, SupportMessageView } from '@/features/support/types';

/**
 * Reading support work, for reference.
 *
 * There is no `reply`, no `assign`, no `resolve` here, and that absence is the design: this
 * console looks, the support console answers. Two places that can both move a conversation is
 * two places a customer can be answered twice.
 *
 * The API refuses the writes anyway — this is not the enforcement. It is the shape of the
 * client making the intent obvious to whoever reads it next.
 */

interface ApiMessage {
    id: string; sender: string; body: string; notice: string | null; createdAt: string;
    translatedBody: string | null;
    translatedLang: string | null;
    translationStatus: 'pending' | 'translated' | 'untranslated' | null;
    attachments: SupportAttachmentView[];
}

const toView = (m: ApiMessage): SupportMessageView => ({
    id: m.id, senderType: m.sender, body: m.body, noticeCode: m.notice,
    translatedBody: m.translatedBody, translatedLang: m.translatedLang,
    translationStatus: m.translationStatus, createdAt: m.createdAt,
    attachments: m.attachments ?? [],
});

export async function fetchConversations(filter: InboxFilter): Promise<InboxRow[]> {
    const res = await http.get<{ data: InboxRow[] }>(`/admin/support/conversations?filter=${filter}`);
    return res.data;
}

export async function fetchConversation(id: string): Promise<AgentConversation> {
    const res = await http.get<{ data: { conversation: AgentConversation['conversation']; messages: ApiMessage[]; canWrite: boolean } }>(
        `/admin/support/conversations/${id}`);
    return { ...res.data, messages: res.data.messages.map(toView) };
}
