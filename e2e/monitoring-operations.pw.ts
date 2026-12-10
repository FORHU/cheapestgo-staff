import { expect, test } from '@playwright/test';

test('operations reader inspects a historical series and follows the recorded retries for one item', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const delivery = 'e'.repeat(24),
        time = new Date().toISOString();
    let selected = '';
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/auth/me'))
            return route.fulfill({
                json: {
                    user: { id: 'reader', role: 'monitoring_reader', permissions: ['monitoring.diagnostics.view'] },
                },
            });
        if (url.pathname.endsWith('/infrastructure'))
            return route.fulfill({
                json: {
                    series: [
                        {
                            name: 'Container running',
                            target: 'api',
                            points: [
                                [10000, 0],
                                [10100, 1],
                            ],
                        },
                    ],
                    end: Date.now(),
                },
            });
        selected = url.searchParams.get('delivery') ?? '';
        const attempt = { event: 'queue.retry', endpoint: null, time, delivery, duration: 9 };
        return route.fulfill({
            json: {
                jobs: [
                    { endpoint: '/api/v2/cron/cleanup-sessions', schedule: '0 4 * * *', last: null, expected: null },
                ],
                attempts: [
                    { ...attempt, outcome: 'succeeded' },
                    { ...attempt, outcome: 'failed' },
                ],
                total: 2,
                limited: false,
                end: Date.now(),
            },
        });
    });
    await page.goto('/monitoring/infrastructure');
    await expect(page.getByRole('img', { name: /Container running history/ })).toBeVisible();
    await page.getByLabel('Time range').selectOption('6h');
    await page.getByText('Sample values').click();
    await expect(page.getByRole('figure').getByRole('listitem')).toHaveCount(2);
    await page.getByRole('link', { name: 'Jobs & Webhooks' }).click();
    await expect(page.getByText('Never observed since tracking began')).toBeVisible();
    await page.getByRole('button', { name: delivery }).first().click();
    await expect(page.getByRole('button', { name: 'Show all attempts' })).toBeVisible();
    expect(selected).toBe(delivery);
    await expect(page.getByRole('cell', { name: 'succeeded', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Audit Logs' })).toHaveCount(0);
});
