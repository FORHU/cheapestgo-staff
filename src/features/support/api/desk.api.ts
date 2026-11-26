import { http } from '@/shared/lib/http';
import { env } from '@/shared/lib/env';
import type {
    AgentConversation, InboxFilter, InboxRow, SupportAttachmentView, SupportMessageView,
} from '@/features/support/types';

/**
 * The Agent's side of the desk.
 *
 * Reading is open to every Agent, writing is limited to whoever holds the chat, and assigning
 * is an admin's alone. The API decides all three per action — nothing here is a permission
 * check, only a request.
 */

/** api-v2 names the field `sender`; the rest of the app reads `senderType`. Renamed once, here. */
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

export async function fetchInbox(filter: InboxFilter): Promise<InboxRow[]> {
    const res = await http.get<{ data: InboxRow[] }>(`/admin/support/conversations?filter=${filter}`);
    return res.data;
}

export async function fetchConversation(id: string): Promise<AgentConversation> {
    const res = await http.get<{ data: { conversation: AgentConversation['conversation']; messages: ApiMessage[]; canWrite: boolean } }>(
        `/admin/support/conversations/${id}`);
    return { ...res.data, messages: res.data.messages.map(toView) };
}

export async function reply(id: string, body: string, attachmentIds: string[] = []): Promise<SupportMessageView> {
    const res = await http.post<{ data: ApiMessage }>(
        `/admin/support/conversations/${id}/messages`,
        attachmentIds.length > 0 ? { body, attachmentIds } : { body },
    );
    return toView(res.data);
}

/** A chat is given to someone, never taken. */
export const assign        = (id: string, toAdminId: string) => http.post(`/admin/support/conversations/${id}/assign`, { toAdminId });
/** Back to the queue, never to a named colleague. */
export const returnToQueue = (id: string) => http.post(`/admin/support/conversations/${id}/return`);
export const resolve       = (id: string) => http.post(`/admin/support/conversations/${id}/resolve`);

/** Fetched through a route that re-checks entitlement, never a storage URL that outlives it. */
export const attachmentHref = (id: string) => `${env.NEXT_PUBLIC_API_URL}/admin/support/attachments/${id}`;

/**
 * The Agent's stream: every conversation, not one.
 *
 * An Agent watches a queue rather than a chat, and a message in a chat they are not looking
 * at is exactly the thing they need to be told about.
 */
export const openDeskStream = () =>
    new EventSource(`${env.NEXT_PUBLIC_API_URL}/admin/support/stream`, { withCredentials: true });
