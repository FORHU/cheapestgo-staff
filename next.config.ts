import type { NextConfig } from 'next';

/**
 * The API is same-origin on the Support Host.
 *
 * `__Host-access_token` is `sameSite: 'strict'`, so a browser will not attach it to a request
 * at another origin — a desk calling `api.cheapestgo.com` directly would be anonymous and
 * every read would 401. Proxying `/api/v2` under this host keeps the strict cookie and costs
 * one hop.
 *
 * `API_ORIGIN` is read at request time and is NOT `NEXT_PUBLIC_`: it names an internal
 * address that has no business in the browser bundle.
 */
const apiOrigin = (process.env.API_ORIGIN ?? 'http://localhost:4000/api/v2').replace(/\/$/, '');

const nextConfig: NextConfig = {
    reactStrictMode: true,

    async rewrites() {
        return [{ source: '/api/v2/:path*', destination: `${apiOrigin}/:path*` }];
    },

    /**
     * This console is reachable by Agents, not by crawlers, and never inside a frame.
     * Carried here rather than in middleware so a static asset answer gets them too.
     */
    async headers() {
        return [{
            source: '/:path*',
            headers: [
                { key: 'X-Robots-Tag',           value: 'noindex, nofollow' },
                { key: 'X-Frame-Options',        value: 'DENY' },
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'Referrer-Policy',        value: 'same-origin' },
            ],
        }];
    },
};

export default nextConfig;
