import { expect, test } from '@playwright/test';

test('reviews ticket evidence and keeps the chosen appearance on desktop and phone', async ({ page, baseURL }, info) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'desk', fullName: 'Reservations desk', role: 'staff', permissions: [
            'bookings.view', 'reports.view', 'payments.view', 'payments.refund.request', 'monitoring.summary.view',
        ] },
    } }));
    const flight = { id: 'flight-1', source: 'flight_bookings', type: 'flight', userId: 'customer', status: 'ticketed',
        reference: 'CG-A72FQ9', supplierReference: 'ord_demo4251', canCheckDuffelOrder: true, brand: 'CheapestGo', customerName: 'Mara Reyes',
        summary: '5J 506 · Manila → Tokyo', ticketingStatus: 'Ticket issued', totalAmount: 278.50, currency: 'USD', createdAt: '2026-10-27T04:18:00Z' };
    const bookings = [flight,
        { ...flight, id: 'hotel-2', source: 'bookings', type: 'hotel', status: 'confirmed', reference: 'CG-H89LK2', summary: 'Cebu City · Nov 4–7',
            ticketingStatus: null, supplierReference: 'stay_demo1003', customerName: 'Theo Lim', totalAmount: 312.20 },
        { ...flight, id: 'flight-3', brand: 'AirangGo', status: 'awaiting_ticket', reference: 'GG-E10MQ4', summary: '7C 2108 · Clark → Seoul',
            supplierReference: 'ord_demo7732', customerName: 'Lina Park', ticketingStatus: 'No ticket recorded', totalAmount: 184.10 },
        { ...flight, id: 'flight-4', status: 'cancel_failed', reference: 'CG-R33PV8', summary: 'PR 1859 · Manila → Cebu',
            supplierReference: 'ord_demo1841', customerName: 'Nico Cruz', ticketingStatus: 'No ticket recorded', totalAmount: 83.75 },
    ];
    await page.route('**/api/v2/admin/bookings?*', route => route.fulfill({ json: { bookings, page: 1, total: 4, totalPages: 1 } }));
    const supplierOrder = { status: 'ticketed', ticketCount: 1, airlineReference: 'TEST01',
        orderedAt: flight.createdAt, cancelledAt: null, checkedAt: '2026-12-14T05:20:00Z' };
    let checks = 0;
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-1/duffel-order?brand=CheapestGo', route => {
        checks++;
        return checks === 2 ? route.fulfill({ json: supplierOrder }) : route.fulfill({ status: 429, json: {
            error: 'DUFFEL_RATE_LIMIT', message: 'Duffel is receiving too many requests. Wait a moment before checking again.',
        } });
    });
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-1/history', route => route.fulfill({ json: {
        events: [
            { at: '2026-10-27T04:15:00Z', label: 'Checkout started', detail: null },
            { at: flight.createdAt, label: 'Flight booking created', detail: null },
            { at: '2026-10-27T04:18:15Z', label: 'Payment recorded', detail: 'USD 278.50' },
            { at: '2026-10-27T04:21:00Z', label: 'Email sent', detail: 'Ticket confirmation · sent' },
        ],
        undated: [{ label: 'Ticket issued', detail: 'The booking confirms a ticket. Its issue time was not saved.' }],
    } }));
    await page.setViewportSize({ width: 1366, height: 820 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/bookings');
    const theme = page.getByLabel('Appearance');
    await theme.selectOption('light');
    await page.reload();
    await expect(theme).toHaveValue('light');
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
    await expect(page.getByText('Cancellation failed', { exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('bookings-light.png') });
    const reference = page.getByRole('button', { name: flight.reference });
    await reference.click();
    const detail = page.getByRole('dialog', { name: flight.reference });
    await expect(detail).toContainText('Its issue time was not saved.');
    await expect(detail.getByRole('listitem')).toHaveCount(4);
    await expect(detail.getByRole('listitem').last()).toContainText('Email sent');
    const supplier = detail.getByRole('region', { name: 'Duffel order' });
    await expect(supplier.getByRole('alert')).toContainText('too many requests');
    await supplier.getByRole('button', { name: 'Retry check' }).click();
    await expect(supplier).toContainText('TEST01');
    await expect(supplier).toContainText('E-tickets on file1');
    await supplier.getByRole('button', { name: 'Check again' }).click();
    await expect(supplier.getByRole('alert')).toBeVisible();
    await expect(supplier).toContainText('TEST01');
    expect(checks).toBe(3);
    await page.keyboard.press('Escape');
    await expect(reference).toBeFocused();
    await theme.selectOption('dark');
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    await reference.click();
    await expect(detail.getByRole('listitem')).toHaveCount(4);
    await page.screenshot({ path: info.outputPath('booking-history-dark.png') });
    await detail.getByRole('button', { name: 'Close booking details' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('dialog').getByLabel('Appearance').selectOption('system');
    await page.getByRole('button', { name: 'Close navigation' }).click();
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).not.toHaveAttribute('data-appearance', /.+/);
    await expect(reference).toBeVisible();
    const table = await page.getByRole('table').boundingBox();
    expect(table!.width).toBeLessThanOrEqual(390);
    await reference.click();
    await expect(detail.getByRole('listitem')).toHaveCount(4);
    expect((await detail.boundingBox())!.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: info.outputPath('booking-history-mobile.png') });
    await detail.getByRole('button', { name: 'Close booking details' }).click();
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-3/history', route => route.fulfill({ status: 500, json: {} }));
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-3/duffel-order?brand=AirangGo', route => route.fulfill({ json: supplierOrder }));
    await page.getByRole('button', { name: 'GG-E10MQ4' }).click();
    const third = page.getByRole('dialog', { name: 'GG-E10MQ4' });
    await expect(third.getByRole('region', { name: 'Booking history' })).toContainText('Couldn’t load booking history.');
    await expect(third.getByRole('region', { name: 'Duffel order' })).toContainText('TEST01');
});
