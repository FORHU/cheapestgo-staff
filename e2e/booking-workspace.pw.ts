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
        { ...flight, id: 'hotel-2', source: 'bookings', type: 'hotel', status: 'confirmed', reference: 'CG-H89LK2', estimatedMarginPhp: 370.84, markupAmount: 20.12, summary: 'Cebu City · Nov 4–7',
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
    await page.route('**/api/v2/admin/bookings/bookings/hotel-2/earnings*', route => {
        const usd = (amount: number) => ({ amount, currency: 'USD' });
        return route.fulfill({ json: { supplierCost: usd(292.08), beforeMarkup: usd(292.08), markup: usd(20.12),
            travelerPaid: usd(312.20), stripeFee: usd(9.38), stripeNet: usd(302.82), income: usd(10.74), converted: false } });
    });
    await page.route('**/api/v2/admin/bookings/bookings/hotel-2/history', route =>
        route.fulfill({ json: { events: [], undated: [] } }));
    await page.getByRole('button', { name: 'CG-H89LK2' }).click();
    const stay = page.getByRole('dialog', { name: 'CG-H89LK2' });
    const earnings = stay.getByRole('region', { name: 'Booking earnings' });
    await expect(earnings).toContainText('Original price before markup');
    for (const amount of ['292.08', '20.12', '312.20', '9.38', '302.82', '10.74']) {
        await expect(earnings).toContainText(amount);
    }
    await expect(stay).toContainText('20.12');
    await expect(stay).toContainText('Estimated margin after payment and exchange fees');
    await expect(stay).toContainText('₱370.84');
    await stay.getByRole('button', { name: 'Close booking details' }).click();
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


test('narrows the list to one product, and composes with the console brand', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'desk', fullName: 'Reservations desk', role: 'staff', permissions: ['bookings.view'] },
    } }));

    const row = { userId: 'customer', status: 'confirmed', ticketingStatus: null, supplierReference: null,
        totalAmount: 100, currency: 'USD', createdAt: '2026-12-07T00:00:00Z' };
    const all = [
        { ...row, id: 'h1', source: 'bookings',        type: 'hotel',  brand: 'CheapestGo', reference: 'CG-HOTEL1',  summary: 'Manila stay' },
        { ...row, id: 'f1', source: 'flight_bookings', type: 'flight', brand: 'CheapestGo', reference: 'CG-FLIGHT1', summary: 'PR 101 · MNL→NRT' },
        { ...row, id: 'f2', source: 'flight_bookings', type: 'flight', brand: 'AirangGo',   reference: 'GG-FLIGHT2', summary: '7C 2108 · CRK→ICN' },
    ];

    // The route stands in for the server's own filtering, so what is really asserted is that
    // the console asked the right question. A filter that never reached the query would show
    // every row here and still satisfy a test that only counted what came back.
    const asked: string[] = [];
    await page.route('**/api/v2/admin/bookings?*', route => {
        const params = new URL(route.request().url()).searchParams;
        const product = params.get('product');
        const brand = params.get('brand');
        asked.push(`${product ?? '-'}/${brand ?? '-'}`);
        const bookings = all.filter(b => (!product || b.type === product) && (!brand || b.brand === brand));
        return route.fulfill({ json: { bookings, page: 1, total: bookings.length, totalPages: 1 } });
    });

    await page.goto('/bookings');
    await expect(page.getByRole('button', { name: 'CG-HOTEL1' })).toBeVisible();

    await page.getByLabel('Product').selectOption('flight');
    await expect(page.getByRole('button', { name: 'CG-FLIGHT1' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'GG-FLIGHT2' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'CG-HOTEL1' })).toHaveCount(0);
    // The list narrows first and the address bar follows, so this is both the link-sharing
    // promise and what the next step depends on — the rows are already right without it.
    await expect(page).toHaveURL(/product=flight/);

    // The console's own brand control narrows the same list, so one brand's flights needs both.
    await page.getByLabel('Brand').selectOption('AirangGo');
    await expect(page.getByRole('button', { name: 'GG-FLIGHT2' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'CG-FLIGHT1' })).toHaveCount(0);
    expect(asked).toContain('flight/AirangGo');

    // Changing brand rebuilds the console below it, so the product has to come back from the
    // address bar rather than from state that no longer exists.
    await page.getByLabel('Brand').selectOption('All');
    await expect(page.getByLabel('Product')).toHaveValue('flight');
    await expect(page.getByRole('button', { name: 'CG-FLIGHT1' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'CG-HOTEL1' })).toHaveCount(0);

    // A linked product arrives applied, not merely spelled in the address bar.
    await page.goto('/bookings?product=flight');
    await expect(page.getByLabel('Product')).toHaveValue('flight');
    await expect(page.getByRole('button', { name: 'CG-FLIGHT1' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'CG-HOTEL1' })).toHaveCount(0);

    // Clearing puts the hotels back, or a reader who filtered once is stuck.
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.getByLabel('Product')).toHaveValue('all');
    await expect(page.getByRole('button', { name: 'CG-HOTEL1' })).toBeVisible();
    await expect(page).toHaveURL(/\/bookings$/);

    // A product nobody sells is neither a 400 nor an empty screen.
    await page.goto('/bookings?product=submarine');
    await expect(page.getByLabel('Product')).toHaveValue('all');
    await expect(page.getByRole('button', { name: 'CG-HOTEL1' })).toBeVisible();
});
