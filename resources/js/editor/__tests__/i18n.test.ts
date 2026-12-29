import { describe, expect, it } from 'vitest';
import { parse } from 'vue/compiler-sfc';
import { t } from '../i18n';

const VUE_FILES = Object.entries(
    import.meta.glob<string>(['../**/*.vue', '../../pages/Editor.vue'], {
        query: '?raw',
        import: 'default',
        eager: true,
    }),
);
const TEXT_ATTRIBUTES = new Set(['aria-label', 'title', 'placeholder', 'alt']);

interface TemplateNode {
    type: number;
    content?: unknown;
    children?: TemplateNode[];
    props?: { type: number; name: string; value?: { content: string } }[];
}

/** Tekst i atributi upisani direktno u template (AST: 2 = tekst, 6 = statični atribut). */
function hardcodedTexts(node: TemplateNode): string[] {
    const own = node.type === 2 ? [String(node.content)] : [];
    const attributes = (node.props ?? [])
        .filter((prop) => prop.type === 6 && TEXT_ATTRIBUTES.has(prop.name))
        .map((prop) => prop.value?.content ?? '');

    return [
        ...own,
        ...attributes,
        ...(node.children ?? []).flatMap(hardcodedTexts),
    ].filter((text) => /\p{L}/u.test(text));
}

function messages(value: unknown): string[] {
    if (typeof value === 'function') {
        return [String(value(1, 1))];
    }

    return typeof value === 'object' && value !== null
        ? Object.values(value).flatMap(messages)
        : [String(value)];
}

describe('tekstovi UI-ja', () => {
    it('provjera obuhvata komponente editora', () => {
        expect(VUE_FILES.length).toBeGreaterThan(10);
    });

    it.each(VUE_FILES)('%s nema teksta mimo i18n', (_file, source) => {
        const { descriptor } = parse(source);
        const ast = descriptor.template!.ast as unknown as TemplateNode;

        expect(hardcodedTexts(ast)).toEqual([]);
    });

    it('en.ts nema praznih ni neprevedenih tekstova', () => {
        for (const text of messages(t)) {
            expect(text).not.toBe('');
            expect(text).not.toMatch(/[čćžšđ]/i);
        }
    });
});
