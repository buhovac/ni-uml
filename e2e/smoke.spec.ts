import { expect, test } from '@playwright/test';
import { GUEST, NEW_USER } from './users';

test.use({ storageState: GUEST });

test('gost dolazi na prijavu, a ona nema link na ugašenu registraciju', async ({
    page,
}) => {
    for (const path of ['/', '/projects', '/editor', '/login']) {
        await page.goto(path);
        await expect(page).toHaveURL('/login');
        await expect(
            page.getByRole('heading', { level: 1, name: /log in/i }),
        ).toBeVisible();
        await expect(page.locator('a[href*="register"]')).toHaveCount(0);
    }
});

test('prijava, prazno stanje, postavke i odjava', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Email address').fill(NEW_USER.email);
    await page.getByLabel('Password', { exact: true }).fill(NEW_USER.password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();

    await expect(page).toHaveURL('/projects');
    await expect(
        page.getByRole('heading', { level: 1, name: 'Projects' }),
    ).toBeFocused();
    await expect(page.getByText('You have no projects yet.')).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link')).toHaveText(['Projects', 'Settings']);
    await expect(nav.getByRole('link', { name: 'Projects' })).toHaveAttribute(
        'aria-current',
        'page',
    );
    await nav.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL('/settings/profile');

    await page.getByRole('button', { name: 'E2E User' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page).toHaveURL('/login');
});

test('nepoznata adresa ima razumljivu poruku i za gosta', async ({ page }) => {
    const response = await page.goto('/nema-me');

    expect(response?.status()).toBe(404);
    await expect(
        page.getByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeVisible();
    await expect(
        page.getByRole('link', { name: 'Go to projects' }),
    ).toBeVisible();
});
