import { expect, test } from '@playwright/test';
import { confirmAction } from './typed-confirmation';

test('validates and reviews a paid booking before recording the selected stay', async ({ page, baseURL }) => {
    const payment = 'pi_reviewed', reference = 'CG-REBUILD';
    const fields = {
        propertyName: 'Harbor Hotel', roomName: 'Twin', checkIn: '2026-12-18', checkOut: '2026-12-21',
        adults: 2, children: 0, holderFirstName: 'Ari', holderLastName: 'Park',
        holderEmail: 'ari@example.test', supplierReference: 'HOTEL-12',
    };
    const reason = 'Verified the cancellation with the supplier.';
    const writes: unknown[] = [];
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    await page.route('**/api/v2/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: {
            id: 'operator', role: 'operations_manager', permissions: ['payments.view', 'bookings.modify'],
        } } });
        if (path.endsWith('/admin/reconciliation')) return route.fulfill({ json: {
            ok: true, scanned: 1, windowDays: 30, warnings: [], missingBrand: { total: 0, items: [] },
            unrecorded: writes.length ? [] : [{ product: 'hotel', hasReference: true, bookingReference: reference,
                paymentIntentId: payment, amount: 3500, currency: 'USD', created: '2026-12-11', lookup: {} }],
        } });
        if (path.endsWith(`/reconciliation/${payment}/rebuild`)) {
            if (route.request().method() === 'POST') {
                writes.push(route.request().postDataJSON());
                return route.fulfill({ json: { id: 'recovered', bookingId: reference } });
            }
            return route.fulfill({ json: { draft: {
                paymentIntentId: payment, bookingReference: reference, amount: '35.00', currency: 'USD',
                amountRefunded: '0', paidAt: '2026-12-11', suggestedStatus: 'confirmed', fields,
                provenance: Object.fromEntries(Object.keys(fields).map(key => [key, 'attempt'])),
            } } });
        }
        return route.fulfill({ status: 404 });
    });
    await page.goto('/reconciliation');
    await page.getByRole('button', { name: 'Rebuild', exact: true }).click();
    const record = page.getByRole('button', { name: 'Record booking' });
    await record.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByLabel('Why (kept in the audit log and on the booking)').fill(reason);
    await page.getByLabel('Record it as').selectOption('cancelled');
    await record.click();
    await expect(page.getByRole('dialog')).toContainText(reference);
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    expect(writes).toEqual([]);
    await page.locator('#rebuild-roomName').fill('Deluxe Twin');
    await record.click();
    await confirmAction(page, 'Record booking', 'REBUILD', [payment, reference, 'cancelled', reason]);
    await expect(page.getByRole('status')).toContainText(`Booking ${reference} recorded.`);
    expect(writes).toEqual([{ ...fields, roomName: 'Deluxe Twin', status: 'cancelled', reason }]);
});
