import { parse } from 'vue/compiler-sfc';

const TEXT_ATTRIBUTES = new Set(['aria-label', 'title', 'placeholder', 'alt']);

interface TemplateNode {
    type: number;
    content?: unknown;
    children?: TemplateNode[];
    props?: { type: number; name: string; value?: { content: string } }[];
}

/** Tekst i atributi upisani direktno u template (AST: 2 = tekst, 6 = statični atribut). */
function textsIn(node: TemplateNode): string[] {
    const own = node.type === 2 ? [String(node.content)] : [];
    const attributes = (node.props ?? [])
        .filter((prop) => prop.type === 6 && TEXT_ATTRIBUTES.has(prop.name))
        .map((prop) => prop.value?.content ?? '');

    return [
        ...own,
        ...attributes,
        ...(node.children ?? []).flatMap(textsIn),
    ].filter((text) => /\p{L}/u.test(text));
}

export function messages(value: unknown): string[] {
    if (typeof value === 'function') {
        return [String(value(1, 1))];
    }

    return typeof value === 'object' && value !== null
        ? Object.values(value).flatMap(messages)
        : [String(value)];
}

/** Tekstovi upisani u template .vue fajla umjesto u i18n. */
export function hardcodedTexts(source: string): string[] {
    const { descriptor } = parse(source);

    return textsIn(descriptor.template!.ast as unknown as TemplateNode);
}
