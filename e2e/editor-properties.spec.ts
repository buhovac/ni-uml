import { expect, test } from '@playwright/test';
import { openNewDiagram } from './helpers';

// Etapa 6 (P4): inline uređivanje, properties panel, odabir i brisanje veze.
// Viewport: vidi napomenu u editor-happy-path.spec.ts.
test.use({ viewport: { width: 1440, height: 900 } });

test('uređivanje naziva dvoklikom i u panelu, odabir i brisanje veze', async ({
    page,
}) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await openNewDiagram(page);
    await page.getByTestId('toolbar-add-uml.actor').click();
    await page.getByTestId('toolbar-add-uml.use-case').click();

    const actor = page.locator('[data-element-type="uml.actor"]');
    const useCase = page.locator('[data-element-type="uml.use-case"]');
    const panel = page.getByRole('complementary', { name: 'Properties' });
    const inline = page.getByTestId('inline-text-input');
    const undo = page.getByTestId('undo-button');

    await expect(panel).toContainText('Select an element');

    // Dvoklik: Escape odustaje, Enter potvrđuje.
    await actor.dblclick();
    await inline.fill('Odbačeno');
    await inline.press('Escape');
    await expect(inline).toHaveCount(0);
    await expect(actor).toHaveText('Actor');

    await actor.dblclick();
    await inline.fill('Klijent');
    await inline.press('Enter');
    await expect(inline).toHaveCount(0);
    await expect(actor).toHaveText('Klijent');

    // Panel: tipkanje ne mijenja model, a Backspace ne briše čvor.
    const name = panel.getByLabel('Name');
    await useCase.click();
    await expect(name).toHaveValue('Use Case');
    await name.fill('Rezervacijaa');
    await name.press('Backspace');
    await expect(useCase).toHaveText('Use Case');
    await name.press('Enter');
    await expect(useCase).toHaveText('Rezervacija');

    // Cijeli unos je jedan undo korak.
    await undo.click();
    await expect(useCase).toHaveText('Use Case');
    await expect(name).toHaveValue('Use Case');

    // Klik na drugi čvor usred unosa: vrijednost pripada prvom.
    await name.fill('Plaćanje');
    await actor.click();
    await expect(name).toHaveValue('Klijent');
    await expect(useCase).toHaveText('Plaćanje');
    await expect(actor).toHaveText('Klijent');

    // Poveži actor (desni anchor) → use case (lijevi anchor).
    await actor
        .locator('.vue-flow__handle-right')
        .dragTo(useCase.locator('.vue-flow__handle-left'));
    const connection = page.locator('[data-connection-type]');
    await expect(connection).toHaveCount(1);

    // Klik nekoliko piksela od linije pogađa širi hit-area.
    const box = (await connection.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + 5);
    await expect(connection).toHaveAttribute('data-selected', 'true');
    await expect(connection).toHaveAttribute('stroke', '#2563eb');

    const type = panel.getByLabel('Connection type');
    await type.selectOption('uml.include');
    await expect(connection).toHaveAttribute(
        'data-connection-type',
        'uml.include',
    );
    await expect(connection).toHaveAttribute('data-selected', 'true');
    // Vrh strelice prati boju odabrane veze.
    const arrowColor = () =>
        connection.evaluate((path) => {
            const id = path.getAttribute('marker-end')!.slice(5, -1);

            return document
                .getElementById(id)!
                .querySelector('path')!
                .getAttribute('stroke');
        });
    expect(await arrowColor()).toBe('#2563eb');
    await panel.getByLabel('Label').fill('traži');
    await panel.getByLabel('Label').press('Enter');
    await expect(page.locator('.vue-flow__edge text')).toHaveText([
        'traži',
        '<<include>>',
    ]);

    // Dok je fokus u polju, Delete ne dira vezu.
    await type.focus();
    await page.keyboard.press('Delete');
    await expect(connection).toHaveCount(1);

    // Klik na canvas izvlači fokus iz polja; Escape tada skida odabir i s
    // canvasa i iz panela.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.press('Escape');
    await expect(connection).toHaveAttribute('data-selected', 'false');
    expect(await arrowColor()).toBe('#222222');
    await expect(panel).toContainText('Select an element');

    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.press('Delete');
    await expect(connection).toHaveCount(0);
    await expect(actor).toHaveCount(1);
    await expect(useCase).toHaveCount(1);

    await undo.click();
    await expect(connection).toHaveCount(1);
    await expect(connection).toHaveAttribute(
        'data-connection-type',
        'uml.include',
    );

    expect(pageErrors).toEqual([]);
});

test('fokus ostaje u panelu kad se odabir promijeni', async ({ page }) => {
    await openNewDiagram(page);
    await page.getByTestId('toolbar-add-uml.actor').click();
    await page.getByTestId('toolbar-add-uml.use-case').click();

    const node = (type: string) =>
        page.locator('.vue-flow__node', {
            has: page.locator(`[data-element-type="${type}"]`),
        });
    // Mijenja odabir kroz Vue Flow bez pomjeranja fokusa (pravi klik bi ga
    // sam prebacio na canvas).
    const selectWithoutFocus = (type: string) =>
        node(type).dispatchEvent('keydown', { key: 'Enter' });
    const panel = page.getByTestId('properties-panel');
    const name = panel.getByLabel('Name');

    // Isto polje postoji i za novi odabir: fokus ostaje u njemu.
    await node('uml.actor').click();
    await name.focus();
    await selectWithoutFocus('uml.use-case');
    await expect(name).toHaveValue('Use Case');
    await expect(name).toBeFocused();

    // Polje ne postoji za novi odabir: fokus prelazi na panel, ne na <body>.
    await selectWithoutFocus('uml.actor');
    await panel.getByLabel('Stereotype').focus();
    await selectWithoutFocus('uml.use-case');
    await expect(panel.getByLabel('Stereotype')).toHaveCount(0);
    await expect(panel).toBeFocused();
});

test('strelice pomiču čvor kroz Command, u skladu s modelom', async ({
    page,
}) => {
    await openNewDiagram(page);
    await page.getByTestId('toolbar-add-uml.use-case').click();

    const useCase = page.locator('[data-element-type="uml.use-case"]');
    const undo = page.getByTestId('undo-button');
    const start = (await useCase.boundingBox())!;
    const model = async () =>
        JSON.parse((await page.getByTestId('debug-panel-json').textContent())!)
            .elements[0].position;
    const origin = await model();
    // Pomak na ekranu (Vue Flow) i u modelu mora biti isti (zoom je 100%).
    const expectOffset = async (x: number, y: number) => {
        await expect
            .poll(async () => {
                const box = (await useCase.boundingBox())!;

                return [box.x - start.x, box.y - start.y];
            })
            .toEqual([x, y]);
        expect(await model()).toEqual({ x: origin.x + x, y: origin.y + y });
    };

    await useCase.click();
    await page.keyboard.press('ArrowRight');
    await expectOffset(20, 0);
    await page.keyboard.press('Shift+ArrowDown');
    await expectOffset(20, 80);

    // Ctrl+strelica nije naš prečac; ni Vue Flow ne smije pomaknuti čvor
    // mimo modela.
    await page.keyboard.press('Control+ArrowRight');
    await expectOffset(20, 80);

    // Fokus u polju: strelice pomiču kursor, ne čvor.
    await page.getByTestId('property-label').focus();
    await page.keyboard.press('ArrowLeft');
    await expectOffset(20, 80);

    // Dva pritiska = tačno dva undo koraka.
    await undo.click();
    await expectOffset(20, 0);
    await undo.click();
    await expectOffset(0, 0);
});
