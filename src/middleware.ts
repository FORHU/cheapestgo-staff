import { NextResponse, type NextRequest } from 'next/server';

/**
 * The door.
 *
 * Two cookie names, because api-v2 issues `__Host-access_token` wherever the cookie is
 * `Secure` and plain `access_token` where it cannot be — which is local development over
 * http, since the `__Host-` prefix is refused without TLS. Checking only the prefixed name
 * would make every local session look signed out.
 *
 * This checks *presence*, not validity. It decides who is sent to the sign-in page; the API
 * decides what anyone may actually do, per action. A middleware that tried to verify the
 * token would be a second opinion about authority, and the two would eventually disagree.
 */
const SESSION_COOKIES = ['__Host-access_token', 'access_token'] as const;

/** Reachable without a session. Everything else is behind it. */
const PUBLIC_PATHS = ['/login', '/accept-invitation'];

export function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl;

    // The image receives its upstream at startup. next.config rewrites would freeze it at build time.
    // Keep auth and MFA cookies on the console origin and forward API responses, including 401s.
    if (pathname === '/api/v2' || pathname.startsWith('/api/v2/')) {
        // Shared records stay on the primary. Live readings and brand configuration belong to each API.
        const airangGo = req.method === 'GET' && req.nextUrl.searchParams.get('brand') === 'AirangGo' &&
            pathname !== '/api/v2/admin/monitoring/incidents/history' &&
            /^\/api\/v2\/admin\/(?:monitoring\/|operations\/(?:communication|settings|suppliers|duffel|travelgatex)$|bookings\/flight_bookings\/[^/]+\/duffel-order$)/.test(pathname);
        if (airangGo && !process.env.AIRANGGO_API_ORIGIN) {
            return NextResponse.json({ error: 'BRAND_SOURCE_UNAVAILABLE', message: 'The AirangGo API is unavailable in this environment.' },
                { status: 503, headers: { 'Cache-Control': 'no-store' } });
        }
        const origin = airangGo ? process.env.AIRANGGO_API_ORIGIN : process.env.API_ORIGIN;
        const target = new URL(origin ?? 'http://localhost:4000/api/v2');
        target.pathname = target.pathname.replace(/\/$/, '') + pathname.slice('/api/v2'.length);
        target.search = req.nextUrl.search;
        return NextResponse.rewrite(target);
    }

    if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
        return NextResponse.next();
    }

    const signedIn = SESSION_COOKIES.some((name) => req.cookies.has(name));
    if (signedIn) return NextResponse.next();

    // Where they were going, so the sign-in can put them back there rather than at the inbox.
    const login = new URL('/login', req.url);
    if (pathname !== '/') login.searchParams.set('next', pathname + req.nextUrl.search);
    return NextResponse.redirect(login);
}

export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
