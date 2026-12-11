import { expect, test } from '@playwright/test';

test('standalone monitoring shows retained requests, their API spans, and the real coverage boundary', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const now = new Date().toISOString(),
        trace = '2'.repeat(32),
        end = Date.now();
    const local = {
        brand: 'AirangGo',
        capacity: 1000,
        started: now,
        since: now,
        partial: true,
        serviceObserved: true,
    };
    const row = {
        event: 'api.request',
        time: now,
        endpoint: '/api/v2/flights/search',
        status: 503,
        method: 'POST',
        duration: 220,
        traceId: trace,
    };
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/auth/me'))
            return route.fulfill({
                json: {
                    user: {
                        id: 'reader',
                        role: 'monitoring_reader',
                        permissions: [
                            'monitoring.summary.view',
                            'monitoring.diagnostics.view',
                            'monitoring.rules.manage',
                            'monitoring.incidents.manage',
                        ],
                    },
                },
            });
        if (url.pathname.endsWith('/overview'))
            return route.fulfill({
                json: {
                    end,
                    local: {
                        ...local,
                        serviceObserved: url.searchParams.get('service') !== 'airanggo-web',
                    },
                    databaseReadyNow: true,
                    process: { uptimeSeconds: 120, rssMiB: 65 },
                    traffic: {
                        available: true,
                        data: {
                            total: 5,
                            succeeded: 4,
                            failed: 1,
                            errorRate: 20,
                            observed: now,
                        },
                    },
                    suppliers: {
                        available: true,
                        data: [{ provider: 'duffel', state: 'Available' }],
                    },
                    host: { available: false, data: null },
                    alerts: { available: true, data: 0 },
                },
            });
        if (url.pathname.endsWith('/' + trace)) return route.fulfill({ json: { local, retained: true, spans: [row] } });
        if (url.pathname.endsWith('/rules') || url.pathname.endsWith('/incidents'))
            return route.fulfill({
                json: {
                    local,
                    rows: [
                        {
                            name: 'Database readiness',
                            state: 'Active',
                            severity: 'Critical',
                            time: now,
                        },
                    ],
                },
            });
        return route.fulfill({
            json: { local, end, total: 1, rows: [row], limited: false },
        });
    });
    await page.goto('/monitoring/overview');
    await expect(page.getByText('API responding · database ready')).toBeVisible();
    await expect(page.getByText('Process memory · 65 MiB')).toBeVisible();
    await page.getByLabel('Request service').selectOption('airanggo-web');
    await expect(page.getByText('Request traffic is outside local coverage for this service.')).toBeVisible();
    await page.getByLabel('Request service').selectOption('all');
    await page.getByRole('link', { name: 'Investigate failed requests' }).click();
    await expect(page.getByRole('cell', { name: '503', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'View trace' }).first().click();
    await expect(page.getByText('The span covers the request handled by this API instance.')).toBeVisible();
    await page.getByRole('link', { name: 'View correlated logs' }).click();
    await expect(page.getByRole('cell', { name: 'api.request', exact: true })).toBeVisible();
    for (const section of ['incidents', 'rules']) {
        await page.goto('/monitoring/' + section);
        await expect(page.getByRole('cell', { name: 'Database readiness' })).toBeVisible();
        await expect(page.getByRole('cell', { name: 'Active', exact: true })).toBeVisible();
    }
});
