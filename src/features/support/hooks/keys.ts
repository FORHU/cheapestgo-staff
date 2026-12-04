import type { InboxFilter } from '@/features/support/types';

/**
 * One place that spells the cache keys, because the stream invalidates keys it does not create.
 *
 * `useDeskStream` turns an event into `invalidateQueries({ queryKey: ... })`, and a key written
 * out by hand in two files is a key that eventually differs by one character — at which point
 * the screen simply stops updating and nothing errors.
 */
export const deskKeys = {
    all:          ['desk'] as const,
    staff:        ['desk', 'staff'] as const,
    inbox:        () => [...deskKeys.all, 'inbox'] as const,
    inboxFilter:  (filter: InboxFilter) => [...deskKeys.inbox(), filter] as const,
    conversations: () => [...deskKeys.all, 'conversation'] as const,
    conversation: (id: string) => [...deskKeys.conversations(), id] as const,
    notes:        (id: string) => [...deskKeys.all, 'notes', id] as const,
};
