import { expect, test } from '@playwright/test';

test('staff traces a charge into booking history, finds a supplier reference, and identifies an unlinked charge', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/auth/me', (route) =>
        route.fulfill({
            json: { user: { id: 'staff', role: 'admin', permissions: ['bookings.view', 'payments.view'] } },
        }),
    );
    const methods: string[] = [];
    const booking = {
        id: '1c53cd64-5b07-4f00-ba31-e4b828be8e9c',
        source: 'flight_bookings',
        userId: 'customer',
        type: 'flight',
        reference: 'AIR-116',
        supplierReference: 'ord-116',
        status: 'confirmed',
        ticketingStatus: 'Ticket issued',
        totalAmount: 12.5,
        currency: 'USD',
        createdAt: '2026-11-10',
    };
    const charge = {
        id: 'ch_116',
        intent: 'pi_116',
        live: false,
        created: 1780000000,
        status: 'succeeded',
        currency: 'usd',
        amount: '12.50',
        capturable: null,
        captured: '12.50',
        bookings: [{ id: booking.id, reference: booking.reference }],
    };
    await page.route('**/api/v2/admin/**', async (route) => {
        methods.push(route.request().method());
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/stripe/activity')) {
            const p = url.searchParams;
            if (p.has('amount')) {
                expect(Object.fromEntries(p)).toMatchObject({
                    kind: 'charges',
                    status: 'succeeded',
                    amount: '12.50',
                    currency: 'USD',
                    from: '2026-01-01T00:00:00.000Z',
                });
            }
            const items =
                p.get('kind') === 'disputes'
                    ? [{ ...charge, id: 'dp_116', status: 'under_review' }]
                    : p.get('kind') === 'charges'
                      ? [charge, { ...charge, id: 'ch_orphan', intent: 'pi_orphan', bookings: [] }]
                      : [];
            return route.fulfill({ json: { items, next: null } });
        }
        if (url.pathname.endsWith('/bookings')) {
            expect([booking.id, 'ord-116']).toContain(url.searchParams.get('q'));
            return route.fulfill({ json: { bookings: [booking], page: 1, totalPages: 1, total: 1 } });
        }
        if (url.pathname.endsWith(`/flight_bookings/${booking.id}/history`))
            return route.fulfill({
                json: { events: [{ at: '2026-11-11', label: 'Staff note', detail: 'Supplier confirmed the change.' }] },
            });
        return route.fulfill({ status: 404, json: {} });
    });
    await page.goto('/payments');
    await page.getByLabel('Stripe records').selectOption('disputes');
    await expect(page.getByRole('link', { name: 'dp_116' })).toHaveAttribute(
        'href',
        'https://dashboard.stripe.com/test/disputes/dp_116',
    );
    await page.getByLabel('Stripe records').selectOption('charges');
    await page.getByLabel('Exact amount').fill('12.50');
    await page.getByLabel('Currency').fill('USD');
    await page.getByLabel('From (UTC)').fill('2026-01-01');
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('succeeded');
    await Promise.all([
        page.waitForResponse((r) => r.url().includes('amount=12.50')),
        page.getByRole('button', { name: 'Apply filters' }).click(),
    ]);
    await expect(page.getByRole('row').filter({ hasText: 'ch_orphan' })).toContainText('No linked booking');
    await expect(page.getByRole('link', { name: 'ch_116' })).toHaveAttribute(
        'href',
        'https://dashboard.stripe.com/test/payments/ch_116',
    );
    await page.getByRole('link', { name: 'AIR-116' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'AIR-116' })).toContainText('Ticket issued');
    await page.getByRole('searchbox').fill('ord-116');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.getByRole('button', { name: 'AIR-116' }).click();
    await expect(page.getByRole('region', { name: 'Booking history' })).toContainText('Supplier confirmed the change.');
    expect(new Set(methods)).toEqual(new Set(['GET']));
});
