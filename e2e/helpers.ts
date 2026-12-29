import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Svi testovi dijele korisnika, pa svaki radi samo sa svojim nazivima.
// `retry`, jer podaci iz neuspjelog pokušaja ostaju u bazi.
export const unique = (name: string) =>
    `${name} ${test.info().testId}-${test.info().retry}`;
export const row = (page: Page, name: string) =>
    page.getByRole('listitem').filter({ hasText: name });

export async function create(
    page: Page,
    kind: 'project' | 'diagram',
    name: string,
) {
    await page.getByLabel(`New ${kind} name`).fill(name);
    await page.keyboard.press('Enter');
}

export async function openNewProject(page: Page, name: string) {
    await page.goto('/projects');
    await create(page, 'project', name);
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeFocused();
}

/** Novi projekt i u njemu novi prazan dijagram, otvoren u editoru. */
export async function openNewDiagram(page: Page, name = 'Dijagram') {
    const project = unique('Projekt');

    await openNewProject(page, project);
    await create(page, 'diagram', name);
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByTestId('editor-canvas')).toBeVisible();

    return project;
}

/** Svi axe prekršaji na stranici, kao "pravilo: element". */
export async function a11yViolations(page: Page): Promise<string[]> {
    // Usred animacije otvaranja boje su poluprozirne, pa kontrast nije stvaran.
    await page.evaluate(() =>
        Promise.allSettled(
            document
                .getAnimations()
                .filter((a) => a.effect?.getTiming().iterations !== Infinity)
                .map((a) => a.finished),
        ),
    );

    const { violations } = await new AxeBuilder({ page }).analyze();

    return violations.flatMap(({ id, nodes }) =>
        nodes.map((node) => `${id}: ${node.html.slice(0, 160)}`),
    );
}

export const elements = (page: Page) => page.locator('[data-element-type]');
export const connections = (page: Page) =>
    page.locator('[data-connection-type]');
export const status = (page: Page) => page.getByTestId('save-status');
export const saveButton = (page: Page) =>
    page.getByRole('button', { name: 'Save', exact: true });
export const leaveDialog = (page: Page) =>
    page.getByRole('dialog', { name: 'Leave without saving?' });
export const addActor = (page: Page) =>
    page.getByRole('button', { name: 'Actor', exact: true }).click();

export async function model(page: Page) {
    const json = await page.getByTestId('debug-panel-json').textContent();

    return JSON.parse(json!);
}
