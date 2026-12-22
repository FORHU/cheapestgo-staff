import { expect, test, type Page } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

async function signIn(page: Page, baseURL: string, permissions: string[], role = 'admin') {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'staff', fullName: 'Staff', role, permissions },
    } }));
}

test('edits a destination and removes another after typing the city', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['suppliers.view', 'suppliers.manage']);
    let rows = [
        { id: 'd1', city: 'Cebu', country: 'Philippines', image_url: null, average_price: '80.00', created_at: '2026-10-01T00:00:00Z' },
        { id: 'd2', city: 'Boracay', country: 'Philippines', image_url: null, average_price: null, created_at: '2026-10-02T00:00:00Z' },
    ];
    const posts: any[] = [];
    await page.route('**/api/v2/admin/destinations*', route => {
        if (route.request().method() === 'POST') {
            const body = route.request().postDataJSON();
            posts.push(body);
            if (body.action === 'delete') rows = rows.filter(r => r.id !== body.id);
            if (body.action === 'update') rows = rows.map(r => r.id === body.id ? { ...r, city: body.city, average_price: String(body.average_price) } : r);
            return route.fulfill({ json: { success: true } });
        }
        return route.fulfill({ json: { success: true, data: rows, total: rows.length, page: 1, pageSize: 25, totalPages: 1 } });
    });
    await page.goto('/destinations');
    const cebu = page.getByRole('row').filter({ hasText: 'Cebu' });
    await cebu.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Cebu' });
    await form.getByLabel('City').fill('Cebu City');
    await form.getByLabel('Average price').fill('95');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Cebu City')).toBeVisible();
    expect(posts[0]).toMatchObject({ action: 'update', id: 'd1', city: 'Cebu City', average_price: 95 });

    await page.getByRole('row').filter({ hasText: 'Boracay' }).getByRole('button', { name: 'Remove' }).click();
    await confirmAction(page, 'Remove destination', 'Boracay');
    await expect(page.getByText('Boracay')).toHaveCount(0);
    expect(posts[1]).toEqual({ action: 'delete', id: 'd2' });
});

test('shows the Stripe balance, payouts, disputes and exchange rates', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['payments.view'], 'finance_manager');
    await page.route('**/api/v2/admin/stripe', route => route.fulfill({ json: { success: true, isLive: false,
        stats: { openDisputes: 1 },
        balance: { available: [{ amount: 1520.5, currency: 'USD' }], pending: [{ amount: 300, currency: 'USD' }] },
        payouts: [{ id: 'po_1', amount: 900, currency: 'USD', status: 'paid', arrivalDate: Date.parse('2026-12-20T00:00:00Z') }],
        disputes: [{ id: 'dp_1', amount: 278.5, currency: 'USD', status: 'needs_response', reason: 'fraudulent', created: Date.parse('2026-12-18T00:00:00Z') }],
    } }));
    await page.route('**/api/v2/exchange-rates', route => route.fulfill({ json: { success: true, rates: { USD: 1, PHP: 0.0172, KRW: 0.00072 }, cachedAt: '2026-12-22T03:00:00Z' } }));
    await page.goto('/finance');
    await expect(page.getByRole('region', { name: 'Stripe balance' })).toContainText('USD 1,520.5');
    await expect(page.getByRole('region', { name: 'Stripe balance' })).toContainText('Sandbox');
    await expect(page.getByRole('region', { name: 'Recent payouts' })).toContainText('USD 900');
    await expect(page.getByRole('region', { name: 'Disputes' })).toContainText('needs response');
    await expect(page.getByRole('region', { name: 'Exchange rates' })).toContainText('PHP');
});

test('lists partner sign-ins and switches an app off after typing its id', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['system_settings.manage']);
    let active = true;
    await page.route('**/api/v2/admin/platform/connections', route => route.fulfill({ json: {
        oauthClients: [{ clientId: 'travel-partner', name: 'Travel Partner', redirectUris: ['https://partner.example.test/cb'],
            scopes: ['openid', 'email'], active, createdAt: '2026-12-17T00:00:00Z', activeConsents: 4, lastActivity: null }],
        linkedAccounts: [{ provider: 'shopro', linked: 12, latest: '2026-12-21T00:00:00Z' }],
        partnerEvents: [{ provider: 'shopro', total: 30, unfinished: 2, latest: '2026-12-21T00:00:00Z' }],
        recentOauthEvents: [],
    } }));
    const patches: unknown[] = [];
    await page.route('**/api/v2/admin/platform/oauth-clients/travel-partner', route => {
        patches.push(route.request().postDataJSON());
        active = false;
        return route.fulfill({ json: { clientId: 'travel-partner', active: false } });
    });
    await page.goto('/partner-sign-ins');
    await expect(page.getByText('4 travellers connected')).toBeVisible();
    await expect(page.getByText('shopro: 30 sign-in events in 30 days, 2 not finished.')).toBeVisible();
    const toggle = page.getByRole('switch', { name: 'Travel Partner sign-in' });
    await toggle.click();
    await confirmAction(page, 'Switch off app', 'travel-partner');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(patches).toEqual([{ active: false }]);
});
