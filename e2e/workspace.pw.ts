import { expect, test, type Page } from '@playwright/test';

const id = '11111111-1111-4111-8111-111111111111';
const conversation = {
    id, reference: 'CG-12345', status: 'waiting_human', locale: 'en',
    createdAt: '2026-10-10T08:00:00Z', updatedAt: '2026-10-10T08:05:00Z',
    customerEmail: 'traveller@example.test', urgency: 'critical', assignedAdminId: null, messageCount: 1,
};

async function staffSession(page: Page, url: string, role: 'admin' | 'support_agent', permissions: string[]) {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url, httpOnly: true }]);
    await page.route('**/api/v2/auth/me', route => route.fulfill({ json: {
        user: { fullName: 'Alex Morgan', email: 'alex@example.test', role, permissions },
    } }));
}

test('overview opens the selected waiting conversation for a read-only staff member', async ({ page, baseURL }) => {
    const noteRequests: string[] = [];
    page.on('request', req => {
        if (req.url().endsWith(`/${id}/notes`)) noteRequests.push(req.url());
    });
    await staffSession(page, baseURL!, 'admin', ['dashboard.view', 'support.conversations.view', 'bookings.view']);
    await page.route('**/api/v2/admin/stats?*', route => route.fulfill({ json: {
        totalBookings: 120, totalRevenue: 15000, currency: 'USD', activeUsers: 300, hotelDeals: 4,
    } }));
    await page.route('**/api/v2/admin/bookings?*', route => route.fulfill({ json: {
        bookings: [], total: 0, page: 1, totalPages: 1,
    } }));
    await page.route('**/api/v2/admin/support/conversations?*', route => route.fulfill({ json: { data: [conversation] } }));
    await page.route(`**/api/v2/admin/support/conversations/${id}`, route => route.fulfill({ json: { data: {
        conversation, canWrite: true, messages: [{
            id: 'first', sender: 'guest', body: 'Can you confirm my reservation?', createdAt: conversation.updatedAt,
        }],
    } } }));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
    await expect(page.getByText('120', { exact: true })).toBeVisible();
    await expect(page.getByText('No bookings recorded yet')).toBeVisible();
    await page.getByRole('link', { name: /traveller@example.test/ }).click();
    await expect(page.getByRole('list', { name: 'Conversation transcript' })).toContainText('Customer');
    await expect(page.getByText('Can you confirm my reservation?')).toBeVisible();
    await expect(page.getByText('Read-only.', { exact: false })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Reply to customer' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Internal notes' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Mine', exact: true })).toHaveCount(0);
    expect(noteRequests).toEqual([]);
});

test('a narrow desk keeps the queue, thread and navigation reachable', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 375, height: 750 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await staffSession(page, baseURL!, 'support_agent', ['support.conversations.view', 'support.conversations.reply']);
    const adminRequests: string[] = [];
    page.on('request', req => {
        if (req.url().includes('/api/v2/admin/')) adminRequests.push(req.url());
    });
    await page.route('**/api/v2/admin/support/stream', route => route.fulfill({ status: 204 }));
    await page.route('**/api/v2/admin/support/conversations?*', route => route.fulfill({ json: {
        data: route.request().url().includes('filter=mine') ? [] : [conversation],
    } }));
    await page.route(`**/api/v2/admin/support/conversations/${id}`, route => route.fulfill({ json: { data: {
        conversation, messages: [], canWrite: true,
    } } }));
    await page.route(`**/api/v2/admin/support/conversations/${id}/notes`, route => route.fulfill({ json: { data: { notes: [] } } }));
    await page.route(`**/api/v2/admin/support/conversations/${id}/messages`, route => {
        expect(route.request().postDataJSON()).toEqual({ body: 'Checking your booking now.' });
        return route.fulfill({ json: { data: { id: 'reply', sender: 'agent', body: 'Checking your booking now.' } } });
    });
    await page.goto('/');
    await page.getByRole('link', { name: /traveller@example.test/ }).click();
    await expect(page.getByRole('heading', { name: 'Waiting conversations' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Back to queue' })).toBeFocused();
    const reply = page.getByRole('textbox', { name: 'Reply to customer' });
    await reply.fill('Checking your booking now.');
    await page.getByRole('button', { name: 'Send reply' }).click();
    await expect(reply).toHaveValue('');
    await page.getByRole('link', { name: 'Back to queue' }).click();
    await expect(page.getByRole('link', { name: /traveller@example.test/ })).toBeFocused();
    await page.getByRole('link', { name: 'Mine', exact: true }).click();
    await expect(page.getByText('No conversations assigned to you')).toBeVisible();
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const drawer = page.getByRole('dialog', { name: 'Workspace navigation' });
    await expect(drawer.getByRole('link', { name: 'Inbox' })).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Payments' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);
    expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.goto('/payments');
    await expect(page.getByText('This account may not read payments.')).toBeVisible();
    expect(adminRequests.every(url => url.includes('/admin/support/'))).toBe(true);
});

test('a signed-out desk bookmark keeps its destination through the sign-in redirect', async ({ page }) => {
    await page.goto(`/admin/desk?conversation=${id}`);
    const login = new URL(page.url());
    expect(login.pathname).toBe('/login');
    expect(login.searchParams.get('next')).toBe(`/support?conversation=${id}`);
});

test('reads customer messages in English, opens the original, and retries a missing translation', async ({ page, baseURL }, info) => {
    await staffSession(page, baseURL!, 'support_agent', ['support.conversations.view']);
    const thread = `**/api/v2/admin/support/conversations/${id}`;
    const base = { sender: 'guest', createdAt: conversation.updatedAt, translatedLang: 'en' };
    let attempts = 0;
    await page.route('**/api/v2/admin/support/conversations?*', r => r.fulfill({ json: { data: [conversation] } }));
    await page.route(thread, r => r.fulfill({ json: { data: { conversation, canWrite: false, messages: [
        { ...base, id: 'preset', body: '支付出现问题', translatedBody: 'A payment problem', translationStatus: 'translated' },
        { ...base, id: 'custom', body: '可以更改我的日期吗？', needsEnglishTranslation: attempts < 2,
            translatedBody: attempts >= 2 ? 'Can I change my dates?' : null, translationStatus: attempts >= 2 ? 'translated' : 'untranslated' },
        { ...base, id: 'english', body: 'Thank you!', translatedBody: null, translatedLang: null, translationStatus: null },
    ] } } }));
    await page.route(thread + '/messages/custom/translation', r => {
        expect(r.request().method()).toBe('POST');
        attempts++;
        return r.fulfill({ status: attempts === 1 ? 503 : 200, json: { success: attempts > 1 } });
    });
    await page.goto(`/support?conversation=${id}`);
    const transcript = page.getByRole('list', { name: 'Conversation transcript' });
    const payment = transcript.getByRole('listitem').filter({ hasText: 'A payment problem' });
    await expect(payment.getByText('A payment problem')).toBeVisible();
    await expect(payment.getByText('支付出现问题')).toBeHidden();
    await payment.getByText('Show original').click();
    await expect(payment.getByText('支付出现问题')).toBeVisible();
    const retry = transcript.getByRole('button', { name: 'Retry translation' });
    await retry.click();
    await expect(retry).toBeEnabled();
    await expect(transcript.getByText('可以更改我的日期吗？')).toBeVisible();
    await retry.click();
    await expect(transcript.getByText('Can I change my dates?')).toBeVisible();
    await expect(transcript.getByRole('button', { name: 'Retry translation' })).toHaveCount(0);
    await expect(transcript.getByText('Thank you!')).toBeVisible();
    await transcript.evaluate(el => { el.scrollTop = 0; });
    await transcript.screenshot({ path: info.outputPath('inbox-translation.png') });
});
