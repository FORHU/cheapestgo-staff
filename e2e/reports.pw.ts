import { expect, test } from '@playwright/test';

const asOf = '2026-12-01T12:00:00.000Z';

test('filters booking revenue by brand and follows its records, then evaluates a support target', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/**', (route) => {
        const { pathname, searchParams } = new URL(route.request().url());
        if (pathname.endsWith('/auth/me'))
            return route.fulfill({
                json: {
                    user: {
                        id: 'manager',
                        role: 'admin',
                        permissions: ['reports.view', 'bookings.view', 'support.conversations.view'],
                    },
                },
            });
        if (!pathname.endsWith('/admin/reports')) return route.fulfill({ status: 404 });
        const support = searchParams.get('report') === 'support';
        const isAir = searchParams.get('brand') === 'AirangGo';
        const g = {
            brand: isAir ? 'AirangGo' : 'CheapestGo',
            product: support ? 'Support' : 'Hotel',
            supplier: '',
            segment: support ? 'Met target' : 'Booked sales',
            currency: support ? '' : 'USD',
        };
        if (searchParams.has('group')) {
            expect(searchParams.get('asOf')).toBe(asOf);
            expect(JSON.parse(searchParams.get('group')!)).toEqual(g);
            return route.fulfill({
                json: {
                    hasMore: false,
                    items: [
                        {
                            id: 'source-id',
                            source: support ? 'support_conversations' : 'bookings',
                            reference: support ? 'CHAT-TEST' : 'GG-ABCDEF',
                            at: asOf,
                            status: 'confirmed',
                            value: support ? '12' : '98',
                            base: null,
                        },
                    ],
                },
            });
        }
        if (support && searchParams.get('target') !== '15') return route.fulfill({ json: { asOf, groups: [] } });
        return route.fulfill({
            json: { asOf, groups: [{ ...g, count: 1, value: support ? '12' : '98', base: null }] },
        });
    });
    await page.goto('/revenue');
    await expect(page.getByRole('table', { name: 'Report totals' })).toContainText('CheapestGo');
    await page.getByRole('combobox', { name: 'Brand', exact: true }).selectOption('AirangGo');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await page.getByRole('button', { name: /View records for AirangGo/ }).click();
    await expect(page.getByRole('table', { name: 'Underlying records' })).toContainText('USD 98');
    await expect(page.getByRole('link', { name: 'GG-ABCDEF' })).toHaveAttribute('href', '/bookings?q=GG-ABCDEF');
    await page.getByRole('button', { name: 'Back to totals' }).click();
    await page.getByRole('combobox', { name: 'Report', exact: true }).selectOption('support');
    await expect(page.getByText('No records match these filters.')).toBeVisible();
    await page.getByLabel('First-response target (minutes)').fill('15');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByRole('table', { name: 'Report totals' })).toContainText('Met target');
    await page.getByRole('button', { name: /View records for AirangGo/ }).click();
    await expect(page.getByRole('link', { name: 'CHAT-TEST' })).toHaveAttribute(
        'href',
        '/support?conversation=source-id',
    );
});

test('a viewer without report permission cannot read either reporting page', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const requests: string[] = [];
    await page.route('**/api/v2/**', (route) => {
        if (route.request().url().includes('/admin/reports')) requests.push(route.request().url());
        return route.fulfill({
            json: { user: { id: 'agent', role: 'support_agent', permissions: ['bookings.view'] } },
        });
    });
    for (const path of ['/analytics', '/revenue']) {
        await page.goto(path);
        await expect(page.getByText('This account cannot view reports.')).toBeVisible();
    }
    expect(requests).toEqual([]);
});
