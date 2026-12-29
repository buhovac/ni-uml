import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { a11yViolations, openNewDiagram } from './helpers';
import { GUEST, SESSION_USER } from './users';

test.use({ viewport: { width: 1440, height: 900 } });

const elements = (page: Page) => page.locator('[data-element-type]');
const connections = (page: Page) => page.locator('[data-connection-type]');
const status = (page: Page) => page.getByTestId('save-status');
const saveButton = (page: Page) =>
    page.getByRole('button', { name: 'Save', exact: true });
const leaveDialog = (page: Page) =>
    page.getByRole('dialog', { name: 'Leave without saving?' });
const addActor = (page: Page) =>
    page.getByRole('button', { name: 'Actor', exact: true }).click();

async function model(page: Page) {
    const json = await page.getByTestId('debug-panel-json').textContent();

    return JSON.parse(json!);
}

test('spremljeni elementi i veza ostaju nakon osvježavanja', async ({
    page,
}) => {
    const project = await openNewDiagram(page, 'Naručivanje');

    await expect(
        page.getByRole('heading', { level: 1, name: 'Naručivanje' }),
    ).toBeFocused();
    await expect(status(page)).toHaveText('No unsaved changes');
    await expect(saveButton(page)).toHaveAttribute('aria-disabled', 'true');

    await addActor(page);
    await page.getByTestId('toolbar-add-uml.use-case').click();
    await page
        .locator('[data-element-type="uml.actor"] .vue-flow__handle-right')
        .dragTo(
            page.locator(
                '[data-element-type="uml.use-case"] .vue-flow__handle-left',
            ),
        );
    await expect(connections(page)).toHaveCount(1);
    await page.getByLabel('Snap to grid').uncheck();
    await expect(status(page)).toHaveText('Unsaved changes');

    await saveButton(page).click();
    await expect(status(page)).toHaveText(/^Saved at \d+:\d+/);
    await expect(saveButton(page)).toBeFocused();

    // Undo do spremljenog stanja je čisto, a prečac sprema novu izmjenu.
    await addActor(page);
    await expect(status(page)).toHaveText('Unsaved changes');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(status(page)).toHaveText(/^Saved at/);
    await addActor(page);
    await page.keyboard.press('ControlOrMeta+s');
    await expect(status(page)).toHaveText(/^Saved at/);

    const saved = await model(page);
    await page.reload();
    await expect(elements(page)).toHaveCount(3);
    await expect(connections(page)).toHaveCount(1);
    await expect(page.getByLabel('Snap to grid')).not.toBeChecked();
    expect(await model(page)).toEqual(saved);
    await expect(page.getByTestId('undo-button')).toBeDisabled();

    await page
        .getByRole('link', { name: `Back to project ${project}` })
        .click();
    await expect(
        page.getByRole('heading', { level: 1, name: project }),
    ).toBeFocused();
});

test('Back nikad ne otvara staru verziju spremljenog dijagrama', async ({
    page,
}) => {
    const project = await openNewDiagram(page);
    const back = page.getByRole('link', { name: `Back to project ${project}` });

    await back.click();
    await page.getByRole('link', { name: 'Dijagram', exact: true }).click();
    await addActor(page);
    await saveButton(page).click();
    await expect(status(page)).toHaveText(/^Saved at/);

    // Prvi ulaz u editor je iz vremena kad je dijagram bio prazan.
    await page.goBack();
    await expect(page.getByLabel('New diagram name')).toBeVisible();
    await page.goBack();
    await expect(elements(page)).toHaveCount(1);
    await expect(status(page)).toHaveText('No unsaved changes');

    // Isto i nakon osvježavanja, kad je preglednik zapamtio historiju.
    await page.reload();
    await page.goForward();
    await expect(page.getByLabel('New diagram name')).toBeVisible();
    await page.goForward();
    await expect(elements(page)).toHaveCount(1);
});

test('izlaz s nespremljenim promjenama traži potvrdu', async ({ page }) => {
    const project = await openNewDiagram(page);
    const link = page.getByRole('link', { name: `Back to project ${project}` });
    const editorUrl = page.url();

    await addActor(page);
    await page.locator('[data-element-type="uml.actor"]').click();

    // Link: Escape ostaje, fokus se vraća.
    await link.click();
    await expect(leaveDialog(page)).toBeVisible();
    await expect(
        page.getByRole('button', { name: 'Keep editing' }),
    ).toBeFocused();
    // Prečaci editora ne rade ispod dijaloga.
    await page.keyboard.press('Delete');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await a11yViolations(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(leaveDialog(page)).toHaveCount(0);
    await expect(link).toBeFocused();
    await expect(elements(page)).toHaveCount(1);

    // Tipka Back: ostajemo, i to na adresi editora.
    await page.goBack();
    await expect(leaveDialog(page)).toBeVisible();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(leaveDialog(page)).toHaveCount(0);
    expect(page.url()).toBe(editorUrl);
    await expect(elements(page)).toHaveCount(1);

    // Osvježavanje: upozorenje preglednika.
    const warning = page.waitForEvent('dialog');
    const reload = page.reload({ timeout: 2000 }).catch(() => null);
    const dialog = await warning;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
    await reload;
    await expect(elements(page)).toHaveCount(1);

    // Ponovo Back, ovaj put zaista odlazimo.
    await page.goBack();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(
        page.getByRole('heading', { level: 1, name: project }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);

    // Stranica je upotrebljiva, a promjena nije spremljena.
    await page.getByRole('link', { name: 'Dijagram', exact: true }).click();
    await expect(status(page)).toHaveText('No unsaved changes');
    await expect(elements(page)).toHaveCount(0);

    // Odlazak preko linka.
    await addActor(page);
    await page
        .getByRole('link', { name: `Back to project ${project}` })
        .click();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await expect(
        page.getByRole('heading', { level: 1, name: project }),
    ).toBeVisible();
});

test('nedovršen unos u polju se računa kao nespremljena promjena', async ({
    page,
}) => {
    await openNewDiagram(page);
    await addActor(page);
    await page.locator('[data-element-type="uml.actor"]').click();
    await saveButton(page).click();
    await expect(status(page)).toHaveText(/^Saved at/);

    await page.getByLabel('Name', { exact: true }).fill('Klijent');
    await page.goBack();
    await expect(leaveDialog(page)).toBeVisible();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page.locator('[data-element-type="uml.actor"]')).toHaveText(
        'Klijent',
    );
});

test('greške spremanja: poruka, sačuvan rad, ponovni pokušaj', async ({
    page,
}) => {
    await openNewDiagram(page);
    await addActor(page);

    const alert = page.getByRole('alert');
    const retry = page.getByRole('button', { name: 'Try again' });
    const respond = async (
        response: { status: number; json?: unknown } | null,
    ) => {
        await page.unrouteAll();
        await page.route('**/api/**', (route) =>
            response ? route.fulfill(response) : route.abort(),
        );
    };

    await respond(null);
    await saveButton(page).click();
    await expect(alert).toContainText('could not be reached');
    await expect(alert).toContainText('still in this window');
    await expect(status(page)).toHaveText('Not saved');
    await expect(saveButton(page)).toBeFocused();
    expect(await a11yViolations(page)).toEqual([]);

    await respond({ status: 413 });
    await retry.click();
    await expect(alert).toContainText('too large');
    await expect(retry).toBeFocused();

    await respond({
        status: 422,
        json: { errors: { 'document.elements.0.data.label': ['Too long.'] } },
    });
    await retry.click();
    await expect(alert).toContainText(
        'document.elements.0.data.label: Too long.',
    );
    expect(await a11yViolations(page)).toEqual([]);
    await expect(elements(page)).toHaveCount(1);

    await page.unrouteAll();
    await retry.click();
    await expect(status(page)).toHaveText(/^Saved at/);
    await expect(alert).toBeEmpty();
    await expect(saveButton(page)).toBeFocused();
});

async function logIn(page: Page) {
    await page.getByLabel('Email address').fill(SESSION_USER.email);
    await page
        .getByLabel('Password', { exact: true })
        .fill(SESSION_USER.password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL('/projects');
}

test.describe('sesija', () => {
    test.use({ storageState: GUEST });

    test('istekla sesija: prijava u drugoj kartici, pa spremanje bez gubitka', async ({
        page,
        context,
    }) => {
        await page.goto('/login');
        await logIn(page);
        const project = await openNewDiagram(page);
        await addActor(page);
        await context.clearCookies();

        await saveButton(page).click();
        await expect(page.getByRole('alert')).toContainText(
            'session has expired',
        );
        await expect(elements(page)).toHaveCount(1);

        const popup = page.waitForEvent('popup');
        await page
            .getByRole('link', { name: 'Log in (opens in a new tab)' })
            .click();
        const login = await popup;
        await logIn(login);
        await login.close();

        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(status(page)).toHaveText(/^Saved at/);

        // Odjava, prijava, ponovno otvaranje.
        await page
            .getByRole('link', { name: `Back to project ${project}` })
            .click();
        await page.getByRole('button', { name: 'E2E User' }).click();
        await page.getByRole('menuitem', { name: 'Log out' }).click();
        await expect(page).toHaveURL('/login');
        await logIn(page);
        await page.getByRole('link', { name: project, exact: true }).click();
        await page.getByRole('link', { name: 'Dijagram', exact: true }).click();
        await expect(elements(page)).toHaveCount(1);
    });
});

test('nevaljan dokument se ne otvara i ništa se ne šalje', async ({ page }) => {
    const project = await openNewDiagram(page);
    await page
        .getByRole('link', { name: `Back to project ${project}` })
        .click();

    const writes: string[] = [];
    page.on('request', (request) => {
        if (request.url().includes('/api/')) {
            writes.push(request.url());
        }
    });
    // Server takav dokument ne bi spremio, pa ga podmećemo u odgovor.
    await page.route('**/diagrams/*', async (route) => {
        const response = await route.fetch();
        const json = await response.json();
        json.props.diagram.document.schemaVersion = 99;
        await route.fulfill({ response, json });
    });
    await page.getByRole('link', { name: 'Dijagram', exact: true }).click();

    await expect(page.getByRole('alert')).toContainText('cannot be opened');
    await expect(page.getByTestId('editor-canvas')).toHaveCount(0);
    expect(await a11yViolations(page)).toEqual([]);
    expect(writes).toEqual([]);

    await page.getByRole('link', { name: `Back to ${project}` }).click();
    await expect(
        page.getByRole('heading', { level: 1, name: project }),
    ).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
    test(`pristupačnost editora, tema ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await openNewDiagram(page);
        expect(await a11yViolations(page)).toEqual([]);

        for (const type of ['actor', 'use-case', 'system-boundary', 'note']) {
            await page.getByTestId(`toolbar-add-uml.${type}`).click();
        }
        await page
            .locator('[data-element-type="uml.actor"] .vue-flow__handle-right')
            .dragTo(
                page.locator(
                    '[data-element-type="uml.use-case"] .vue-flow__handle-left',
                ),
            );
        await expect(connections(page)).toHaveCount(1);
        await page.locator('[data-element-type="uml.actor"]').click();
        await expect(page.getByLabel('Stereotype')).toBeVisible();
        expect(await a11yViolations(page)).toEqual([]);
    });
}
