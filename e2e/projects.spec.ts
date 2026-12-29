import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Svi testovi dijele korisnika, pa svaki radi samo sa svojim nazivima.
const unique = (name: string) => `${name} ${test.info().testId}`;
const row = (page: Page, name: string) =>
    page.getByRole('listitem').filter({ hasText: name });

async function create(page: Page, kind: 'project' | 'diagram', name: string) {
    await page.getByLabel(`New ${kind} name`).fill(name);
    await page.keyboard.press('Enter');
}

async function openNewProject(page: Page, name: string) {
    await page.goto('/projects');
    await create(page, 'project', name);
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeFocused();
}

test('projekt i dijagrami: stvaranje, preimenovanje, brisanje, samo tipkovnicom', async ({
    page,
}) => {
    const project = unique('Webshop');

    await page.goto('/projects');
    await create(page, 'project', project);
    // Fokus je na novom projektu, pa ga Enter otvara.
    await expect(page.getByRole('link', { name: project })).toBeFocused();
    await expect(page.getByRole('status')).toHaveText(`${project} created.`);
    await expect(page.getByLabel('New project name')).toHaveValue('');
    await page.keyboard.press('Enter');

    await expect(page).toHaveTitle(new RegExp(`^${project}`));
    await expect(
        page.getByRole('heading', { level: 1, name: project }),
    ).toBeFocused();
    await expect(page.getByText('no diagrams yet')).toBeVisible();

    await create(page, 'diagram', 'Checkout');
    await expect(page.getByText('Checkout', { exact: true })).toBeFocused();
    await expect(row(page, 'Checkout')).toContainText('Use case diagram');
    await create(page, 'diagram', 'Payment');
    await expect(page.getByText('Payment', { exact: true })).toBeFocused();

    // Preimenovanje: fokus je u polju, a poslije se vraća na isto dugme.
    await page.getByRole('button', { name: 'Rename Checkout' }).focus();
    await page.keyboard.press('Enter');
    await expect(
        page.getByLabel('Diagram name', { exact: true }),
    ).toBeFocused();
    await page.getByLabel('Diagram name', { exact: true }).fill('Order');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
        page.getByRole('button', { name: 'Rename Order' }),
    ).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Renamed to Order.');

    // Escape odustaje od brisanja i vraća fokus.
    const deleteOrder = page.getByRole('button', { name: 'Delete Order' });
    await deleteOrder.focus();
    await page.keyboard.press('Enter');
    await expect(
        page.getByRole('dialog', { name: 'Delete “Order”?' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(deleteOrder).toBeFocused();

    // Brisanje: fokus ide na susjednu stavku, a nakon zadnje na naslov.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(row(page, 'Order')).toHaveCount(0);
    await expect(page.getByText('Payment', { exact: true })).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Order deleted.');

    await page.getByRole('button', { name: 'Delete Payment' }).click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete', exact: true })
        .click();
    await expect(page.getByText('no diagrams yet')).toBeVisible();
    await expect(
        page.getByRole('heading', { level: 1, name: project }),
    ).toBeFocused();

    // Stanje je na serveru, ne samo na ekranu.
    await page.reload();
    await expect(page.getByText('no diagrams yet')).toBeVisible();
});

test('projekt: preimenovanje i brisanje', async ({ page }) => {
    const name = unique('Staro');
    const renamed = unique('Novo');

    await page.goto('/projects');
    await create(page, 'project', name);
    await page.getByRole('button', { name: `Rename ${name}` }).click();
    await page.getByLabel('Project name', { exact: true }).fill(renamed);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('link', { name: renamed })).toBeVisible();

    await page.getByRole('button', { name: `Delete ${renamed}` }).click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete', exact: true })
        .click();
    // Status, a ne popis: dok je dijalog otvoren, popis je skriven i getByRole.
    await expect(page.getByRole('status')).toHaveText(`${renamed} deleted.`);
    await expect(row(page, renamed)).toHaveCount(0);

    await page.reload();
    await expect(page.getByLabel('New project name')).toBeVisible();
    await expect(row(page, renamed)).toHaveCount(0);
});

test('povratak na popis pokazuje i upravo stvoreni projekt', async ({
    page,
}) => {
    const name = unique('Povratak');

    await openNewProject(page, name);
    await page.goBack();
    await expect(page.getByRole('link', { name })).toBeVisible();
});

test('greške: prazno ime uz polje, a mreža, 413 i 404 kao poruka', async ({
    page,
}) => {
    await openNewProject(page, unique('Greske'));

    const input = page.getByLabel('New diagram name');
    await create(page, 'diagram', '');
    await expect(input).toBeFocused();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(
        'The name field is required.',
    );

    const alert = (text: string) =>
        page.getByRole('alert').filter({ hasText: text });

    await page.route('**/api/**', (route) => route.abort());
    await create(page, 'diagram', 'Prvi');
    await expect(alert('could not be reached')).toBeVisible();
    // Uneseno ime ostaje za novi pokušaj.
    await expect(input).toHaveValue('Prvi');
    await page.unroute('**/api/**');

    await page.route('**/api/**', (route) =>
        route.fulfill({ status: 413, body: '<html></html>' }),
    );
    await page.keyboard.press('Enter');
    await expect(alert('too large')).toBeVisible();
    await page.unroute('**/api/**');

    await page.keyboard.press('Enter');
    await expect(row(page, 'Prvi')).toBeVisible();

    // Dijagram je u međuvremenu obrisan drugdje.
    await page.route('**/api/**', (route) =>
        route.fulfill({ status: 404, json: { message: 'Not found.' } }),
    );
    await page.getByRole('button', { name: 'Delete Prvi' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('no longer exists');
});

test('"Skip to main content" je prvi na redu i vodi na sadržaj', async ({
    page,
}) => {
    await page.goto('/projects');
    await page.keyboard.press('Tab');
    await expect(
        page.getByRole('link', { name: 'Skip to main content' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
});

for (const colorScheme of ['light', 'dark'] as const) {
    test(`struktura i kontrast, tema ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        const name = unique('Kontrast');
        await openNewProject(page, name);
        await create(page, 'diagram', 'Prvi');
        await expect(row(page, 'Prvi')).toBeVisible();

        for (const landmark of ['main', 'navigation'] as const) {
            await expect(page.getByRole(landmark).first()).toBeVisible();
        }
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(page.getByRole('heading')).toHaveText([name, 'Diagrams']);

        // Sve što prima fokus tipkovnicom mora imati ime.
        for (const role of ['button', 'link', 'textbox'] as const) {
            for (const control of await page.getByRole(role).all()) {
                await expect(control).toHaveAccessibleName(/\S/);
            }
        }

        expect(await lowContrastTexts(page)).toEqual([]);
        await page.getByRole('button', { name: 'Delete Prvi' }).click();
        await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
        expect(await lowContrastTexts(page)).toEqual([]);
    });
}

/** Vidljivi tekstovi s kontrastom ispod 4.5:1 (WCAG 1.4.3, normalan tekst). */
function lowContrastTexts(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const context = document
            .createElement('canvas')
            .getContext('2d', { willReadFrequently: true })!;

        // Canvas slaže poluprozirne boje i razumije svaki CSS zapis boje.
        const pixel = (colors: string[]) => {
            context.clearRect(0, 0, 1, 1);

            for (const color of colors) {
                context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
            }

            return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const luminance = (rgb: number[]) => {
            const [r, g, b] = rgb.map((value) => {
                const c = value / 255;

                return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            });

            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };

        const scope = document.querySelector('[role=dialog]') ?? document.body;

        return [...scope.querySelectorAll<HTMLElement>('*')]
            .filter(
                (element) =>
                    !element.closest('.sr-only') &&
                    element.checkVisibility({ visibilityProperty: true }) &&
                    [...element.childNodes].some(
                        (node) =>
                            node.nodeType === Node.TEXT_NODE &&
                            node.textContent!.trim() !== '',
                    ),
            )
            .flatMap((element) => {
                const backgrounds: string[] = [];

                for (
                    let parent: Element | null = element;
                    parent;
                    parent = parent.parentElement
                ) {
                    backgrounds.unshift(
                        getComputedStyle(parent).backgroundColor,
                    );
                }

                const background = luminance(pixel(backgrounds));
                const text = luminance(
                    pixel([...backgrounds, getComputedStyle(element).color]),
                );
                const ratio =
                    (Math.max(background, text) + 0.05) /
                    (Math.min(background, text) + 0.05);

                return ratio < 4.5
                    ? [`${element.textContent!.trim()}: ${ratio.toFixed(2)}`]
                    : [];
            });
    });
}
