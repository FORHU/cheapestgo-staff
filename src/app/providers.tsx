'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

/**
 * One client for the console.
 *
 * Built in state rather than at module scope: a module-level client is shared between requests
 * on the server, which on a console means one Agent's inbox could be served to another.
 *
 * `refetchOnWindowFocus` is off because the stream already says when something changed, and an
 * Agent tabbing between a booking and the desk would otherwise refetch constantly for nothing.
 * `retry: 1` because a 401 here means the session went, and retrying it three times only
 * delays the redirect to sign in.
 */
export function Providers({ children }: { children: React.ReactNode }) {
    const [client] = useState(() => new QueryClient({
        defaultOptions: {
            queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 60_000 },
            mutations: { retry: 0 },
        },
    }));

    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
