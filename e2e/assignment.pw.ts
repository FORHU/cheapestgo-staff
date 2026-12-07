import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, expect, type Browser, type Page } from '@playwright/test';

const people = [
    { id: 'manager', name: 'Mina Park' },
    { id: 'agent', name: 'Jo Chan' },
    { id: 'colleague', name: 'Kim Tan' },
];
const chat = { id: '72fe76be-ea7e-4d06-8e1c-d74702c7d063', reference: 'CS-100', status: 'waiting_human', locale: 'en',
    customerEmail: 'traveler@example.test', urgency: 'normal', messageCount: 1,
    createdAt: '2026-01-13T09:00:00Z', updatedAt: '2026-01-13T09:00:00Z' };

test('a manager gives and reassigns a chat; an agent watches Mine and returns it', async ({ browser, baseURL }) => {
    let holder: string | null = null;
    let finishFirstMineRead: (() => Promise<void>) | undefined;
    const streams = new Set<ServerResponse>();
    const rosterRequests: string[] = [];
    const events = createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Access-Control-Allow-Origin': baseURL!,
            'Access-Control-Allow-Credentials': 'true', 'Cache-Control': 'no-cache' });
        streams.add(res);
        res.write('event: open\ndata: {}\n\n');
        req.on('close', () => streams.delete(res));
    });
    await new Promise<void>(resolve => events.listen(0, '127.0.0.1', resolve));

    async function desk(id: string) {
        const page = await signedInPage(browser, baseURL!);
        const manager = id === 'manager';
        await page.route('**/api/v2/**', async route => {
            const url = new URL(route.request().url());
            const path = url.pathname.replace('/api/v2', '');
            const conversation = { ...chat, assignedAdminId: holder,
                assignedAdminName: people.find(p => p.id === holder)?.name ?? null };
            if (path === '/auth/me') return route.fulfill({ json: { user: { id, role: manager ? 'support_manager' : 'support_agent',
                permissions: ['support.conversations.view', 'support.conversations.reply', ...(manager ? ['support.conversations.assign'] : [])] } } });
            if (path.endsWith('/stream')) return route.fulfill({ status: 307,
                headers: { location: `http://127.0.0.1:${(events.address() as AddressInfo).port}/stream` } });
            if (path.endsWith('/agents')) {
                rosterRequests.push(id);
                return route.fulfill({ json: { data: { agents: people } } });
            }
            if (path.endsWith('/conversations')) {
                const filter = url.searchParams.get('filter');
                const visible = filter === 'mine' ? holder === id : filter === 'assigned' ? !!holder : !holder;
                const snapshot = { data: visible ? [conversation] : [] };
                if (id === 'agent' && filter === 'mine' && !finishFirstMineRead) {
                    // Let the assignment event overtake the initial, empty Mine snapshot.
                    finishFirstMineRead = () => route.fulfill({ json: snapshot });
                    return;
                }
                return route.fulfill({ json: snapshot });
            }
            if (path.endsWith(`/conversations/${chat.id}`)) return route.fulfill({ json: {
                data: { conversation, messages: [], canWrite: holder === id },
            } });
            if (path.endsWith(`/conversations/${chat.id}/notes`)) return route.fulfill({ json: { data: { notes: [] } } });
            if (path.endsWith('/assign') || path.endsWith('/return')) {
                if (path.endsWith('/assign')) {
                    expect(id).toBe('manager');
                    holder = route.request().postDataJSON().toAdminId;
                } else {
                    expect(id).toBe(holder);
                    expect(route.request().postData()).toBeNull();
                    holder = null;
                }
                const event = JSON.stringify({ conversationId: chat.id, messageId: null });
                for (const stream of streams) stream.write(`event: support\ndata: ${event}\n\n`);
                return route.fulfill({ json: { success: true } });
            }
            return route.fulfill({ status: 404 });
        });
        await page.goto(`${baseURL}/support`);
        await expect(page.getByRole('status').filter({ hasText: 'Live' })).toBeVisible();
        return page;
    }

    const row = (page: Page) => page.getByRole('link', { name: /CS-100/ });
    try {
        const manager = await desk('manager');
        const agent = await desk('agent');
        await row(manager).click();
        await row(agent).click();
        // Mine preserves the selected thread once the client-side navigation has finished.
        await expect(agent.getByRole('region', { name: 'Selected conversation' })).toContainText('Unassigned');
        await expect(agent.getByRole('button', { name: /^(Reassign|Assign|Return to queue)$/ })).toHaveCount(0);
        await agent.getByRole('link', { name: 'Mine', exact: true }).click();
        await expect.poll(() => !!finishFirstMineRead).toBe(true);

        await manager.getByRole('button', { name: 'Assign', exact: true }).click();
        const picker = manager.getByRole('combobox', { name: 'Assign to' });
        await expect(picker.getByRole('option', { name: 'Mina Park' })).toHaveCount(0);
        await picker.selectOption('agent');
        await manager.getByRole('button', { name: 'Confirm assignment' }).click();
        await expect(row(agent)).toContainText('Assigned to Jo Chan', { timeout: 1000 });
        await finishFirstMineRead!();
        await expect(agent.getByText('Assigned to Jo Chan', { exact: true })).toHaveCount(2);

        await manager.getByRole('button', { name: 'Reassign' }).click();
        await expect(picker.getByRole('option', { name: 'Jo Chan' })).toHaveCount(0);
        await picker.selectOption('colleague');
        await manager.getByRole('button', { name: 'Confirm assignment' }).click();
        await expect(row(agent)).toHaveCount(0, { timeout: 1000 });
        await expect(agent.getByText('Assigned to Kim Tan', { exact: true })).toBeVisible();
        await expect(agent.getByRole('button', { name: 'Return to queue' })).toHaveCount(0);

        await manager.getByRole('button', { name: 'Reassign' }).click();
        await picker.selectOption('agent');
        await manager.getByRole('button', { name: 'Confirm assignment' }).click();
        await agent.getByRole('button', { name: 'Return to queue' }).click();
        await expect(row(manager)).toContainText('Unassigned', { timeout: 1000 });
        await expect(row(agent)).toHaveCount(0);
        expect(rosterRequests).toContain('manager');
        expect(rosterRequests).not.toContain('agent');

        // Change the assignment while disconnected. The new connection gets only its
        // subscription acknowledgement, so the queue must recover without replay.
        for (const stream of streams) stream.end();
        holder = 'agent';
        await expect(agent.getByRole('status')).toContainText('Reconnecting');
        await expect(agent.getByRole('status')).toContainText('Live', { timeout: 15_000 });
        await expect(row(agent)).toContainText('Assigned to Jo Chan');
    } finally {
        for (const stream of streams) stream.end();
        events.close();
    }
});

async function signedInPage(browser: Browser, baseURL: string) {
    const page = await browser.newPage();
    await page.context().addCookies([{ name: 'access_token', value: 'browser-test', url: baseURL }]);
    return page;
}
