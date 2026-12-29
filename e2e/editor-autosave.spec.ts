import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    a11yViolations,
    addActor,
    elements,
    leaveDialog,
    model,
    openNewDiagram,
    saveButton,
    status,
} from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

const announcement = (page: Page) => page.getByTestId('save-announcement');
const conflictDialog = (page: Page) =>
    page.getByRole('alertdialog', {
        name: 'This diagram was changed elsewhere',
    });
const choice = (page: Page, name: string | RegExp) =>
    conflictDialog(page).getByRole('button', { name });

test('autosave sprema bez Save i bez najave', async ({ page }) => {
    await openNewDiagram(page);
    await addActor(page);
    await expect(status(page)).toHaveText(/^Saved at \d\d:\d\d$/);
    await expect(announcement(page)).toBeEmpty();

    // Ručno spremanje se najavljuje, i kad je autosave već sve spremio.
    await page.keyboard.press('ControlOrMeta+s');
    await expect(announcement(page)).toHaveText('All changes saved.');

    await page.reload();
    await expect(elements(page)).toHaveCount(1);
    await expect(status(page)).toHaveText('No unsaved changes');
});

test('Ctrl/Cmd+S sprema i iz polja za unos', async ({ page }) => {
    await openNewDiagram(page);
    await addActor(page);
    const actor = page.locator('[data-element-type="uml.actor"]');

    // Panel: fokus ostaje u polju.
    await actor.click();
    const name = page.getByLabel('Name', { exact: true });
    await name.fill('Kupac');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(announcement(page)).toHaveText('All changes saved.');
    await expect(name).toBeFocused();

    // Platno: polje se zatvara kao na Enter, fokus ide na element.
    await actor.dblclick();
    await page.getByTestId('inline-text-input').fill('Prodavac');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.getByTestId('inline-text-input')).toHaveCount(0);
    await expect(page.locator('.vue-flow__node', { has: actor })).toBeFocused();
    await expect(status(page)).toHaveText(/^Saved at/);

    await page.reload();
    await expect(actor).toHaveText('Prodavac');
});

test('mrežna greška: autosave sam pokušava ponovo i javlja oporavak', async ({
    page,
}) => {
    await openNewDiagram(page);
    await page.route('**/api/diagrams/*/document', (route) => route.abort());
    await addActor(page);

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('retried automatically');
    // Fokus na dugmetu koje će nestati prelazi na Save.
    await page.getByRole('button', { name: 'Try again' }).focus();

    await page.unrouteAll();
    await expect(status(page)).toHaveText(/^Saved at/, { timeout: 15_000 });
    await expect(alert).toBeEmpty();
    await expect(announcement(page)).toHaveText('All changes saved.');
    await expect(saveButton(page)).toBeFocused();
});

/**
 * Dvije kartice istog dijagrama. Prva je spremila dva actora; druga nudi
 * sukob, a ima jedan use case.
 */
async function openConflict(first: Page) {
    await openNewDiagram(first);
    const second = await first.context().newPage();
    await second.goto(first.url());
    await expect(second.getByTestId('editor-canvas')).toBeVisible();

    await addActor(first);
    await addActor(first);
    await saveButton(first).click();
    await expect(status(first)).toHaveText(/^Saved at/);

    await second.getByTestId('toolbar-add-uml.use-case').click();
    await expect(conflictDialog(second)).toBeVisible();

    return second;
}

test('sukob: dijalog, preuzimanje, pa prepisivanje', async ({ page }) => {
    const second = await openConflict(page);
    const dialog = conflictDialog(second);

    await expect(dialog.locator(':focus')).toHaveCount(1);
    expect(await a11yViolations(second)).toEqual([]);

    // Bez izbora se ne zatvara, a prečaci editora ispod njega ne rade.
    await second.keyboard.press('Escape');
    await second.mouse.click(5, 5);
    await second.keyboard.press('ControlOrMeta+z');
    await second.keyboard.press('ControlOrMeta+s');
    await expect(dialog).toBeVisible();
    await expect(elements(second)).toHaveCount(1);

    const download = second.waitForEvent('download');
    await choice(second, /^Download my version/).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('diagram.json');
    expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(
        await model(second),
    );
    await expect(dialog).toBeVisible();

    await choice(second, 'Keep my changes and overwrite').click();
    await expect(dialog).toHaveCount(0);
    await expect(status(second)).toHaveText(/^Saved at/);
    await expect(announcement(second)).toHaveText('All changes saved.');
    await expect(second.getByTestId('toolbar-add-uml.use-case')).toBeFocused();
    await expect(second.getByTestId('undo-button')).toBeEnabled();

    // Autosave nastavlja, i server ima verziju druge kartice.
    await addActor(second);
    await expect(status(second)).toHaveText('Unsaved changes');
    await expect(status(second)).toHaveText(/^Saved at/);
    await second.reload();
    await expect(elements(second)).toHaveCount(2);

    // Prva kartica je sada zastarjela, pa ni ona ne prepisuje tiho.
    await addActor(page);
    await expect(conflictDialog(page)).toBeVisible();
});

test('sukob: učitavanje novije verzije', async ({ page }) => {
    const second = await openConflict(page);

    // Neuspjelo učitavanje ne gubi ništa.
    await second.route('**/api/diagrams/*', (route) => route.abort());
    await choice(second, /^Load latest version/).click();
    await expect(conflictDialog(second).getByRole('alert')).toContainText(
        'could not be loaded',
    );
    expect(await a11yViolations(second)).toEqual([]);
    await second.unrouteAll();

    await choice(second, /^Load latest version/).click();
    await expect(conflictDialog(second)).toHaveCount(0);
    await expect(second.locator('[data-element-type="uml.actor"]')).toHaveCount(
        2,
    );
    await expect(elements(second)).toHaveCount(2);
    await expect(second.getByTestId('undo-button')).toBeDisabled();
    await expect(second.getByTestId('diagram-title')).toBeFocused();
    await expect(status(second)).toHaveText('No unsaved changes');

    // Novi editor je potpuno funkcionalan i autosave nastavlja.
    await addActor(second);
    await expect(elements(second)).toHaveCount(3);
    await expect(status(second)).toHaveText(/^Saved at/);
    await second.reload();
    await expect(elements(second)).toHaveCount(3);
});

test('sukob: izlazak i dalje traži potvrdu', async ({ page }) => {
    const second = await openConflict(page);

    await second.evaluate(() => window.history.pushState(history.state, ''));
    await second.goBack();
    await expect(leaveDialog(second)).toBeVisible();
    await expect(conflictDialog(second)).toHaveCount(0);
    await second.getByRole('button', { name: 'Keep editing' }).click();
    await expect(conflictDialog(second)).toBeVisible();
    await expect(elements(second)).toHaveCount(1);
});
