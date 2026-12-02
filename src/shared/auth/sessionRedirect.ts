/**
 * Whether a failed `/auth/me` means the cookie no longer identifies anyone, rather than a real,
 * signed-in person the API says may not do something — the two read identically as "an error"
 * but belong at different places: a 401 at the sign-in page, a 403 wherever "no staff
 * permissions" is drawn today.
 *
 * Checked by shape rather than `instanceof ApiError`: a network failure or a timeout rejects
 * with whatever `fetch` itself throws, never that class, so the only response-shaped signal
 * worth trusting is a numeric `status` — and a bare shape check is what lets this file, and its
 * test, stay free of `shared/lib/http.ts`'s own import of `shared/lib/env.ts`, which nothing in
 * this project's plain-Vitest setup (no path-alias resolution, no DOM) can load today.
 */
function hasStatus(error: unknown): error is { status: number } {
    return typeof error === 'object' && error !== null
        && 'status' in error && typeof (error as { status: unknown }).status === 'number';
}

export function isExpiredSession(error: unknown, pathname: string): boolean {
    return hasStatus(error) && error.status === 401 && pathname !== '/login';
}
