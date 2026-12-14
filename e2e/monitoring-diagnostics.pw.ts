import { expect, test } from '@playwright/test';

test('reader follows a failed request from Overview to its trace and correlated logs', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const end = Date.now() - 60_000,
        now = new Date(end).toISOString(),
        trace = 'f'.repeat(32),
        request = '5d6215e4-7a61-48a3-8630-85c6e540ebfc';
    const row = {
        time: now,
        service: 'cheapestgo-api',
        environment: 'test',
        method: 'POST',
        endpoint: '/api/v2/hotels/search',
        status: 429,
        duration: 8,
        requestId: request,
        traceId: trace,
        event: 'api.request',
        severity: 'ERROR',
        category: 'backend',
        kind: 'Error',
    };
    const queried: URL[] = [];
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
                    end,
                    traffic: { available: true, data: { total: 1, succeeded: 0, failed: 1, observed: now } },
                    host: { available: true, data: {} },
                    alerts: { available: true, data: 0 },
                    suppliers: { available: true, data: [] },
                },
            });
        if (p.includes('/traces/')) return route.fulfill({ json: { retained: true, spans: [row] } });
        queried.push(url);
        return route.fulfill({ json: { rows: [row], total: 1, limited: false, end: Number(url.searchParams.get('end')) || Date.now() } });
    });
    await page.goto('/monitoring/overview');
    await page.getByLabel('Request service').selectOption('cheapestgo-api');
    await page.getByLabel('Time range').selectOption('15m');
    await page.getByRole('link', { name: 'Investigate failed requests' }).click();
    await expect(page.getByRole('cell', { name: '429 · Too many requests', exact: true })).toBeVisible();
    expect(Object.fromEntries(queried.find((url) => url.pathname.endsWith('/apis'))!.searchParams)).toMatchObject({
        status: 'failed', range: '15m', service: 'cheapestgo-api', end: String(end),
    });
    const status = page.getByLabel('HTTP status');
    await expect(status).toHaveValue('failed');
    await status.fill('429');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect.poll(() => queried.some((url) =>
        url.searchParams.get('status') === '429' && url.searchParams.get('end') === String(end),
    )).toBe(true);
    await page.getByRole('link', { name: 'View trace' }).first().click();
    await expect(page.getByRole('heading', { name: 'Request trace' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/monitoring/traces/' + trace);
    await expect(page.getByRole('cell', { name: '/api/v2/hotels/search', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'View correlated logs' }).click();
    await expect(page).toHaveURL(/\/monitoring\/logs\?trace=/);
    await expect(page.getByRole('heading', { name: 'Logs', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'api.request', exact: true })).toBeVisible();
    expect(Object.fromEntries(queried.find((url) => url.pathname.endsWith('/logs'))!.searchParams)).toMatchObject({
        trace, range: '15m', service: 'all', end: String(end),
    });
    await page.getByLabel('Auto-refresh').selectOption('30000');
    await expect.poll(() => queried.some((url) =>
        url.pathname.endsWith('/logs') && url.searchParams.get('trace') === trace && !url.searchParams.has('end'),
    )).toBe(true);
});
