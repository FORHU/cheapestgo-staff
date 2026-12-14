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
    for (const path of ['/analytics', '/revenue', '/support-reports']) {
        await page.goto(path);
        await expect(page.getByText('This account cannot view reports.')).toBeVisible();
    }
    expect(requests).toEqual([]);
});

test('shows booking outcomes and keeps different sales currencies on separate scales', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/auth/me'))
            return route.fulfill({ json: { user: { id: 'm', role: 'admin', permissions: ['reports.view'] } } });
        const row = { brand: 'CheapestGo', product: 'Hotel', supplier: '', base: null };
        const groups =
            url.searchParams.get('report') === 'revenue'
                ? [
                      { ...row, segment: 'Booked sales', count: 1, value: '313.19', currency: 'USD' },
                      { ...row, segment: 'Booked sales', count: 2, value: '500000', currency: 'KRW' },
                  ]
                : [
                      { ...row, segment: 'expired', count: 13, value: null, currency: '' },
                      { ...row, segment: 'confirmed', count: 1, value: null, currency: '' },
                  ];
        const sales =
            url.searchParams.get('report') === 'revenue'
                ? groups.map((g) => ({
                      currency: g.currency,
                      daysPerPoint: 1,
                      periods: [
                          { from: '2026-12-01', to: '2026-12-01', amount: '0' },
                          { from: '2026-12-02', to: '2026-12-02', amount: g.value },
                      ],
                  }))
                : undefined;
        return route.fulfill({ json: { groups, asOf, sales } });
    });
    await page.goto('/analytics');
    const outcomes = page.getByRole('figure', { name: /Booking outcomes/ });
    await expect(outcomes).toContainText('14');
    await expect(outcomes.getByRole('listitem').first()).toHaveText(/Expired13\s*93%/);
    await page.goto('/revenue');
    const usd = page.getByRole('figure', { name: 'Booked sales · USD' });
    await expect(usd).toContainText('USD 313.19');
    await expect(usd).not.toContainText('KRW');
    const sale = usd.getByRole('button', { name: 'Dec 2, 2026, USD 313.19' });
    await sale.focus();
    await sale.press('ArrowLeft');
    await expect(usd.getByRole('button', { name: 'Dec 1, 2026, USD 0' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('figure', { name: 'Booked sales · KRW' })).toContainText('KRW 500,000');
});

test('explores chat volume and common issues on a narrow screen', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/auth/me'))
            return route.fulfill({ json: { user: { id: 'm', role: 'admin', permissions: ['reports.view'] } } });
        expect(url.searchParams.get('charts')).toBe('1');
        const counts = [2, 0, 3];
        const volume = counts.map((count, index) => ({
            from: '2026-12-0' + (index + 1),
            to: '2026-12-0' + (index + 1),
            count,
        }));
        return route.fulfill({
            json: {
                asOf,
                groups: [
                    {
                        brand: 'CheapestGo',
                        product: 'Support',
                        supplier: '',
                        currency: '',
                        segment: 'Answered',
                        count: 5,
                        value: '11',
                        base: null,
                    },
                ],
                activity: {
                    daysPerPoint: 1,
                    volume,
                    topics: [
                        { key: 'unclassified', count: 1 },
                        { key: 'payment', count: 4 },
                    ],
                },
            },
        });
    });
    await page.goto('/support-reports');
    const volume = page.getByRole('figure', { name: 'Customer chat volume' });
    await expect(volume).toContainText('5 chats');
    await volume.getByRole('slider').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(volume.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Dec 2, 2026, 0 chats');
    await volume.getByText('View counts by date').click();
    await expect(page.getByRole('table', { name: 'Chat volume by date' }).getByRole('row')).toHaveCount(4);
    const issues = page.getByRole('figure', { name: 'Common issues' });
    await expect(issues).toContainText('Payment problems4');
    await expect(issues).toContainText('Unclassified chats 1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
