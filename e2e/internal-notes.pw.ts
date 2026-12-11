import { expect, test, type Page } from '@playwright/test';

const chat = {
    id: '11111111-1111-4111-8111-111111111111', reference: 'CG-NOTES', status: 'human_active',
    locale: 'en', assignedAdminId: 'holder', assignedAdminName: 'Jo Chan',
    createdAt: '2026-11-10T08:00:00Z', updatedAt: '2026-11-10T08:00:00Z',
};
const message = { id: 'message', sender: 'guest', body: 'When is check-in?', createdAt: chat.createdAt };

test('private drafts stay separate and another agent sees saved notes without a stream event', async ({ browser, page, baseURL }) => {
    const notes: { id: string; authorName: string; body: string; createdAt: string }[] = [];
    const writes: string[] = [];
    const reports: unknown[] = [];
    let failedSaveId: string | undefined;
    let failNextSave = true;

    async function openThread(desk: Page, user: string) {
        await desk.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL! }]);
        await desk.route('**/api/v2/**', async route => {
            const req = route.request();
            const url = new URL(req.url());
            const path = url.pathname.replace('/api/v2', '');
            if (req.method() === 'POST' && path === '/client-events' && !url.search) {
                reports.push(req.postDataJSON());
                return route.fulfill({ status: 204 });
            }
            if (req.method() !== 'GET') writes.push(`${req.method()} ${path}`);
            if (path === '/auth/me') return route.fulfill({ json: { user: {
                id: user, permissions: ['support.conversations.view', 'support.conversations.reply'],
            } } });
            if (path.endsWith('/stream')) return route.fulfill({ status: 204 });
            if (path.endsWith('/conversations')) return route.fulfill({ json: { data: [] } });
            if (path.endsWith(`/conversations/${chat.id}`)) return route.fulfill({ json: {
                data: { conversation: chat, canWrite: user === 'holder', messages: [message] },
            } });
            if (path === `/admin/support/conversations/${chat.id}/notes`) {
                if (req.method() === 'GET') return route.fulfill({ json: { data: { notes } } });
                if (failNextSave) {
                    failedSaveId = req.headers()['x-request-id'];
                    failNextSave = false;
                    return route.fulfill({ status: 503 });
                }
                const note = { id: 'note', body: req.postDataJSON().body, authorName: 'Jo Chan', createdAt: chat.updatedAt };
                notes.push(note);
                return route.fulfill({ status: 201, json: { data: { note } } });
            }
            return route.fulfill({ status: 404 });
        });
        await desk.goto(`/support?conversation=${chat.id}`);
    }

    const peer = await browser.newPage();
    try {
        await openThread(peer, 'colleague');
        await peer.getByRole('button', { name: 'Internal notes' }).click();
        await expect(peer.getByText('No internal notes yet.')).toBeVisible();
        await peer.getByRole('button', { name: 'Customer messages' }).click();

        await page.setViewportSize({ width: 375, height: 750 });
        // Include the sampled HTTP error report for the failed save on every run.
        await page.addInitScript(() => { Math.random = () => 0; });
        await openThread(page, 'holder');
        const reply = page.getByRole('textbox', { name: 'Reply to customer' });
        await reply.fill('I will check.');
        await page.getByRole('button', { name: 'Internal notes' }).click();
        await expect(page.getByText('Only visible to support staff')).toBeVisible();
        const draft = page.getByRole('textbox', { name: 'New internal note' });
        const save = page.getByRole('button', { name: 'Save note' });
        await draft.fill('   ');
        await expect(save).toBeDisabled();
        const privateText = 'Hotel confirmed late arrival.';
        await draft.fill(privateText);
        await draft.press('Enter');
        await page.getByRole('button', { name: 'Customer messages' }).click();
        await expect(reply).toHaveValue('I will check.');
        await page.getByRole('button', { name: 'Internal notes' }).click();
        await expect(draft).toHaveValue(`${privateText}\n`);
        await expect(reply).toBeHidden();
        await save.click();
        await expect(page.getByRole('region', { name: 'Internal notes' }).getByRole('alert')).toContainText('Could not save your note');
        await expect(draft).toHaveValue(`${privateText}\n`);
        await save.click();
        await expect(page.getByRole('list', { name: 'Saved notes' })).toContainText(privateText);
        await expect(draft).toHaveValue('');
        const peerNotes = peer.getByRole('button', { name: 'Internal notes' });
        await expect(peerNotes).toContainText('1 saved', { timeout: 15_000 });
        await expect(peer.getByRole('list', { name: 'Conversation transcript' })).not.toContainText(privateText);
        await peerNotes.click();
        await expect(peer.getByRole('list', { name: 'Saved notes' })).toContainText(privateText);

        await page.getByRole('button', { name: 'Customer messages' }).click();
        const transcript = page.getByRole('list', { name: 'Conversation transcript' });
        await expect(transcript).toContainText(message.body);
        await expect(transcript).not.toContainText(privateText);
        expect(writes).toEqual(Array(2).fill(`POST /admin/support/conversations/${chat.id}/notes`));
        expect(failedSaveId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
        expect(reports).toEqual([{ surface: 'staff', kind: 'http', requestId: failedSaveId }]);
    } finally {
        await peer.close();
    }
});
