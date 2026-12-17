import { expect, test, type Page } from '@playwright/test';

const asOf = '2026-12-14T05:00:00Z';
const end = Date.parse(asOf);
const permissions = [
    'dashboard.view',
    'reports.view',
    'monitoring.summary.view',
    'monitoring.diagnostics.view',
    'monitoring.incidents.manage',
    'support.conversations.view',
];

async function sources(page: Page, baseURL: string, grants = permissions) {
    const paths: string[] = [];
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url()),
            path = url.pathname;
        paths.push(path);
        const json = (body: unknown) => route.fulfill({ json: body });
        if (path.endsWith('/auth/me'))
            return json({ user: { id: 'ops', fullName: 'Operations', role: 'admin', permissions: grants } });
        if (path.endsWith('/admin/stats'))
            return json({ totalBookings: 14, totalRevenue: 313.19, activeUsers: 10, hotelDeals: 1, currency: 'USD' });
        if (path.endsWith('/support/conversations')) return json({ data: [] });
        if (path.endsWith('/incidents/history'))
            return json({
                rows: [
                    {
                        id: 'incident-1',
                        alertname: 'Booking failures',
                        severity: 'warning',
                        service: 'Bookings',
                        first_seen: asOf,
                        status: 'firing',
                    },
                ],
            });
        if (path.endsWith('/incidents')) return json({ rows: [], total: 0 });
        if (path.endsWith('/integrations')) return json({ rows: [{ provider: 'duffel', total: 9 }] });
        if (path.endsWith('/overview'))
            return json({
                end,
                traffic: {
                    available: true,
                    data: {
                        total: 232,
                        succeeded: 226,
                        failed: 6,
                        errorRate: 2.6,
                        average: 1970,
                        p95: 927,
                        p99: 25019,
                        timeline: [41, 32, 45, 36, 39, 33].map((succeeded, i) => ({
                            from: end - (6 - i) * 600000,
                            to: end - (5 - i) * 600000,
                            coverage: 'full',
                            succeeded,
                            failed: [0, 1, 2, 0, 2, 1][i],
                        })),
                    },
                },
            });
        if (path.endsWith('/apis'))
            return json({
                end,
                total: 1,
                rows: [
                    {
                        time: asOf,
                        event: 'api.request',
                        method: 'GET',
                        endpoint: '/api/v2/admin/support/stream',
                        status: 499,
                        duration: 25016.5,
                    },
                ],
            });
        if (path.endsWith('/admin/reports')) {
            const report = url.searchParams.get('report');
            const g = {
                brand: 'CheapestGo',
                product: 'Hotel',
                supplier: '',
                segment: 'confirmed',
                currency: '',
                value: null,
                base: null,
                count: 1,
            };
            if (report === 'markup') {
                const fee = { ...g, currency: 'USD', segment: 'Markup charged', value: '19.30', base: '313.19' };
                if (url.searchParams.has('group')) return json({ items: [{ ...fee, id: 'hotel-1', source: 'bookings',
                    reference: 'CG-MARKUP', at: asOf, status: 'confirmed' }], hasMore: false, asOf });
                return json({ groups: [fee], asOf, sales: [{ currency: 'USD', daysPerPoint: 1,
                    periods: [{ from: '2026-12-14', to: '2026-12-14', amount: '19.30' }] }] });
            }
            if (report === 'revenue')
                return json({
                    asOf,
                    groups: [{ ...g, currency: 'USD', segment: 'Booked sales', value: '313.19' }],
                    sales: [
                        {
                            currency: 'USD',
                            daysPerPoint: 1,
                            periods: ['0', '110', '55', '0', '0', '148.19', '0'].map((amount, i) => ({
                                from: new Date(end - (6 - i) * 86400000).toISOString().slice(0, 10),
                                to: new Date(end - (6 - i) * 86400000).toISOString().slice(0, 10),
                                amount,
                            })),
                        },
                    ],
                });
            if (report === 'support')
                return json({
                    asOf,
                    groups: [{ ...g, segment: 'Answered' }],
                    activity: {
                        daysPerPoint: 1,
                        volume: [2, 0, 3, 6, 4, 1, 3].map((count, i) => ({
                            from: new Date(end - (6 - i) * 86400000).toISOString().slice(0, 10),
                            to: new Date(end - (6 - i) * 86400000).toISOString().slice(0, 10),
                            count,
                        })),
                        topics: [
                            { key: 'payment', count: 11 },
                            { key: 'refunds', count: 8 },
                        ],
                    },
                });
            if (report === 'commission')
                return json({ asOf, groups: [{ ...g, currency: 'USD', segment: 'Commission', value: '30' }] });
            if (report === 'suppliers') return json({ asOf, groups: [{ ...g, supplier: 'Sample supplier' }] });
            if (report === 'refunds')
                return json({ asOf, groups: [{ ...g, segment: 'Requested', currency: 'USD', value: '10' }] });
            return json({ asOf, groups: [g, { ...g, segment: 'expired', count: 13 }] });
        }
        return route.fulfill({ status: 404 });
    });
    return paths;
}

test('dashboard charts lead to the matching report, failed request log and chat topics', async ({
    page,
    baseURL,
}, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await sources(page, baseURL!);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Review booking outcomes' })).toContainText('93%');
    await expect(page.getByRole('link', { name: 'Review booked sales' })).toContainText('USD 313.19');
    await expect(page.getByRole('link', { name: 'Review supplier calls' })).toContainText('Duffel');
    await page.emulateMedia({ colorScheme: 'dark' });
    for (const [name, section] of [
        ['dashboard-charts', 'Business reports'],
        ['dashboard-traffic', 'System activity'],
    ]) {
        const path = testInfo.outputPath(name + '.png');
        await page.getByRole('region', { name: section }).screenshot({ path });
        await testInfo.attach(name, { path, contentType: 'image/png' });
    }
    await page.getByRole('link', { name: 'Review refund requests' }).click();
    await expect(page.getByRole('combobox', { name: 'Report', exact: true })).toHaveValue('refunds');
    await page.goBack();
    await page.getByRole('link', { name: 'Review request errors' }).click();
    await expect(page.getByLabel('HTTP status')).toHaveValue('failed');
    await expect(page.getByTitle('Connection closed before completion')).toHaveText(
        '499 · Connection closed before completion',
    );
    await page.goBack();
    await page.getByRole('link', { name: 'Review common support issues' }).click();
    await expect(page).toHaveURL(/\/support-reports#common-issues$/);
    await expect(page.getByRole('figure', { name: 'Common issues' })).toContainText('Payment problems');
});

test('notification bell opens incidents, remembers read state and fits a phone', async ({
    page,
    baseURL,
}, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await sources(page, baseURL!);
    await page.goto('/');
    await page.getByRole('button', { name: 'Notifications, 1 unread' }).click();
    const feed = page.getByRole('region', { name: 'Notifications' });
    await expect(feed.getByRole('link')).toContainText('Booking failures');
    const path = testInfo.outputPath('notification-bell.png');
    await page.screenshot({ path });
    await testInfo.attach('notification-bell', { path, contentType: 'image/png' });
    const box = await feed.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    await feed.getByRole('button', { name: 'Mark all as read' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeFocused();
    await page.reload();
    await page.getByRole('button', { name: 'Notifications', exact: true }).click();
    await page.getByRole('link', { name: /Booking failures/ }).click();
    await expect(page).toHaveURL(/\/monitoring\/incidents#open-incidents$/);
    await expect(page.getByRole('cell', { name: 'Booking failures' })).toBeVisible();
});

test('open incidents can be reviewed beyond the notifications preview', async ({ page, baseURL }) => {
    await sources(page, baseURL!);
    await page.route('**/monitoring/incidents/history?**', (route) => {
        const next = new URL(route.request().url()).searchParams.get('page') === '2';
        const rows = Array.from({ length: next ? 1 : 100 }, (_, i) => ({
            id: String(next ? 101 : i + 1),
            alertname: 'Incident ' + (next ? 101 : i + 1),
            severity: 'warning',
            service: 'Bookings',
            status: 'firing',
            first_seen: asOf,
        }));
        return route.fulfill({ json: { rows, total: 101, hasMore: !next } });
    });
    await page.goto('/monitoring/incidents');
    const nav = page.getByRole('navigation', { name: 'Open incident pages' });
    await nav.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('cell', { name: 'Incident 101', exact: true })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Next' })).toBeDisabled();
    await nav.getByRole('button', { name: 'Previous' }).click();
    await expect(page.getByRole('cell', { name: 'Incident 1', exact: true })).toBeVisible();
});

test('dashboard-only staff never request report, queue or alert data', async ({ page, baseURL }) => {
    const paths = await sources(page, baseURL!, ['dashboard.view']);
    await page.goto('/');
    await page.getByRole('button', { name: 'Notifications' }).click();
    await expect(page.getByText('You’re all caught up.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Business reports' })).toHaveCount(0);
    expect(paths.filter((p) => /\/reports|\/monitoring\/|\/support\//.test(p))).toEqual([]);
});

test('follows recorded hotel markup from the dashboard to a booking and its charge', async ({ page, baseURL }) => {
    await sources(page, baseURL!);
    await page.goto('/');
    const card = page.getByRole('link', { name: 'Review hotel markup revenue' });
    await expect(card).toContainText('USD 19.3');
    await card.click();
    await expect(page.getByRole('heading', { name: /Markup by day/ })).toBeVisible();
    await page.getByRole('button', { name: /View records for CheapestGo/ }).click();
    const row = page.getByRole('row').filter({ hasText: 'CG-MARKUP' });
    await expect(row).toContainText('USD 19.3');
    await expect(row).toContainText('USD 313.19');
});
