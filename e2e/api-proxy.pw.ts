import { createServer } from 'node:http';
import { once } from 'node:events';
import { test, expect } from '@playwright/test';

test('reads live requests from both v2 APIs while keeping shared bookings on the primary @two-brands', async ({ page, baseURL }) => {
    test.skip(!process.env.AIRANGGO_API_ORIGIN, 'Needs two configured API origins');
    const received: string[] = [];
    const sources = ['CheapestGo', 'AirangGo'].map((brand, i) => {
        const server = createServer((req, res) => {
            const url = new URL(req.url!, 'http://localhost');
            received.push(brand + ' ' + url.pathname);
            res.setHeader('Content-Type', 'application/json');
            if (brand === 'AirangGo' && !req.headers.cookie?.includes('access_token=fixture')) {
                res.statusCode = 401;
                return res.end('{}');
            }
            if (url.pathname.endsWith('/incidents/history')) return res.end(JSON.stringify({ rows: [], total: 0 }));
            const requestedBrand = url.searchParams.get('brand');
            if (url.pathname.includes('/monitoring/') && requestedBrand && requestedBrand !== brand) {
                res.statusCode = 503;
                return res.end(JSON.stringify({ error: 'BRAND_SOURCE_UNAVAILABLE' }));
            }
            if (url.pathname.endsWith('/auth/me')) return res.end(JSON.stringify({ user: {
                id: 'tester', role: 'staff', permissions: ['monitoring.diagnostics.view', 'monitoring.summary.view',
                    'monitoring.incidents.manage', 'bookings.view'],
            } }));
            if (url.pathname.endsWith('/monitoring/overview')) return res.end(JSON.stringify({
                end: Date.now(), traffic: { available: true, data: null }, host: { available: true, data: {} },
                alerts: { available: true, data: 0 }, suppliers: { available: true, data: [] },
            }));
            if (url.pathname.endsWith('/monitoring/integrations')) return res.end(JSON.stringify({
                rows: [], statusAvailable: true, alertsAvailable: true,
            }));
            if (url.pathname.endsWith('/monitoring/incidents')) return res.end(JSON.stringify({ rows: [] }));
            if (url.pathname.endsWith('/monitoring/apis')) return res.end(JSON.stringify({ end: Date.now(), total: 1,
                rows: [{ time: '2026-12-14T08:00:00Z', method: 'GET', endpoint: '/api/v2/' + brand, status: 200, duration: 10 }] }));
            if (url.pathname.endsWith('/bookings')) return res.end(JSON.stringify({ total: 0, bookings: [], page: 1, totalPages: 0 }));
            res.end('{}');
        });
        server.listen(31219 + i, '127.0.0.1');
        return server;
    });
    try {
        await Promise.all(sources.map(s => once(s, 'listening')));
        // The staff host sends its public /api/v2 location straight to the primary API.
        await page.route(url => url.pathname.startsWith('/api/v2/'), async route => {
            const url = new URL(route.request().url());
            const upstream = 'http://127.0.0.1:31219' + url.pathname.replace('/api/v2/', '/upstream/') + url.search;
            try {
                const response = await route.fetch({ url: upstream });
                await route.fulfill({ response });
            } catch (error) {
                // Playwright disposes a fetched response when the page navigates. A background
                // request still in flight when the test moves to the next page has nobody waiting
                // for it, so only that case is ignored; the assertions still need every answer.
                if (!/disposed|has been closed/.test(String(error))) throw error;
            }
        });
        await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
        await page.goto('/monitoring/apis');
        await expect(page.getByRole('region', { name: 'CheapestGo', exact: true })).toContainText('/api/v2/CheapestGo');
        await expect(page.getByRole('region', { name: 'AirangGo', exact: true })).toContainText('/api/v2/AirangGo');
        await page.getByRole('combobox', { name: 'Brand', exact: true }).selectOption('AirangGo');
        await expect(page.getByRole('table')).toContainText('/api/v2/AirangGo');
        await expect(page.getByText('/api/v2/CheapestGo', { exact: true })).toHaveCount(0);
        await page.goto('/monitoring/overview');
        await expect(page.getByText('Insufficient observations', { exact: true })).toBeVisible();
        await page.goto('/monitoring/integrations');
        await expect(page.getByText('No observations in this time range.', { exact: true })).toBeVisible();
        expect(received).toContain('AirangGo /upstream/admin/monitoring/overview');
        expect(received).toContain('AirangGo /upstream/admin/monitoring/integrations');
        expect(received).toContain('AirangGo /upstream/admin/monitoring/incidents');
        expect(received).toContain('CheapestGo /upstream/admin/monitoring/incidents/history');
        expect(received).not.toContain('AirangGo /upstream/admin/monitoring/incidents/history');
        await page.goto('/bookings');
        await expect.poll(() => received.includes('CheapestGo /upstream/admin/bookings')).toBe(true);
        expect(received).not.toContain('AirangGo /upstream/admin/bookings');
    } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        for (const server of sources) { server.closeAllConnections(); server.close(); }
    }
});

test('the built console forwards cookies and query strings to its runtime API origin', async ({ page }) => {
    const upstream = createServer((req, res) => {
        res.writeHead(401, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'staff_mfa=fixture; HttpOnly; SameSite=Strict; Path=/',
        });
        res.end(JSON.stringify({ path: req.url, cookie: req.headers.cookie }));
    });
    upstream.listen(31219, '127.0.0.1');
    try {
        await once(upstream, 'listening');
        const response = await page.request.get('/api/v2/auth/me?check=1', {
            headers: { Cookie: 'access_token=fixture' },
        });
        expect(response.status()).toBe(401);
        expect(await response.json()).toEqual({ path: '/upstream/auth/me?check=1', cookie: 'access_token=fixture' });
        expect(await page.context().cookies()).toContainEqual(expect.objectContaining({ name: 'staff_mfa', httpOnly: true }));
    } finally {
        upstream.closeAllConnections();
        upstream.close();
    }
});

test('a missing AirangGo source is reported explicitly', async ({ request }) => {
    test.skip(!!process.env.AIRANGGO_API_ORIGIN, 'Needs an unconfigured peer');
    const response = await request.get('/staff/api/v2/admin/monitoring/overview?brand=AirangGo');
    expect(response.status()).toBe(503);
    expect(await response.json()).toMatchObject({ error: 'BRAND_SOURCE_UNAVAILABLE' });
});
