import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    reactStrictMode: true,

    async redirects() {
        return [{ source: '/admin/desk', destination: '/support', permanent: false }];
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
