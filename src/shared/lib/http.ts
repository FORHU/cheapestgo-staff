import { correlatedError } from './client-monitoring';
import { env } from '@/shared/lib/env';
import { scopedRead } from './brandScope';
import { isAirangGoRead, STAFF_API_PREFIX } from './instanceApi';

/**
 * Every call carries the session cookie through the same-origin API proxy.
 *
 * `credentials: 'include'` is stated rather than relied upon: the default is `same-origin`,
 * which happens to be correct here, and would silently stop being correct the day someone
 * points `NEXT_PUBLIC_API_URL` at another host.
 */
export class ApiError extends Error {
    constructor(readonly status: number, message: string, readonly code?: string) {
        super(message);
        this.name = 'ApiError';
    }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const [pathname, search] = path.split('?');
    const throughStaff = (init?.method ?? 'GET') === 'GET' && isAirangGoRead(pathname, new URLSearchParams(search));
    const base = throughStaff ? STAFF_API_PREFIX : env.NEXT_PUBLIC_API_URL;
    const res = await fetch(base + path, {
        ...init,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });

    const body = await res.json().catch(() => null) as { message?: string; error?: string } | null;
    if (!res.ok) {
        throw correlatedError(new ApiError(res.status, body?.message ?? `Request failed (${res.status})`, body?.error), res);
    }
    return body as T;
}

export const http = {
    patch: <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
    put: <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
    get:  <T>(path: string, signal?: AbortSignal, cache?: RequestCache) => request<T>(scopedRead(path), { signal, cache }),
    post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
    delete: (path: string) => request<void>(path, { method: 'DELETE' }),
};
