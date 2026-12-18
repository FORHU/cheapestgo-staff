/**
 * What the desk reads, as api-v2 sends it.
 *
 * Field names match `cheapestgo-app-v2/src/features/support/types.ts` on purpose. The widget
 * the customer uses and this console read the same conversations, and a field renamed on one
 * side is a bug that only shows up on the other.
 */

export interface SupportConversationView {
    id:        string;
    /** The Chat Reference a customer quotes when they write in about the chat itself. */
    reference: string;
    status:    string;
    locale:    string;
    createdAt: string;
    updatedAt: string;
}

/**
 * Who wrote a turn.
 *
 * Modelled as a union with a `string` escape hatch rather than a closed enum, because the
 * server decides this and will grow a non-human sender before this console is rebuilt for it.
 * An unknown value must render as *something* — an unattributed turn is recoverable, a thread
 * that throws is not.
 *
 * `assistant` is declared and never sent today. It exists so that the day an AI answers first,
 * the thread already has a shape for it: a turn nobody on the team typed, which an Agent
 * inheriting the conversation has to be able to see and correct. Retrofitting that into a
 * rendered thread later is the expensive version of this.
 */
export type SenderType = 'customer' | 'agent' | 'system' | 'assistant' | (string & {});

/** Senders that are not a person on our side. An Agent is answerable for the rest. */
export const NON_HUMAN_SENDERS: readonly SenderType[] = ['system', 'assistant'];

export interface SupportAttachmentView {
    id:             string;
    fileName:       string;
    contentType:    string;
    sizeBytes:      number;
    uploadedByType: 'guest' | 'agent';
    /** The bytes are past their retention window. The transcript still shows the file was sent. */
    bytesDeleted:   boolean;
}

export interface SupportMessageView {
    id:         string;
    senderType: SenderType;
    body:       string;
    noticeCode: string | null;
    /** The stored rendering beside the author's words, never recomputed on read. */
    translatedBody:    string | null;
    translatedLang:    string | null;
    translationStatus: 'pending' | 'translated' | 'untranslated' | null;
    needsEnglishTranslation?: boolean;
    createdAt:  string;
    attachments?: SupportAttachmentView[];
}

export type InboxFilter = 'unassigned' | 'mine' | 'assigned' | 'resolved';

export interface DeskConversation extends SupportConversationView {
    waitingOn?: string;
    nextUpdateAt?: string | null;
    assignedAdminId: string | null;
    assignedAdminName?: string | null;
}

export interface DeskStaff {
    id: string;
    name: string;
}

export interface InboxRow extends DeskConversation {
    /**
     * Ordered by the server, by proximity to travel. Never re-sorted here — a desk that
     * re-sorts is a second opinion about urgency, and the two will disagree.
     */
    urgency:         string;
    customerEmail:   string | null;
    messageCount:    number;
}

export interface AgentConversation {
    conversation: DeskConversation;
    messages:     SupportMessageView[];
    /** False when the chat belongs to someone else: the Agent may read it, not answer it. */
    canWrite:     boolean;
}

export interface InternalNote {
    id: string;
    authorName: string | null;
    body: string;
    createdAt: string;
}

/** What the stream says. Ids only, by design — see `useDeskStream`. */
export interface SupportEvent {
    conversationId: string;
    messageId:      string | null;
}
