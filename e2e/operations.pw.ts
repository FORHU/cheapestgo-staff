import { expect, test } from '@playwright/test';

test('operators can open all eight read-only sections and preview the selected email', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const calls = [{ provider: 'travelgatex', created_at: new Date().toISOString(), response_status: 429, duration_ms: 35 }];
    const responses: Record<string, { json: object; visible: string }> = {
        reviews: {
            json: { rows: [{ id: '17', hotel_id: 'property-37', headline: 'Quiet room' }], next: null },
            visible: 'Quiet room',
        },
        suppliers: { json: { recentCalls: calls, calls: [] }, visible: '35 ms' },
        travelgatex: { json: { configured: true, context: 'SupplierContext', calls }, visible: 'SupplierContext' },
        duffel: {
            json: { configured: true, balances: [{ currency: 'EUR', available: 120 }], recentCalls: [],
                calls: [{ provider: 'duffel', operation: 'Flight search', created_at: '2026-11-19T00:30:46Z', response_status: 429, duration_ms: 354 }] },
            visible: 'EUR',
        },
        mobile: {
            json: { versions: [{ platform: 'ios', version: '1.8.2', devices: 2, last: null }] },
            visible: '1.8.2',
        },
        communication: {
            json: {
                html: '<html><head></head><body>Sample booking</body></html>',
                transport: 'smtp',
                configured: true,
            },
            visible: 'Template preview with sample booking details',
        },
        crons: {
            json: { jobs: [{ endpoint: '/api/v2/cron/check', schedule: '0 * * * *', last: null }] },
            visible: '/api/v2/cron/check',
        },
        settings: {
            json: { brand: 'Operator test brand', sender: 'sender@example.test', maintenance: true },
            visible: 'Operator test brand',
        },
    };
    await page.route('**/api/v2/auth/me', (route) =>
        route.fulfill({
            json: {
                user: {
                    id: 'operator',
                    role: 'admin',
                    permissions: ['suppliers.view', 'suppliers.manage', 'system_settings.manage'],
                },
            },
        }),
    );
    await page.route('**/api/v2/admin/operations/**', (route) => {
        expect(route.request().method()).toBe('GET');
        return route.fulfill({ json: responses[new URL(route.request().url()).pathname.split('/').pop()!].json });
    });
    for (const [slug, view] of Object.entries(responses)) {
        await page.goto('/' + slug);
        await expect(page.getByText(view.visible, { exact: slug !== 'travelgatex' })).toBeVisible();
        if (slug === 'duffel') {
            await expect(page.getByText('No recent supplier calls observed on this API.')).toBeVisible();
            const history = page.locator('summary').filter({ hasText: 'Saved supplier history' });
            await expect(history).toContainText('2026');
            const archivedLimit = page.getByText('429 · Supplier rate limit reached', { exact: true });
            await expect(archivedLimit).toBeHidden();
            await history.click();
            await expect(archivedLimit).toBeVisible();
            await expect(page.getByRole('cell', { name: 'Flight search' })).toBeVisible();
        }
        if (slug === 'travelgatex') {
            const logs = page.getByRole('link', { name: /Open Travelgate Logs Manager/ });
            await expect(logs).toHaveAttribute('href', 'https://app.travelgate.com/monitoring/logging');
            await expect(logs).toHaveAttribute('target', '_blank');
            await page.route('**/api/v2/admin/operations/travelgatex', route => route.fulfill({ status: 503 }));
            await page.getByRole('button', { name: 'Refresh', exact: true }).click();
            await expect(page.getByRole('alert').filter({ hasText: 'This data source is unavailable' })).toBeVisible();
            await expect(logs).toBeVisible();
        }
        if (slug === 'communication') {
            await page.getByLabel('Language').selectOption('ko');
            await expect(page.frameLocator('iframe').getByText('Sample booking')).toBeVisible();
        }
    }
});
