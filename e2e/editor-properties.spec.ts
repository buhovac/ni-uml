import { expect, test } from '@playwright/test';

// Etapa 6 (P4): inline uređivanje, properties panel, odabir i brisanje veze.
// Viewport: vidi napomenu u editor-happy-path.spec.ts.
test.use({ viewport: { width: 1440, height: 900 } });

test('uređivanje naziva dvoklikom i u panelu, odabir i brisanje veze', async ({
    page,
}) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/editor');
    await page.getByTestId('toolbar-add-uml.actor').click();
    await page.getByTestId('toolbar-add-uml.use-case').click();

    const actor = page.locator('[data-element-type="uml.actor"]');
    const useCase = page.locator('[data-element-type="uml.use-case"]');
    const panel = page.getByRole('complementary', { name: 'Svojstva' });
    const inline = page.getByTestId('inline-text-input');
    const undo = page.getByTestId('undo-button');

    await expect(panel).toContainText('Odaberi element');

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
    const name = panel.getByLabel('Naziv');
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
    await page.mouse.click(
        box.x + box.width / 2,
        box.y + box.height / 2 + 5,
    );
    await expect(connection).toHaveAttribute('data-selected', 'true');
    await expect(connection).toHaveAttribute('stroke', '#2563eb');

    const type = panel.getByLabel('Vrsta veze');
    await type.selectOption('uml.include');
    await expect(connection).toHaveAttribute(
        'data-connection-type',
        'uml.include',
    );
    await expect(connection).toHaveAttribute('data-selected', 'true');
    await panel.getByLabel('Labela').fill('traži');
    await panel.getByLabel('Labela').press('Enter');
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
    await expect(panel).toContainText('Odaberi element');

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
