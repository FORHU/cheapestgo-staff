import { expect, test, type Page, type Request } from '@playwright/test';

const chat = {
    id: '11200000-0000-4000-8000-000000000000', reference: 'CG-FILES', status: 'human_active',
    locale: 'en', assignedAdminId: 'holder', createdAt: '2026-11-11T10:30:00Z', updatedAt: '2026-11-11T10:30:00Z',
};
const receipt = { id: 'receipt-id', fileName: 'receipt.pdf', contentType: 'application/pdf', sizeBytes: 80, uploadedByType: 'guest', bytesDeleted: false };
const expired = { ...receipt, id: 'old-id', fileName: 'old-ticket.pdf', bytesDeleted: true };
const message = { id: 'm1', sender: 'guest', body: 'Here are my receipts.', createdAt: chat.createdAt, attachments: [receipt, expired] };
const voucher = { name: 'voucher.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nFixture voucher') };

async function readUpload(request: Request) {
    const body = new Response(Uint8Array.from(request.postDataBuffer()!), {
        headers: { 'content-type': request.headers()['content-type'] },
    });
    return (await body.formData()).get('file') as File;
}

async function openDesk(page: Page, baseURL: string, canWrite = true) {
    await page.context().addCookies([{ name: 'access_token', value: 'fixture', url: baseURL }]);
    await page.route('**/api/v2/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: {
            id: 'holder', permissions: ['support.conversations.view', 'support.conversations.reply'],
        } } });
        if (path.endsWith('/stream')) return route.fulfill({ status: 204 });
        if (path.endsWith('/notes')) return route.fulfill({ json: { data: { notes: [] } } });
        if (path.endsWith('/conversations')) return route.fulfill({ json: { data: [] } });
        if (path.endsWith(`/conversations/${chat.id}`)) {
            return route.fulfill({ json: { data: { conversation: chat, messages: [message], canWrite } } });
        }
        return route.fallback();
    });
    await page.goto(`/support?conversation=${chat.id}`);
}

test('retries uploads and replies independently, keeping the draft and confirmed attachment IDs', async ({ page, baseURL }) => {
    let finishUpload!: () => void;
    const holdUpload = new Promise<void>(resolve => { finishUpload = resolve; });
    const uploads: string[] = [];
    const replies: unknown[] = [];
    await page.route(`**/conversations/${chat.id}/attachments`, async route => {
        const file = await readUpload(route.request());
        expect(await file.text()).toBe(voucher.buffer.toString());
        uploads.push(file.name);
        if (uploads.length === 1) {
            await holdUpload;
            return route.fulfill({ status: 503, json: { message: 'Storage temporarily unavailable.' } });
        }
        return route.fulfill({ status: 201, json: { data: { ...receipt, id: 'voucher-id' } } });
    });
    await page.route(`**/conversations/${chat.id}/messages`, async route => {
        replies.push(route.request().postDataJSON());
        if (replies.length === 1) return route.fulfill({ status: 503 });
        return route.fulfill({ status: 201, json: { data: { ...message, sender: 'agent' } } });
    });
    await page.setViewportSize({ width: 375, height: 750 });
    await openDesk(page, baseURL!);
    const draft = page.getByRole('textbox', { name: 'Reply to customer' });
    const send = page.getByRole('button', { name: 'Send reply' });
    await draft.fill('Your voucher is attached.');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Attach files' }).click();
    await (await chooser).setFiles(voucher);
    await expect(page.getByRole('progressbar', { name: 'Uploading voucher.pdf' })).toBeVisible();
    await expect(send).toBeDisabled();
    await draft.press('Enter');
    finishUpload();
    await expect(page.getByText('Storage temporarily unavailable.')).toBeVisible();
    await expect(draft).toHaveValue('Your voucher is attached.');
    await expect(send).toBeDisabled();
    expect(replies).toEqual([]);
    await page.getByRole('button', { name: 'Retry voucher.pdf' }).click();
    await expect(page.getByText('Ready to send')).toBeVisible();
    await send.click();
    const thread = page.getByRole('region', { name: 'Selected conversation' });
    await expect(thread.getByRole('alert')).toContainText('That did not send.');
    await expect(draft).toHaveValue('Your voucher is attached.');
    await expect(page.getByText('Ready to send')).toBeVisible();
    await draft.press('Enter');
    await expect(draft).toHaveValue('');
    await expect(page.getByRole('list', { name: 'Files for this reply' })).toHaveCount(0);
    expect(uploads).toEqual([voucher.name, voucher.name]);
    expect(replies).toEqual(Array(2).fill({ body: 'Your voucher is attached.', attachmentIds: ['voucher-id'] }));
});

test('limits the selection and sends only files still attached', async ({ page, baseURL }) => {
    let uploads = 0;
    await page.route(`**/conversations/${chat.id}/attachments`, async route => {
        uploads++;
        const file = await readUpload(route.request());
        return route.fulfill({ status: 201, json: { data: { id: `id-${file.name}` } } });
    });
    await openDesk(page, baseURL!);
    const pick = page.getByLabel('Choose attachments');
    const alert = page.getByRole('region', { name: 'Selected conversation' }).getByRole('alert');
    const files = Array.from({ length: 6 }, (_, i) => ({ ...voucher, name: `page-${i}.pdf` }));
    await pick.setInputFiles(files);
    await expect(alert).toContainText('up to 5 files');
    await pick.setInputFiles({ ...voucher, buffer: Buffer.alloc(0) });
    await expect(alert).toContainText('is empty');
    await pick.setInputFiles({ ...voucher, buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
    await expect(alert).toContainText('exceeds 10 MB');
    expect(uploads).toBe(0);
    await pick.setInputFiles(files.slice(0, 5));
    await expect(page.getByText('Ready to send')).toHaveCount(5);
    await expect(page.getByRole('button', { name: 'Attach files' })).toBeDisabled();
    const send = page.getByRole('button', { name: 'Send reply' });
    await expect(send).toBeDisabled();
    const list = page.getByRole('list', { name: 'Files for this reply' });
    // Remove every file but the last. Network completion order is independent of selection order.
    for (const file of files.slice(0, 4)) await list.getByRole('button', { name: `Remove ${file.name}` }).click();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Attach files' })).toBeEnabled();
    await page.getByRole('textbox', { name: 'Reply to customer' }).fill('One file');
    await page.route(`**/conversations/${chat.id}/messages`, async route => {
        const { attachmentIds } = route.request().postDataJSON();
        expect(attachmentIds).toEqual(['id-page-4.pdf']);
        return route.fulfill({ status: 201, json: { data: message } });
    });
    await send.click();
    await expect(list).toHaveCount(0);
});

test('a read-only transcript opens a customer file via the staff route and keeps an expired filename', async ({ page, baseURL }) => {
    await openDesk(page, baseURL!, false);
    const transcript = page.getByRole('list', { name: 'Conversation transcript' });
    const file = transcript.getByRole('link', { name: /receipt\.pdf/ });
    const path = `/api/v2/admin/support/attachments/${receipt.id}`;
    await expect(file).toHaveAttribute('href', path);
    await page.context().route(`**${path}`, route => route.fulfill({ contentType: 'text/plain', body: 'Fixture receipt' }));
    const newTab = page.waitForEvent('popup');
    await file.click();
    const opened = await newTab;
    await expect(opened).toHaveURL(`${baseURL}${path}`);
    await expect(opened.locator('body')).toContainText('Fixture receipt');
    await expect(transcript.getByText('old-ticket.pdf · File expired')).toBeVisible();
    await expect(transcript.getByRole('link')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Attach files' })).toHaveCount(0);
});
