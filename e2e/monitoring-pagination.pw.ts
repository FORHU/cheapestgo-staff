import { expect, test } from '@playwright/test';

test('staff can page through filtered monitoring results at a fixed cutoff', async ({ page, baseURL }) => {
    const end = Date.now();
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const queries: URL[] = [];
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/auth/me'))
            return route.fulfill({ json: { user: { id: 'operator', permissions: ['monitoring.diagnostics.view'] } } });
        queries.push(url);
        const pageNumber = Number(url.searchParams.get('page') || 1);
        const size = Number(url.searchParams.get('pageSize') || 25);
        const offset = (pageNumber - 1) * size;
        const total = 67;
        const rows = Array.from({ length: Math.min(size, total - offset) }, (_, i) => ({
            event: 'api.request',
            time: new Date(end - i).toISOString(),
            method: 'GET',
            status: 503,
            duration: 40,
            endpoint: '/api/v2/hotels/search',
            service: 'cheapestgo-api',
            kind: 'http_503',
            count: 1,
            operation: 'search',
            category: 'backend',
            first: new Date(end).toISOString(),
            last: new Date(end).toISOString(),
        }));
        return route.fulfill({
            json: {
                rows,
                pageSize: size,
                total,
                limited: false,
                end,
                hasMore: offset + size < total,
                attempts: rows,
                jobs: [],
            },
        });
    });
    for (const view of ['apis', 'logs', 'jobs', 'errors']) {
        await page.goto('/monitoring/' + view + (view === 'apis' ? '?status=5xx' : ''));
        const nav = page.getByRole('navigation', { name: 'Results pagination' });
        await expect(nav.getByText(/Rows 1–25/)).toBeVisible();
        await nav.getByLabel('Rows per page').selectOption('10');
        await expect(nav.getByText(/Rows 1–10/)).toBeVisible();
        if (view === 'errors') {
            await nav.getByRole('button', { name: 'Next' }).click();
            await expect(nav.getByText('Rows 11–20', { exact: true })).toBeVisible();
        } else {
            await nav.getByLabel('Jump to page').selectOption('7');
            await expect(nav.getByText('Rows 61–67 of 67')).toBeVisible();
            await expect(nav.getByRole('button', { name: 'Next' })).toBeDisabled();
        }
        const last = queries[queries.length - 1].searchParams;
        expect(last.get('end')).toBe(String(end));
        expect(last.get('pageSize')).toBe('10');
        if (view === 'apis') expect(last.get('status')).toBe('5xx');
        await nav.getByLabel('Rows per page').selectOption('50');
        await expect(nav.getByText(/Rows 1–50/)).toBeVisible();
        await expect(nav.getByRole('button', { name: 'Previous' })).toBeDisabled();
    }
});
