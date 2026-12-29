import { expect, test } from '@playwright/test';
import { E2E_USER, STORAGE_STATE } from './users';

// Prava prijava kroz formu, jednom; ostali testovi koriste tu sesiju.
test('prijava', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(E2E_USER.email);
    await page.getByLabel('Password', { exact: true }).fill(E2E_USER.password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL('/projects');
    await page.context().storageState({ path: STORAGE_STATE });
});
