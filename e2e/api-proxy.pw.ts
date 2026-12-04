import { createServer } from 'node:http';
import { once } from 'node:events';
import { test, expect } from '@playwright/test';

test('the built console forwards cookies and query strings to its runtime API origin', async ({ page }) => {
    const upstream = createServer((req, res) => {
        res.writeHead(401, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'staff_mfa=fixture; HttpOnly; SameSite=Strict; Path=/',
        });
        res.end(JSON.stringify({ path: req.url, cookie: req.headers.cookie }));
    });
    upstream.listen(41219, '127.0.0.1');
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
