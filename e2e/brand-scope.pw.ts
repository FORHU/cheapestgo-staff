import { expect, test } from '@playwright/test';

test('one brand follows dashboard charts, bookings and the inbox across reloads', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const requests: string[] = [];
    await page.route('**/api/v2/**', route => {
        const { pathname, searchParams } = new URL(route.request().url());
        const brand = searchParams.get('brand') ?? 'All';
        requests.push(pathname + '/' + brand);
        const json = (body: unknown) => route.fulfill({ json: body });
        if (pathname.endsWith('/auth/me')) return json({ user: { id: 'staff', role: 'admin', permissions: [
            'dashboard.view', 'reports.view', 'bookings.view', 'support.conversations.view',
        ] } });
        if (pathname.endsWith('/stats')) return json({ totalBookings: 1, salesByCurrency: [], activeUsers: 3, hotelDeals: 0 });
        if (pathname.endsWith('/reports')) return json({ asOf: '2026-12-14T00:00:00Z', groups: [
            { brand, product: 'Hotel', segment: 'Booked sales', supplier: '', currency: 'USD', count: 1, value: '12.00', base: null },
        ] });
        if (pathname.endsWith('/conversations')) return json({ data: [] });
        if (pathname.endsWith('/bookings')) return json({ bookings: [{
            id: 'test-' + brand, reference: brand + '-reservation', source: 'flight_bookings', type: 'flight',
            currency: 'USD', status: 'ticketed', totalAmount: 12, createdAt: '2026-12-14T00:00:00Z', userId: 'guest',
        }], total: 1, page: 1, totalPages: 1 });
        return json({});
    });
    await page.goto('/');
    const selector = page.getByRole('combobox', { name: 'Brand', exact: true });
    await expect(selector).toHaveValue('All');
    await expect(page.getByRole('img', { name: 'CheapestGo', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Business reports' })).toContainText('All brands');
    await selector.selectOption('AirangGo');
    const logo = page.getByRole('img', { name: 'AirangGo', exact: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(logo).toHaveAttribute('src', /airanggo-wordmark-dark/);
    await page.getByRole('combobox', { name: 'Appearance' }).selectOption('light');
    await expect(logo).toHaveAttribute('src', /airanggo-wordmark-light/);
    await expect.poll(() => logo.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('region', { name: 'Business reports' })).toContainText('AirangGo');
    await page.getByRole('region', { name: 'Business reports' }).locator('a[href="/revenue"]').first().click();
    await expect(page.getByRole('table', { name: 'Report totals' })).toContainText('AirangGo');
    await page.goto('/bookings');
    await expect(page.getByRole('button', { name: 'AirangGo-reservation' })).toBeVisible();
    await selector.selectOption('CheapestGo');
    await expect(page.getByRole('button', { name: 'CheapestGo-reservation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'AirangGo-reservation' })).toHaveCount(0);
    await page.goto('/support');
    await expect(selector).toHaveValue('CheapestGo');
    await expect.poll(() => requests.includes('/api/v2/admin/support/conversations/CheapestGo')).toBe(true);
    await page.reload();
    await expect(selector).toHaveValue('CheapestGo');
    await selector.selectOption('All');
    await page.goto('/bookings');
    await expect(page.getByRole('button', { name: 'All-reservation' })).toBeVisible();
});
