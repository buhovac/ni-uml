import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    a11yViolations,
    addActor,
    connections,
    model,
    openNewDiagram,
    saveButton,
    status,
} from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

const panel = (page: Page) =>
    page.getByRole('complementary', { name: 'Validation' });
const summary = (page: Page) => panel(page).getByRole('status');
const finding = (page: Page, text: string) =>
    panel(page).getByRole('button', { name: text });
const actors = (page: Page) => page.locator('[data-element-type="uml.actor"]');
const nodes = (page: Page) => page.locator('.vue-flow__node');
const badges = (page: Page) => page.getByTestId(/^finding-badge-/);
const nameField = (page: Page) =>
    page.getByTestId('properties-panel').getByLabel('Name');

/** Dva actora povezana associationom, prvi bez naziva: dva upozorenja. */
async function openInvalidDiagram(page: Page) {
    await openNewDiagram(page);
    await addActor(page);
    await addActor(page);
    await actors(page)
        .nth(0)
        .locator('.vue-flow__handle-right')
        .dragTo(actors(page).nth(1).locator('.vue-flow__handle-left'));
    await expect(connections(page)).toHaveCount(1);
    await expect(summary(page)).toHaveText('1 warning');

    await actors(page).nth(0).click();
    await nameField(page).fill('');
    await nameField(page).press('Enter');
    await expect(summary(page)).toHaveText('2 warnings');
}

test('nalaz se pojavi, vodi do elementa i nestaje nakon ispravka', async ({
    page,
}) => {
    await openInvalidDiagram(page);
    await expect(badges(page)).toHaveCount(2);

    // Spremanje radi usprkos upozorenjima.
    await saveButton(page).click();
    await expect(status(page)).toHaveText(/^Saved at/);
    await page.reload();
    await expect(summary(page)).toHaveText('2 warnings');

    // Element izvan vidnog polja: klik ga dovodi, odabire i fokusira.
    const pane = (await page.getByTestId('editor-canvas').boundingBox())!;
    await page.mouse.move(pane.x + 100, pane.y + pane.height - 150);
    await page.mouse.down();
    await page.mouse.move(pane.x + 100, pane.y + 20, { steps: 5 });
    await page.mouse.up();
    await expect(actors(page).nth(0)).not.toBeInViewport({ ratio: 1 });

    const before = await model(page);
    await finding(page, 'Actor has no name').click();
    await expect(nodes(page).nth(0)).toBeFocused();
    await expect(nodes(page).nth(0)).toHaveClass(/selected/);
    await expect(nodes(page).nth(1)).not.toHaveClass(/selected/);
    const box = (await nodes(page).nth(0).boundingBox())!;
    expect(box.x + box.width / 2).toBeCloseTo(pane.x + pane.width / 2, -1);
    expect(box.y + box.height / 2).toBeCloseTo(pane.y + pane.height / 2, -1);
    // Odabir nije izmjena dokumenta.
    expect(await model(page)).toEqual(before);

    await nameField(page).fill('Kupac');
    await nameField(page).press('Enter');
    await expect(summary(page)).toHaveText('1 warning');
    await expect(finding(page, 'has no name')).toHaveCount(0);
});

test('popis radi tipkovnicom, i za vezu', async ({ page }) => {
    await openInvalidDiagram(page);

    await finding(page, 'Actor has no name').focus();
    await page.keyboard.press('Tab');
    await expect(finding(page, 'Association from')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(connections(page)).toHaveAttribute('data-selected', 'true');
    await expect(nodes(page).and(page.locator('.selected'))).toHaveCount(0);
    await expect(page.locator('.vue-flow__edge')).toBeFocused();

    await page.keyboard.press('Delete');
    await expect(connections(page)).toHaveCount(0);
    await expect(summary(page)).toHaveText('1 warning');

    // Undo dok je fokus na nalazu koji nestaje: fokus ostaje u panelu.
    await page.keyboard.press('ControlOrMeta+z');
    await expect(summary(page)).toHaveText('2 warnings');
    await finding(page, 'Actor has no name').focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect(summary(page)).toHaveText('1 warning');
    await expect(panel(page)).toBeFocused();

    // Nije fokus zamka.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(panel(page).locator(':focus')).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
    test(`pristupačnost panela, tema ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await openInvalidDiagram(page);
        expect(await a11yViolations(page)).toEqual([]);

        await finding(page, 'Association from').click();
        await expect(connections(page)).toHaveAttribute(
            'data-selected',
            'true',
        );
        expect(await a11yViolations(page)).toEqual([]);

        // Severity je i tekst i ikona, ne samo boja.
        const button = finding(page, 'Actor has no name');
        await expect(button).toContainText('Warning:');
        await expect(button.locator('svg')).toBeVisible();
    });
}
