'use client';

import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';

import { http } from '@/shared/lib/http';
import { holds, resolvePermissions, type Permission } from '@/shared/auth/permissions';
import { isExpiredSession } from '@/shared/auth/sessionRedirect';

interface StaffUser {
    id:       string;
    email:    string;
    fullName: string | null;
    role:     string | null;
    /**
     * What the API says this role may do (#107), read the same way `role` is: fresh from the
     * database on every call. Optional only so a response from before this field existed
     * doesn't break the type — `resolvePermissions` is what actually falls back for that case.
     */
    permissions?: readonly string[];
}

/** All consumers on a screen share one check of the current account and its grants. */
function useScreenSession() {
    const router = useRouter();
    const pathname = usePathname();

    const query = useQuery({
        queryKey: ['session', pathname],
        queryFn:  ({ signal }) => http.get<{ user: StaffUser }>('/auth/me', signal, 'no-store').then(r => r.user),
        staleTime: 0,
        gcTime: 0,
        retry: false,   // a 401 is an answer, not a failure to retry
    });

    const shouldSignOut = isExpiredSession(query.error, pathname);

    useEffect(() => {
        if (shouldSignOut) router.replace('/login');
    }, [shouldSignOut, router]);

    const user = query.isSuccess && !query.isFetching ? query.data : null;
    const granted = resolvePermissions(user?.permissions, user?.role);

    return {
        user,
        /**
         * True while unresolved, and also once an expired session is confirmed and on its way
         * out — a page must not draw its own body, nor a permission refusal, in the one tick
         * before that redirect lands. Already how every caller gates rendering, so nothing
         * reading this needed to change for the redirect to also cover it.
         */
        loading: query.isPending || query.isFetching || shouldSignOut,
        /** True only when it is known to be true: while loading, nothing is drawn. */
        can:     (permission: Permission) => holds(granted, permission),
        granted,
    };
}

const SessionContext = createContext<ReturnType<typeof useScreenSession> | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
    const session = useScreenSession();
    return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession() {
    const session = useContext(SessionContext);
    if (!session) throw new Error('Staff screens require a SessionProvider');
    return session;
}
