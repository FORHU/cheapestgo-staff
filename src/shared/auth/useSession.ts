'use client';

import { useQuery } from '@tanstack/react-query';

import { http } from '@/shared/lib/http';
import { holds, permissionsFor, type Permission } from '@/shared/auth/permissions';

interface StaffUser {
    id:       string;
    email:    string;
    fullName: string | null;
    /**
     * Read from `/auth/me`, which reads the database — never from the session token.
     *
     * The token carries `user | admin` and predates `support_agent` existing, so an Agent's
     * token says `user`. Deciding anything from it would lock every Agent out of a console
     * built for them.
     */
    role:     string | null;
}

/**
 * Who is signed in, and what the console should therefore draw.
 *
 * One query, cached for the session: every screen asks this, and asking the server on each
 * mount would put a round trip in front of every navigation. Five minutes is long enough to
 * be invisible and short enough that a permission revoked mid-shift takes effect on the next
 * screen rather than at the next sign-in — and the API refuses the action either way.
 */
export function useSession() {
    const query = useQuery({
        queryKey: ['session'],
        queryFn:  () => http.get<{ user: StaffUser }>('/auth/me').then(r => r.user),
        staleTime: 5 * 60_000,
        retry: false,   // a 401 is an answer, not a failure to retry
    });

    const granted = permissionsFor(query.data?.role);

    return {
        user:    query.data ?? null,
        loading: query.isPending,
        /** True only when it is known to be true: while loading, nothing is drawn. */
        can:     (permission: Permission) => holds(granted, permission),
        granted,
    };
}
