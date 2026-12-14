import { http } from '@/shared/lib/http';
import { env } from '@/shared/lib/env';
import type {
    AgentConversation, DeskStaff, InboxFilter, InboxRow, InternalNote, SupportAttachmentView, SupportMessageView,
} from '@/features/support/types';

/**
 * The Agent's side of the desk.
 *
 * The API checks the assignment grant for both the roster and the handoff.
 */

/** api-v2 names the field `sender`; the rest of the app reads `senderType`. Renamed once, here. */
interface ApiMessage {
    id: string; sender: string; body: string; notice: string | null; createdAt: string;
    translatedBody: string | null;
    translatedLang: string | null;
    translationStatus: 'pending' | 'translated' | 'untranslated' | null;
    needsEnglishTranslation?: boolean;
    attachments: SupportAttachmentView[];
}

const toView = (m: ApiMessage): SupportMessageView => ({
    id: m.id, senderType: m.sender, body: m.body, noticeCode: m.notice,
    translatedBody: m.translatedBody, translatedLang: m.translatedLang,
    translationStatus: m.translationStatus, createdAt: m.createdAt,
    needsEnglishTranslation: m.needsEnglishTranslation,
    attachments: m.attachments ?? [],
});

export async function retryCustomerTranslation(conversationId: string, messageId: string) {
    await http.post(`/admin/support/conversations/${conversationId}/messages/${messageId}/translation`);
}

export async function fetchInbox(filter: InboxFilter, signal?: AbortSignal): Promise<InboxRow[]> {
    const res = await http.get<{ data: InboxRow[] }>(`/admin/support/conversations?filter=${filter}`, signal);
    return res.data;
}

export async function fetchConversation(id: string, signal?: AbortSignal): Promise<AgentConversation> {
    const res = await http.get<{ data: { conversation: AgentConversation['conversation']; messages: ApiMessage[]; canWrite: boolean } }>(
        `/admin/support/conversations/${id}`, signal);
    return { ...res.data, messages: res.data.messages.map(toView) };
}

export async function fetchInternalNotes(id: string, signal: AbortSignal): Promise<InternalNote[]> {
    const res = await http.get<{ data: { notes: InternalNote[] } }>(`/admin/support/conversations/${id}/notes`, signal);
    return res.data.notes;
}

export function addInternalNote(id: string, body: string) {
    return http.post(`/admin/support/conversations/${id}/notes`, { body });
}

export async function reply(id: string, body: string, attachmentIds: string[] = []): Promise<SupportMessageView> {
    const res = await http.post<{ data: ApiMessage }>(
        `/admin/support/conversations/${id}/messages`,
        attachmentIds.length > 0 ? { body, attachmentIds } : { body },
    );
    return toView(res.data);
}

/** XHR exposes upload progress while the browser streams the multipart body. */
export function uploadAgentAttachment(
    conversationId: string, file: File, signal: AbortSignal, onProgress: (percent: number) => void,
): Promise<string> {
    return new Promise((resolve, reject) => {
        signal.throwIfAborted();
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${env.NEXT_PUBLIC_API_URL}/admin/support/conversations/${conversationId}/attachments`);
        xhr.withCredentials = true;
        xhr.responseType = 'json';
        xhr.upload.onprogress = event => {
            if (event.lengthComputable) onProgress(Math.round(100 * event.loaded / event.total));
        };
        xhr.onload = () => {
            const id = xhr.response?.data?.id;
            if (xhr.status >= 200 && xhr.status < 300 && typeof id === 'string' && id.length > 0) resolve(id);
            else reject(new Error(xhr.response?.message || 'Upload failed. Try again.'));
        };
        xhr.onerror = () => reject(new Error('Connection interrupted. Try again.'));
        xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
        const abort = () => xhr.abort();
        signal.addEventListener('abort', abort, { once: true });
        xhr.onloadend = () => signal.removeEventListener('abort', abort);
        const data = new FormData();
        data.append('file', file);
        xhr.send(data);
    });
}

export async function fetchDeskStaff(signal?: AbortSignal): Promise<DeskStaff[]> {
    const res = await http.get<{ data: { agents: DeskStaff[] } }>('/admin/support/agents', signal);
    return res.data.agents;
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
