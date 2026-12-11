import { expect, test } from '@playwright/test';

for (const width of [390, 1280])
    test(`monitoring summary distinguishes stale and unavailable at ${width}px`, async ({ page, baseURL }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
        await page.route('**/api/v2/auth/me', (route) =>
            route.fulfill({
                json: { user: { id: 'reader', role: 'monitoring_reader', permissions: ['monitoring.summary.view'] } },
            }),
        );
        const old = new Date(Date.now() - 40 * 60000).toISOString();
        let down = false;
        await page.route('**/admin/monitoring/overview?*', (route) =>
            route.fulfill({
                json: {
                    traffic: {
                        available: !down,
                        data: down
                            ? null
                            : {
                                  observed: old,
                                  total: 2,
                                  succeeded: 1,
                                  failed: 1,
                                  errorRate: 50,
                                  average: 21,
                                  p95: 32,
                                  p99: 32,
                                  availability: { status: 200, observed: old },
                              },
                    },
                    alerts: { available: true, data: 0 },
                    host: { available: true, data: { 'Database availability': 1 } },
                    suppliers: { available: true, data: [] },
                    end: Date.now(),
                },
            }),
        );
        await page.goto('/monitoring/overview');
        await expect(page.getByText('Stale observations')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Investigate failed requests' })).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        down = true;
        await page.getByRole('button', { name: 'Refresh', exact: true }).click();
        await expect(page.getByText('Monitoring unavailable', { exact: true })).toBeVisible();
    });

for (const view of ['incidents', 'rules']) {
    test(`${view} refreshes on the chosen interval`, async ({ page, baseURL }) => {
        await page.clock.install();
        await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
        await page.route('**/api/v2/auth/me', (route) => route.fulfill({
            json: { user: { id: 'operator', role: 'admin', permissions: [`monitoring.${view}.manage`] } },
        }));
        let reads = 0;
        await page.route(`**/admin/monitoring/${view}*`, (route) =>
            route.fulfill({ json: { rows: [{ name: 'API health', state: ++reads === 1 ? 'pending' : 'active' }] } }),
        );
        await page.goto(`/monitoring/${view}`);
        await expect(page.getByRole('cell', { name: 'pending' })).toBeVisible();
        await page.getByLabel('Auto-refresh').selectOption('30000');
        await page.clock.fastForward('00:31');
        await expect(page.getByRole('cell', { name: 'active' })).toBeVisible();
        await page.getByLabel('Auto-refresh').selectOption('0');
        const stopped = reads;
        await page.clock.fastForward('01:00');
        expect(reads).toBe(stopped);
    });
}
