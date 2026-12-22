import { expect, test, type Page } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

async function signIn(page: Page, baseURL: string, permissions: string[], role = 'admin') {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'staff', fullName: 'Staff', role, permissions },
    } }));
}

test('opens a customer profile and suspends the account after the email is typed', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['users.view', 'users.manage', 'dashboard.view']);
    await page.route('**/api/v2/admin/customers', route => route.request().method() === 'GET'
        ? route.fulfill({ json: { total: 1, customers: [{ id: 'c1', name: 'Mara Reyes', email: 'mara@example.test', status: 'active',
            totalBookings: 2, totalSpend: 500, lastBooking: '2026-12-20T00:00:00Z', joined: '2026-01-05T00:00:00Z' }] } })
        : route.fallback());
    let banned = false;
    const actions: unknown[] = [];
    await page.route('**/api/v2/admin/customers/c1/profile', route => route.fulfill({ json: {
        customer: { id: 'c1', email: 'mara@example.test', name: 'Mara Reyes', role: 'user', joined: '2026-01-05T00:00:00Z',
            status: banned ? 'banned' : 'active', bannedAt: banned ? '2026-12-22T00:00:00Z' : null },
        bookings: { total: 2, recent: [{ id: 'b1', source: 'flight_bookings', type: 'flight', reference: 'CG-A72FQ9', status: 'awaiting_ticket',
            summary: '5J 506 · Manila → Tokyo', attention: 'No ticket two hours after booking', userId: 'c1', totalAmount: 1, currency: 'USD', createdAt: '2026-12-20T00:00:00Z' }] },
        priceAlerts: [{ id: 'a1', origin: 'MNL', destination: 'NRT', cabinClass: 'economy', adults: 1, currentPrice: 320, targetPrice: 250,
            currency: 'USD', active: true, lastCheckedAt: null, createdAt: '2026-12-01T00:00:00Z' }],
        savedTrips: [{ id: 't1', type: 'hotel', title: 'Shangri-La Mactan', subtitle: 'Cebu', price: 180, currency: 'USD', createdAt: '2026-12-02T00:00:00Z' }],
        conversations: [{ id: 'k1', reference: 'CH-1001', status: 'resolved', createdAt: '2026-12-03T00:00:00Z', lastMessageAt: '2026-12-03T00:00:00Z' }],
        vouchersUsed: [{ id: 'u1', code: 'WINTER10', bookingId: 'b1', discount: 12.5, currency: 'USD', usedAt: '2026-12-20T00:00:00Z' }],
    } }));
    await page.route('**/api/v2/admin/customers', route => {
        if (route.request().method() !== 'POST') return route.fallback();
        actions.push(route.request().postDataJSON());
        banned = true;
        return route.fulfill({ json: { success: true } });
    });
    const alerts: unknown[] = [];
    await page.route('**/api/v2/admin/price-alerts', route => {
        alerts.push(route.request().postDataJSON());
        return route.fulfill({ json: { success: true, updated: 1 } });
    });

    await page.goto('/customers');
    await page.getByRole('button', { name: 'Mara Reyes' }).click();
    const drawer = page.getByRole('dialog', { name: 'Mara Reyes' });
    await expect(drawer.getByRole('region', { name: 'Bookings' })).toContainText('No ticket two hours after booking');
    await expect(drawer.getByRole('region', { name: 'Saved trips' })).toContainText('Shangri-La Mactan');
    await expect(drawer.getByRole('region', { name: 'Promo codes used' })).toContainText('WINTER10');
    await expect(drawer.getByRole('link', { name: 'Open all 2 in Bookings' })).toHaveAttribute('href', '/bookings?q=c1');

    await drawer.getByRole('switch', { name: 'Price alert MNL to NRT' }).click();
    await expect.poll(() => alerts).toEqual([{ action: 'deactivate', id: 'a1' }]);

    await drawer.getByRole('button', { name: 'Suspend account' }).click();
    expect(actions).toHaveLength(0);
    await confirmAction(page, 'Suspend account', 'mara@example.test', ['mara@example.test']);
    await expect(drawer).toContainText('Suspended');
    expect(actions).toEqual([{ action: 'ban', userId: 'c1' }]);
});

test('creates a promo code switched off and switches it on after typing the code', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['suppliers.view', 'content.view', 'content.manage']);
    const vouchers: any[] = [];
    await page.route('**/api/v2/admin/deals?*', route => route.fulfill({ json: {
        items: vouchers, total: vouchers.length, page: 1,
    } }));
    const created: any[] = [];
    await page.route('**/api/v2/admin/vouchers', route => {
        const body = route.request().postDataJSON();
        created.push(body);
        vouchers.push({ id: 'v1', code: body.code.toUpperCase(), description: body.description, discount_type: body.discountType,
            discount_value: String(body.discountValue), min_booking_amount: null, max_discount_amount: null, category: 'general',
            valid_from: '2026-12-22T00:00:00Z', valid_until: body.validUntil, usage_limit: body.usageLimit, times_used: 0, active: false });
        return route.fulfill({ status: 201, json: vouchers[0] });
    });
    const patches: unknown[] = [];
    await page.route('**/api/v2/admin/vouchers/v1', route => {
        patches.push(route.request().postDataJSON());
        vouchers[0].active = true;
        return route.fulfill({ json: vouchers[0] });
    });
    await page.goto('/deals');
    const form = page.getByRole('form', { name: 'New promo code' });
    await form.getByLabel('Code').fill('winter10');
    await form.getByLabel('Discount', { exact: true }).fill('10');
    await form.getByLabel('Valid until').fill('2027-02-01');
    await form.getByLabel('Usage limit').fill('100');
    await form.getByRole('button', { name: 'Save code' }).click();
    await expect(form).toContainText('Code saved, switched off.');
    expect(created[0]).toMatchObject({ code: 'winter10', discountType: 'percent', discountValue: 10, usageLimit: 100 });

    const toggle = page.getByRole('switch', { name: 'WINTER10 promo code' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await confirmAction(page, 'Switch on code', 'WINTER10');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(patches).toEqual([{ active: true }]);
});

test('lists price alerts and switches one off', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['users.view', 'users.manage']);
    let active = true;
    await page.route('**/api/v2/admin/price-alerts?*', route => route.fulfill({ json: { success: true, total: 1, page: 1, pageSize: 25, totalPages: 1,
        data: [{ id: 'a1', email: 'mara@example.test', origin: 'MNL', destination: 'NRT', cabin_class: 'economy', adults: 1,
            current_price: '320.00', target_price: '250.00', currency: 'USD', is_active: active, last_checked_at: null, created_at: '2026-12-01T00:00:00Z' }] } }));
    const bodies: unknown[] = [];
    await page.route('**/api/v2/admin/price-alerts', route => {
        bodies.push(route.request().postDataJSON());
        active = false;
        return route.fulfill({ json: { success: true, updated: 1 } });
    });
    await page.goto('/price-alerts');
    const toggle = page.getByRole('switch', { name: 'Price alert MNL to NRT for mara@example.test' });
    await expect(page.getByText('USD 250')).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(bodies).toEqual([{ action: 'deactivate', id: 'a1' }]);
});
