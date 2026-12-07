import { expect, test } from '@playwright/test';

const chatId = '11700000-0000-4000-8000-000000000001';
const booking = {
    id: '11700000-0000-4000-8000-000000000002',
    type: 'flight',
    source: 'flight_bookings',
    userId: 'customer',
    reference: 'AIR-117',
    status: 'confirmed',
    totalAmount: 50,
    currency: 'USD',
    createdAt: '2026-12-07',
};

test('agent requests a linked partial refund and can retry a lost response without creating another request', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const ids: string[] = [];
    await page.route('**/api/v2/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/auth/me'))
            return route.fulfill({
                json: {
                    user: {
                        id: 'agent',
                        role: 'support_agent',
                        permissions: [
                            'support.conversations.view',
                            'support.conversations.reply',
                            'payments.refund.request',
                        ],
                    },
                },
            });
        if (path.endsWith('/stream')) return route.fulfill({ status: 204 });
        if (path.endsWith('/notes')) return route.fulfill({ json: { data: { notes: [] } } });
        if (path.endsWith('/conversations')) return route.fulfill({ json: { data: [] } });
        if (path.endsWith(chatId))
            return route.fulfill({
                json: {
                    data: {
                        messages: [],
                        canWrite: true,
                        conversation: {
                            id: chatId,
                            reference: 'CS-117',
                            status: 'human_active',
                            assignedAdminId: 'agent',
                        },
                    },
                },
            });
        if (path.endsWith('/bookings'))
            return route.fulfill({
                json: { data: { linked: [{ bookingReference: booking.reference, known: true }] } },
            });
        if (path.endsWith('/admin/refunds')) {
            const body = route.request().postDataJSON();
            expect(body).toMatchObject({
                target: { conversationId: chatId, reference: booking.reference },
                amount: '12.50',
                currency: 'USD',
                reason: 'Unused seat fee',
            });
            ids.push(body.requestId);
            return ids.length === 1
                ? route.fulfill({ status: 503, json: { message: 'Response lost' } })
                : route.fulfill({ json: { id: body.requestId, status: 'requested' } });
        }
        return route.fulfill({ status: 404 });
    });
    await page.goto(`/support?conversation=${chatId}`);
    await page.getByRole('button', { name: 'Request refund' }).click();
    await page.getByLabel('Linked booking').selectOption(booking.reference);
    await page.getByLabel('Refund amount').fill('12.50');
    await page.getByLabel('Charge currency').fill('USD');
    await page.getByLabel('Reason', { exact: true }).fill('Unused seat fee');
    await page.getByRole('button', { name: 'Submit request' }).click();
    await expect(page.getByRole('form', { name: 'Request refund' }).getByRole('alert')).toHaveText('Response lost');
    await page.getByRole('button', { name: 'Submit request' }).click();
    await expect(page.getByText('Refund requested. Awaiting approval.')).toBeVisible();
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/^[\da-f-]{36}$/);
    expect(ids[1]).toBe(ids[0]);
    await page.goto('/refunds');
    await expect(page.getByText('This account cannot access the refund queue.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve refund' })).toHaveCount(0);
});

test('finance requests from a booking, approves, executes, sees a failure and retries it', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
    const row = {
        id: 'request-117',
        bookingReference: booking.reference,
        amount: '9.00',
        currency: 'USD',
        reason: 'Fare correction',
        status: 'requested',
        providerReference: '',
        failureReason: '',
        attempt: 0,
    };
    await page.route('**/api/v2/**', (route) => {
        const url = new URL(route.request().url()),
            path = url.pathname;
        if (path.endsWith('/auth/me'))
            return route.fulfill({
                json: {
                    user: {
                        id: 'finance',
                        role: 'finance_manager',
                        permissions: [
                            'bookings.view',
                            'payments.refund.request',
                            'payments.refund.approve',
                            'payments.refund.execute',
                        ],
                    },
                },
            });
        if (path.endsWith('/bookings'))
            return route.fulfill({ json: { bookings: [booking], total: 1, page: 1, totalPages: 1 } });
        if (path.endsWith('/history')) return route.fulfill({ json: { events: [] } });
        if (path.endsWith('/refunds') && route.request().method() === 'POST') {
            expect(route.request().postDataJSON()).toMatchObject({
                target: { source: booking.source, bookingId: booking.id },
                amount: '9.00',
                currency: 'USD',
                reason: row.reason,
            });
            return route.fulfill({ json: row });
        }
        if (path.endsWith('/refunds'))
            return route.fulfill({
                json: { items: url.searchParams.get('status') === row.status ? [row] : [], hasMore: false },
            });
        if (path.endsWith('/approve')) {
            row.status = 'approved';
            return route.fulfill({ json: row });
        }
        if (path.endsWith('/execute')) {
            expect(route.request().postDataJSON()).toEqual({ attempt: row.attempt });
            row.attempt++;
            row.status = row.attempt === 1 ? 'failed' : 'complete';
            row.failureReason = row.attempt === 1 ? 'Bank declined refund' : '';
            row.providerReference = `re_117_${row.attempt}`;
            return route.fulfill({ json: row });
        }
        return route.fulfill({ status: 404 });
    });
    await page.goto('/bookings');
    await page.getByRole('button', { name: booking.reference }).click();
    await page.getByRole('button', { name: 'Request refund' }).click();
    await page.getByLabel('Refund amount').fill('9.00');
    await page.getByLabel('Reason', { exact: true }).fill(row.reason);
    await page.getByRole('button', { name: 'Submit request' }).click();
    await expect(page.getByText('Refund requested. Awaiting approval.')).toBeVisible();
    await page.getByRole('link', { name: 'Refunds', exact: true }).click();
    await page.getByRole('button', { name: 'Approve refund' }).click();
    await expect(page.getByRole('status')).toContainText('Ready to execute');
    await page.getByLabel('Refund status').selectOption('approved');
    await page.getByRole('button', { name: 'Execute refund' }).click();
    await expect(page.getByRole('status')).toContainText('Failed');
    await page.getByLabel('Refund status').selectOption('failed');
    await expect(page.getByText('Bank declined refund')).toBeVisible();
    await page.getByRole('button', { name: 'Retry refund' }).click();
    await expect(page.getByRole('status')).toContainText('Complete');
    await page.getByLabel('Refund status').selectOption('complete');
    await expect(page.getByText('re_117_2')).toBeVisible();
});
