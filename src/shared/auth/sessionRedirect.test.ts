import { describe, it, expect } from 'vitest';

import { isExpiredSession } from './sessionRedirect';

/**
 * `useSession` itself renders a hook — `useQuery`, `useRouter`, `usePathname` — and this
 * project has no React hook-testing harness installed to mount it with. `isExpiredSession` is
 * the whole decision the hook's redirect effect acts on, pulled out so it can be tested
 * directly: given what `/auth/me` failed with and where the browser already is, should this
 * session be sent to sign in.
 *
 * `ApiError` itself is not imported here on purpose — it drags in `shared/lib/env.ts` through
 * an `@/` alias this project's plain-Vitest setup cannot resolve. A plain object with the same
 * `status` shape `http.ts` actually throws is what the function is written to recognise anyway.
 */
describe('isExpiredSession', () => {
    it('is false for a valid session — no error at all', () => {
        expect(isExpiredSession(undefined, '/bookings')).toBe(false);
    });

    it('is true for an expired or invalid session — a 401 from /auth/me', () => {
        expect(isExpiredSession({ status: 401 }, '/bookings')).toBe(true);
    });

    it('is false for a signed-in account that simply lacks permissions — a 403', () => {
        expect(isExpiredSession({ status: 403 }, '/bookings')).toBe(false);
    });

    it('is false for a network or server failure, not just an authorization one', () => {
        expect(isExpiredSession(new TypeError('Failed to fetch'), '/bookings')).toBe(false);
        expect(isExpiredSession({ status: 500 }, '/bookings')).toBe(false);
    });

    it('is false on /login even with a 401, so the redirect it drives cannot loop', () => {
        expect(isExpiredSession({ status: 401 }, '/login')).toBe(false);
    });
});
