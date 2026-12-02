'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';

import { http } from '@/shared/lib/http';
import { holds, resolvePermissions, type Permission } from '@/shared/auth/permissions';
import { isExpiredSession } from '@/shared/auth/sessionRedirect';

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
    /**
     * What the API says this role may do (#107), read the same way `role` is: fresh from the
     * database on every call. Optional only so a response from before this field existed
     * doesn't break the type — `resolvePermissions` is what actually falls back for that case.
     */
    permissions?: readonly string[];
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
    const router = useRouter();
    const pathname = usePathname();

    const query = useQuery({
        queryKey: ['session'],
        queryFn:  () => http.get<{ user: StaffUser }>('/auth/me').then(r => r.user),
        staleTime: 5 * 60_000,
        retry: false,   // a 401 is an answer, not a failure to retry
    });

    const shouldSignOut = isExpiredSession(query.error, pathname);

    useEffect(() => {
        if (shouldSignOut) router.replace('/login');
    }, [shouldSignOut, router]);

    const granted = resolvePermissions(query.data?.permissions, query.data?.role);

    return {
        user:    query.data ?? null,
        /**
         * True while unresolved, and also once an expired session is confirmed and on its way
         * out — a page must not draw its own body, nor a permission refusal, in the one tick
         * before that redirect lands. Already how every caller gates rendering, so nothing
         * reading this needed to change for the redirect to also cover it.
         */
        loading: query.isPending || shouldSignOut,
        /** True only when it is known to be true: while loading, nothing is drawn. */
        can:     (permission: Permission) => holds(granted, permission),
        granted,
    };
}
