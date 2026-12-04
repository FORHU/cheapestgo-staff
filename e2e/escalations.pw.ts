import { expect, test, type Page } from '@playwright/test';

const chat = { id: '11300000-0000-4000-8000-000000000001', reference: 'CS-FIN', status: 'human_active',
    assignedAdminId: 'agent', locale: 'en', createdAt: '2026-12-02T03:00:00Z', updatedAt: '2026-12-02T03:00:00Z' };
const message = { id: 'customer-message', sender: 'guest', body: 'Please check my receipt.', createdAt: chat.createdAt };
const example = { id: 'case-1', conversationId: chat.id, reference: chat.reference, department: 'finance', reason: 'Check the settlement.',
    status: 'open', createdAt: chat.createdAt, requestedBy: 'Jo Tan', handledBy: null as string | null, handledAt: null as string | null };

async function session(page: Page, baseURL: string, permissions: string[]) {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: { id: 'agent', permissions } } });
        if (path.endsWith('/stream')) return route.fulfill({ status: 204 });
        if (path.endsWith('/notes')) return route.fulfill({ json: { data: { notes: [] } } });
        if (path.endsWith('/conversations')) return route.fulfill({ json: { data: [] } });
        if (path.endsWith(chat.id)) return route.fulfill({ json: { data: { conversation: chat, messages: [message],
            canWrite: permissions.includes('support.conversations.reply') } } });
        return route.fallback();
    });
}

test('an agent keeps the public draft and retries a private escalation from the thread', async ({ page, baseURL }) => {
    const items: typeof example[] = [];
    let attempts = 0;
    await page.route(`**/conversations/${chat.id}/escalations`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: { data: items } });
        expect(route.request().postDataJSON()).toEqual({ department: 'finance', reason: example.reason });
        if (++attempts === 1) return route.fulfill({ status: 503 });
        items.push(example);
        return route.fulfill({ status: 201, json: { data: example } });
    });
    await session(page, baseURL!, ['support.conversations.view', 'support.conversations.reply', 'support.conversations.escalate']);
    await page.setViewportSize({ width: 375, height: 750 });
    await page.goto(`/support?conversation=${chat.id}`);
    const draft = page.getByLabel('Reply to customer');
    await draft.fill('I will check.');
    const tab = page.getByRole('button', { name: 'Escalations', exact: true });
    await tab.click();
    const panel = page.getByRole('region', { name: 'Conversation escalations' });
    await expect(panel.getByText('No department escalations yet.')).toBeVisible();
    const select = panel.getByLabel('Send to department');
    await expect(select.locator('option')).toHaveText(['Choose a department', 'Support Manager', 'Finance', 'Operations']);
    await select.selectOption('finance');
    const send = panel.getByRole('button', { name: 'Send escalation' });
    await expect(send).toBeDisabled();
    await panel.getByLabel('Reason for escalation').fill(example.reason);
    await send.click();
    await expect(panel.getByRole('alert')).toContainText('Could not send');
    await expect(panel.getByLabel('Reason for escalation')).toHaveValue(example.reason);
    await send.click();
    await expect(panel.getByRole('list')).toContainText(example.reason);
    await expect(panel.getByRole('list')).toContainText('Open');
    await select.selectOption('finance');
    await expect(panel.getByText('This department already has an open escalation.')).toBeVisible();
    await page.getByRole('button', { name: 'Customer messages' }).click();
    await expect(draft).toHaveValue('I will check.');
    await expect(page.getByRole('list', { name: 'Conversation transcript' })).not.toContainText(example.reason);
});

test('a receiving department lands on its queue, reads the conversation and marks the referral handled', async ({ page, baseURL }) => {
    let item = { ...example };
    await page.route('**/admin/support/escalations?**', route => {
        const status = new URL(route.request().url()).searchParams.get('status');
        return route.fulfill({ json: { data: { department: 'finance', items: status === item.status ? [item] : [], hasMore: false } } });
    });
    await page.route(`**/escalations/${item.id}/handle`, route => {
        item = { ...item, status: 'handled', handledBy: 'Mia Lim', handledAt: chat.updatedAt };
        return route.fulfill({ json: { data: item } });
    });
    await session(page, baseURL!, ['support.escalations.receive']);
    await page.goto('/');
    await expect(page).toHaveURL(/\/escalations$/);
    await expect(page.getByText('Finance queue')).toBeVisible();
    const list = page.getByRole('list', { name: 'Department escalations' });
    await expect(list).toContainText(example.reason);
    await list.getByRole('button', { name: 'View conversation' }).click();
    await expect(page.getByRole('list', { name: 'Conversation transcript' })).toContainText(message.body);
    await expect(page.getByLabel('Reply to customer')).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to escalations' }).click();
    await list.getByRole('button', { name: 'Mark handled' }).click();
    await expect(page.getByText('No open escalations on this page.')).toBeVisible();
    await page.getByRole('button', { name: 'Handled', exact: true }).click();
    await expect(list).toContainText('Handled by Mia Lim');
});
