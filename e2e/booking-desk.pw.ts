import { expect, test, type Page } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

async function signIn(page: Page, baseURL: string, permissions: string[]) {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { id: 'desk', fullName: 'Reservations desk', role: 'staff', permissions },
    } }));
}

const row = { userId: 'customer', ticketingStatus: null, supplierReference: null, brand: 'CheapestGo',
    customerName: 'Mara Reyes', currency: 'USD', createdAt: '2026-12-20T04:18:00Z' };
const stay = { ...row, id: 'stay-1', source: 'bookings', type: 'hotel', status: 'confirmed', reference: 'CG-H89LK2',
    summary: 'Cebu City · Jan 4–7', totalAmount: 312.2, attention: 'Cancellation not finished after an hour' };
const flight = { ...row, id: 'flight-1', source: 'flight_bookings', type: 'flight', status: 'awaiting_ticket',
    reference: 'CG-A72FQ9', summary: '5J 506 · Manila → Tokyo', totalAmount: 278.5, canCheckDuffelOrder: true,
    ticketingStatus: 'No ticket recorded', attention: 'No ticket two hours after booking' };

test('lists bookings that need attention, with the reason, and keeps the view in the address', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['bookings.view']);
    const asked: string[] = [];
    await page.route('**/api/v2/admin/bookings?*', route => {
        const url = new URL(route.request().url());
        asked.push(url.searchParams.get('view') ?? 'all');
        const attention = url.searchParams.get('view') === 'attention';
        return route.fulfill({ json: { bookings: attention ? [stay, flight] : [], page: 1, total: attention ? 2 : 0, totalPages: 1 } });
    });
    await page.goto('/bookings');
    await page.getByLabel('Show').selectOption('attention');
    await expect(page).toHaveURL(/view=attention/);
    await expect(page.getByText('No ticket two hours after booking')).toBeVisible();
    await expect(page.getByText('Cancellation not finished after an hour')).toBeVisible();
    expect(asked).toContain('attention');

    await page.goto('/bookings?view=attention&product=hotel');
    await expect(page.getByLabel('Show')).toHaveValue('attention');
});

test('cancels a stay under its terms only after the reference is typed', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['bookings.view', 'bookings.cancel']);
    await page.route('**/api/v2/admin/bookings?*', route => route.fulfill({ json: { bookings: [stay], page: 1, total: 1, totalPages: 1 } }));
    await page.route('**/api/v2/admin/bookings/bookings/stay-1/history', route => route.fulfill({ json: { events: [], undated: [] } }));
    await page.route('**/api/v2/admin/bookings/hotel/CG-H89LK2/cancel-preview', route => route.fulfill({ json: { success: true, data: {
        reference: 'CG-H89LK2', cancellable: true, status: 'confirmed', paid: { amount: 312.2, currency: 'USD' },
        refund: { amount: 280, currency: 'USD', type: 'partial', ratio: 0.9 }, penalty: { amount: 32.2, currency: 'USD' },
        deadline: null, policy: null, message: 'Free cancellation has ended; a penalty applies.',
    } } }));
    const cancels: unknown[] = [];
    await page.route('**/api/v2/admin/bookings/hotel/CG-H89LK2/cancel', route => {
        cancels.push(route.request().postDataJSON());
        return route.fulfill({ json: { status: 'cancelled_refunded' } });
    });
    await page.goto('/bookings');
    await page.getByRole('button', { name: 'CG-H89LK2' }).click();
    const drawer = page.getByRole('dialog', { name: 'CG-H89LK2' });
    await expect(drawer).toContainText('Cancellation not finished after an hour');
    await drawer.getByRole('button', { name: 'Check cancellation terms' }).click();
    await expect(drawer).toContainText('USD 280');
    await drawer.getByLabel('Reason (kept in the audit log)').fill('Guest asked by phone');
    await drawer.getByRole('button', { name: 'Cancel booking' }).click();
    expect(cancels).toHaveLength(0);
    await confirmAction(page, 'Cancel booking', 'CG-H89LK2', ['USD 280', 'USD 32.2', 'Guest asked by phone']);
    await expect(drawer.getByText('Cancellation sent. The booking now reads cancelled_refunded.')).toBeVisible();
    expect(cancels).toEqual([{ reason: 'Guest asked by phone' }]);
});

test('does not offer cancellation of an AirangGo booking from the CheapestGo API', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['bookings.view', 'bookings.cancel']);
    const airanggo = { ...flight, brand: 'AirangGo', reference: 'GG-E10MQ4', canCheckDuffelOrder: false };
    await page.route('**/api/v2/admin/bookings?*', route => route.fulfill({ json: { bookings: [airanggo], page: 1, total: 1, totalPages: 1 } }));
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-1/history', route => route.fulfill({ json: { events: [], undated: [] } }));
    await page.goto('/bookings');
    await page.getByRole('button', { name: 'GG-E10MQ4' }).click();
    const drawer = page.getByRole('dialog', { name: 'GG-E10MQ4' });
    await expect(drawer).toContainText('Cancel this one from the AirangGo supplier dashboard');
    await expect(drawer.getByRole('button', { name: /cancellation quote/ })).toHaveCount(0);
});

test('adds a staff note and resends a flight confirmation', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['bookings.view', 'bookings.modify']);
    await page.route('**/api/v2/admin/bookings?*', route => route.fulfill({ json: { bookings: [flight], page: 1, total: 1, totalPages: 1 } }));
    let history = 0;
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-1/history', route => {
        history++;
        return route.fulfill({ json: { events: history > 1
            ? [{ at: '2026-12-22T03:00:00Z', label: 'Staff note', detail: 'Airline promised the ticket tonight · desk@example.test' }]
            : [], undated: [] } });
    });
    const notes: unknown[] = [];
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-1/notes', route => {
        notes.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, json: { id: 'n1' } });
    });
    let resent = 0;
    await page.route('**/api/v2/admin/bookings/flight_bookings/flight-1/resend-confirmation', route => {
        resent++;
        return route.fulfill({ json: { sent: true } });
    });
    await page.goto('/bookings');
    await page.getByRole('button', { name: 'CG-A72FQ9' }).click();
    const drawer = page.getByRole('dialog', { name: 'CG-A72FQ9' });
    await drawer.getByLabel('Staff note').fill('Airline promised the ticket tonight');
    await drawer.getByRole('button', { name: 'Add note' }).click();
    await expect(drawer.getByRole('region', { name: 'Booking history' })).toContainText('Airline promised the ticket tonight');
    expect(notes).toEqual([{ note: 'Airline promised the ticket tonight' }]);
    await drawer.getByRole('button', { name: 'Resend confirmation email' }).click();
    await expect(drawer).toContainText('Confirmation sent again.');
    expect(resent).toBe(1);
    // Cancellation needs its own permission.
    await expect(drawer.getByRole('button', { name: /cancellation quote/ })).toHaveCount(0);
});

test('reviews an airline schedule change and accepts it after typing the booking', async ({ page, baseURL }) => {
    await signIn(page, baseURL!, ['bookings.view', 'bookings.modify']);
    const change = {
        id: 'chg-1', duffelChangeId: 'aic_1', orderId: 'ord_1', brand: 'CheapestGo',
        booking: { id: 'flight-1', reference: 'CG-A72FQ9', status: 'ticketed' }, availableActions: ['accept', 'cancel'],
        actionTaken: null, detectedAt: '2026-12-22T01:00:00Z', resolvedAt: null, resolvedBy: null, resolutionNote: null,
        actionableHere: true,
        removed: [{ origin: 'MNL', destination: 'NRT', segments: [{ origin: 'MNL', destination: 'NRT', departingAt: '2027-01-10T08:00:00', arrivingAt: '2027-01-10T13:00:00', flight: 'PR 428' }] }],
        added: [{ origin: 'MNL', destination: 'NRT', segments: [{ origin: 'MNL', destination: 'NRT', departingAt: '2027-01-10T11:30:00', arrivingAt: '2027-01-10T16:30:00', flight: 'PR 432' }] }],
    };
    let accepted = false;
    await page.route('**/api/v2/admin/schedule-changes?*', route => route.fulfill({ json: {
        changes: accepted ? [] : [change], total: accepted ? 0 : 1, page: 1, totalPages: 1,
    } }));
    const bodies: unknown[] = [];
    await page.route('**/api/v2/admin/schedule-changes/chg-1/accept', route => {
        accepted = true;
        bodies.push(route.request().postDataJSON());
        return route.fulfill({ json: { id: 'chg-1' } });
    });
    await page.goto('/schedule-changes');
    const item = page.getByRole('listitem', { name: 'Schedule change for CG-A72FQ9' });
    await expect(item).toContainText('PR 428');
    await expect(item).toContainText('2027-01-10 11:30');
    await expect(item.getByRole('button', { name: 'Mark resolved' })).toBeDisabled();
    await item.getByLabel('Note (what the traveller chose)').fill('Traveller is fine with the later flight');
    await item.getByRole('button', { name: 'Accept new itinerary' }).click();
    await confirmAction(page, 'Accept new itinerary', 'CG-A72FQ9', ['Traveller is fine with the later flight']);
    await expect(page.getByText('No airline changes are waiting for a decision.')).toBeVisible();
    expect(bodies).toEqual([{ note: 'Traveller is fine with the later flight' }]);
});
