import { expect, test } from '@playwright/test'

// Etapa 0 smoke: Laravel servira stranicu i Vue/Inertia se mounta.
test('welcome stranica se učitava i rendera Vue aplikaciju', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#app')).toBeAttached()
})

test('nema linkova na ugašenu javnu registraciju', async ({ page }) => {
    for (const path of ['/', '/login']) {
        await page.goto(path);
        await expect(page.getByText(/log in/i).first()).toBeVisible();
        await expect(page.locator('a[href*="register"]')).toHaveCount(0);
    }
});
