import { expect, test } from '@playwright/test';

test('reader follows a failed request from Overview to its trace and correlated logs', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const now = new Date().toISOString(),
        trace = 'f'.repeat(32),
        request = '5d6215e4-7a61-48a3-8630-85c6e540ebfc';
    const row = {
        time: now,
        service: 'cheapestgo-api',
        environment: 'test',
        method: 'POST',
        endpoint: '/api/v2/hotels/search',
        status: 500,
        duration: 8,
        requestId: request,
        traceId: trace,
        event: 'api.request',
        severity: 'ERROR',
        category: 'backend',
        kind: 'Error',
    };
    const queried: string[] = [];
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url()),
            p = url.pathname;
        if (p.endsWith('/auth/me'))
            return route.fulfill({
                json: {
                    user: {
                        id: 'reader',
                        role: 'monitoring_reader',
                        permissions: ['monitoring.summary.view', 'monitoring.diagnostics.view'],
                    },
                },
            });
        if (p.endsWith('/overview'))
            return route.fulfill({
                json: {
                    end: Date.now(),
                    traffic: { available: true, data: { total: 1, succeeded: 0, failed: 1, observed: now } },
                    host: { available: true, data: {} },
                    alerts: { available: true, data: 0 },
                    suppliers: { available: true, data: [] },
                },
            });
        if (p.includes('/traces/')) return route.fulfill({ json: { retained: true, spans: [row] } });
        queried.push(url.search);
        return route.fulfill({ json: { rows: [row], total: 1, limited: false, end: Date.now() } });
    });
    await page.goto('/monitoring/overview');
    await page.getByRole('link', { name: 'Investigate server errors' }).click();
    await expect(page.getByRole('cell', { name: '500', exact: true })).toBeVisible();
    expect(queried.some((q) => q.includes('status=5xx'))).toBe(true);
    await page.getByRole('link', { name: 'View trace' }).first().click();
    await expect(page.getByRole('heading', { name: 'Request trace' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '/api/v2/hotels/search', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'View correlated logs' }).click();
    await expect(page).toHaveURL(/\/monitoring\/logs\?trace=/);
    await expect(page.getByRole('heading', { name: 'Logs', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'api.request', exact: true })).toBeVisible();
    expect(queried.some((q) => q.includes('trace=' + trace))).toBe(true);
});
