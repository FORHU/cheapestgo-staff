import { expect, type Page } from '@playwright/test';

export async function confirmAction(page: Page, action: string, phrase: string, details: string[] = []) {
    const dialog = page.getByRole('dialog', { name: action, exact: true });
    const submit = dialog.getByRole('button', { name: action, exact: true });
    await expect(submit).toBeDisabled();
    for (const detail of details) await expect(dialog).toContainText(detail);
    await dialog.getByRole('textbox').fill(phrase);
    await submit.click();
    await expect(dialog).toHaveCount(0);
}
