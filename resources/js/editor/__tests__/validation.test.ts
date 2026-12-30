import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';
import { createEditorContext } from '../adapter/editor-context';
import { AddElementCommand, UpdateElementCommand } from '../commands/commands';
import exporterSource from '../export/svg-exporter.ts?raw';
import { createEmptyDocument } from '../types/document';
import type {
    ConnectionType,
    DiagramDocument,
    DiagramElement,
    ElementType,
} from '../types/document';
import { umlUseCaseRegistry } from '../uml-use-case/definitions';
import definitionsSource from '../uml-use-case/definitions.ts?raw';
import { createConnection, createElement } from '../uml-use-case/factory';
import { umlUseCaseRules } from '../uml-use-case/validation-rules';
import rulesSource from '../uml-use-case/validation-rules.ts?raw';
import {
    useValidation,
    VALIDATION_DEBOUNCE,
} from '../validation/use-validation';
import {
    severityByTarget,
    validateDiagram,
} from '../validation/validate-diagram';
import type { ValidationRule } from '../validation/validate-diagram';
import engineSource from '../validation/validate-diagram.ts?raw';

const ELEMENT_TYPES = Object.keys(umlUseCaseRegistry.nodes) as ElementType[];

let doc: DiagramDocument;

beforeEach(() => {
    doc = createEmptyDocument('Test');
});

function add(type: ElementType, id: string, parentId?: string): DiagramElement {
    const el = { ...createElement(type, { x: 0, y: 0 }, doc), id, parentId };
    doc.elements.push(el);

    return el;
}

function connect(
    type: ConnectionType,
    source: string,
    target: string,
    anchorId = 'right',
): string {
    const conn = createConnection(
        type,
        { elementId: source, anchorId },
        { elementId: target, anchorId: 'left' },
    );
    conn.id = `c${doc.connections.length + 1}`;
    doc.connections.push(conn);

    return conn.id;
}

const validate = () => validateDiagram(doc, umlUseCaseRules);
const ruleIds = () => validate().map((r) => r.ruleId);

describe('strukturna pravila', () => {
    it('ispravan i prazan dijagram nemaju nalaza', () => {
        expect(validate()).toEqual([]);

        add('uml.system-boundary', 'b');
        add('uml.use-case', 'u1', 'b');
        add('uml.use-case', 'u2', 'b');
        add('uml.actor', 'a');
        add('uml.note', 'n');
        connect('uml.association', 'a', 'u1');
        connect('uml.include', 'u1', 'u2');
        expect(validate()).toEqual([]);
    });

    it.each([
        ['a', 'x'],
        ['x', 'a'],
        ['x', 'x'],
    ])('veza %s → %s prema nepostojećem elementu je samo ta greška', (s, t) => {
        add('uml.actor', 'a');
        const id = connect('uml.include', s, t);
        connect('uml.include', s, t);

        expect(ruleIds()).toEqual([
            'connection-to-missing-element',
            'connection-to-missing-element',
        ]);
        expect(validate()[0]).toMatchObject({
            severity: 'error',
            elementIds: [],
            connectionIds: [id],
        });
    });

    it('nepostojeći parent', () => {
        add('uml.use-case', 'u', 'x');
        expect(validate()).toMatchObject([
            { ruleId: 'missing-parent', severity: 'error', elementIds: ['u'] },
        ]);
    });

    it('kružna hijerarhija: jedan nalaz po ciklusu, bez elemenata izvan njega', () => {
        add('uml.use-case', 'u', 'b1');
        add('uml.system-boundary', 'b1', 'b2');
        add('uml.system-boundary', 'b2', 'b1');
        add('uml.system-boundary', 'self', 'self');
        add('uml.system-boundary', 'ok');
        add('uml.system-boundary', 'nested', 'ok');

        expect(validate()).toMatchObject([
            {
                ruleId: 'circular-hierarchy',
                severity: 'error',
                elementIds: ['b1', 'b2'],
            },
            { ruleId: 'circular-hierarchy', elementIds: ['self'] },
        ]);
    });
});

describe('nazivi i boundary', () => {
    it.each(['uml.actor', 'uml.use-case', 'uml.system-boundary'] as const)(
        '%s bez naziva, i kad su samo razmaci',
        (type) => {
            const el = add(type, 'e');

            for (const label of ['', ' \n\t ']) {
                Object.assign(el.data, { label });
                expect(validate()).toMatchObject([
                    {
                        ruleId: 'missing-name',
                        severity: 'warning',
                        elementIds: ['e'],
                    },
                ]);
            }

            Object.assign(el.data, { label: 'X' });
            expect(validate()).toEqual([]);
        },
    );

    it('prazan note nije nalaz', () => {
        add('uml.note', 'n');
        expect(validate()).toEqual([]);
    });

    it('actor u boundaryju, i ugniježđenom; ostali tipovi smiju', () => {
        add('uml.system-boundary', 'b1');
        add('uml.system-boundary', 'b2', 'b1');
        add('uml.actor', 'a', 'b2');
        add('uml.actor', 'outside');
        add('uml.use-case', 'u', 'b2');
        add('uml.note', 'n', 'b2');

        expect(validate()).toMatchObject([
            {
                ruleId: 'actor-inside-boundary',
                severity: 'warning',
                elementIds: ['a'],
            },
        ]);
    });
});

describe('krajevi veza', () => {
    const NOTE_PAIRS = ELEMENT_TYPES.flatMap((type) => [
        `uml.note>${type}`,
        `${type}>uml.note`,
    ]);
    const ALLOWED: Record<ConnectionType, string[]> = {
        'uml.association': [
            'uml.actor>uml.use-case',
            'uml.use-case>uml.actor',
            ...NOTE_PAIRS,
        ],
        'uml.include': ['uml.use-case>uml.use-case'],
        'uml.extend': ['uml.use-case>uml.use-case'],
        'uml.generalization': [
            'uml.actor>uml.actor',
            'uml.use-case>uml.use-case',
        ],
    };
    const cases = (Object.keys(ALLOWED) as ConnectionType[]).flatMap((type) =>
        ELEMENT_TYPES.flatMap((source) =>
            ELEMENT_TYPES.map((target) => ({
                type,
                source,
                target,
                allowed: ALLOWED[type].includes(`${source}>${target}`),
            })),
        ),
    );

    it.each(cases)(
        '$type: $source → $target, dopušteno: $allowed',
        ({ type, source, target, allowed }) => {
            add(source, 's');
            add(target, 't');
            const id = connect(type, 's', 't');

            expect(validate()).toMatchObject(
                allowed
                    ? []
                    : [
                          {
                              ruleId: type.replace('uml.', 'incompatible-'),
                              severity: 'warning',
                              connectionIds: [id],
                          },
                      ],
            );
        },
    );

    it.each(Object.keys(ALLOWED) as ConnectionType[])(
        '%s elementa sa samim sobom je samo jedan nalaz',
        (type) => {
            add('uml.use-case', 'u');
            const id = connect(type, 'u', 'u');
            expect(validate()).toMatchObject([
                {
                    ruleId: 'self-connection',
                    severity: 'warning',
                    connectionIds: [id],
                },
            ]);
        },
    );
});

describe('duplicirane veze', () => {
    beforeEach(() => {
        add('uml.actor', 'a');
        add('uml.use-case', 'u1');
        add('uml.use-case', 'u2');
    });

    it('prijavljuje svaku nakon prve, bez obzira na anchor', () => {
        connect('uml.include', 'u1', 'u2');
        const second = connect('uml.include', 'u1', 'u2', 'top');
        const third = connect('uml.include', 'u1', 'u2');

        expect(validate()).toMatchObject([
            { ruleId: 'duplicate-connection', connectionIds: [second] },
            { ruleId: 'duplicate-connection', connectionIds: [third] },
        ]);
    });

    it('association nema smjer, ostale veze imaju', () => {
        connect('uml.association', 'a', 'u1');
        connect('uml.association', 'u1', 'a');
        connect('uml.include', 'u1', 'u2');
        connect('uml.include', 'u2', 'u1');
        expect(validate()).toMatchObject([
            { ruleId: 'duplicate-connection', connectionIds: ['c2'] },
        ]);
    });

    it('različit tip ili drugi krajevi nisu duplikat', () => {
        connect('uml.include', 'u1', 'u2');
        connect('uml.extend', 'u1', 'u2');
        connect('uml.association', 'a', 'u1');
        connect('uml.association', 'a', 'u2');
        expect(validate()).toEqual([]);
    });
});

describe('jezgra', () => {
    it('poruka navodi tip i naziv elementa', () => {
        add('uml.actor', 'a').data = { label: 'Kupac' };
        add('uml.actor', 'b').data = { label: 'Prodavač' };
        connect('uml.association', 'a', 'b');
        expect(validate()[0].message).toBe(
            'Association from Actor “Kupac” to Actor “Prodavač”. An association connects an actor and a use case.',
        );
    });

    it('deterministična je, ne mijenja dokument i greške stavlja prve', () => {
        add('uml.actor', 'a').data = { label: '' };
        add('uml.use-case', 'u', 'x');
        connect('uml.include', 'a', 'u');
        const before = structuredClone(doc);
        const first = validate();

        expect(first.map((r) => r.severity)).toEqual([
            'error',
            'warning',
            'warning',
        ]);
        expect(validate()).toEqual(first);
        expect(validateDiagram(structuredClone(doc), umlUseCaseRules)).toEqual(
            first,
        );
        expect(doc).toEqual(before);
    });

    it('novo pravilo ne traži izmjenu jezgre; ID-evi pravila su jedinstveni', () => {
        const rule: ValidationRule = {
            id: 'custom',
            severity: 'info',
            check: () => [{ message: 'M', elementIds: [], connectionIds: [] }],
        };

        expect(validateDiagram(doc, [rule])).toEqual([
            {
                ruleId: 'custom',
                severity: 'info',
                message: 'M',
                elementIds: [],
                connectionIds: [],
            },
        ]);

        const ids = umlUseCaseRules.map((r) => r.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('za oznaku na elementu bira najtežu severity', () => {
        add('uml.actor', 'a', 'x').data = { label: '' };
        connect('uml.association', 'a', 'a');
        expect(severityByTarget(validate().reverse())).toEqual(
            new Map([
                ['a', 'error'],
                ['c1', 'warning'],
            ]),
        );
    });

    it('engine i exporter ne uvoze jedno drugo, engine ne uvozi Vue Flow', () => {
        for (const source of [engineSource, rulesSource]) {
            expect(source).not.toMatch(/from '.*(export\/|vue)/);
        }

        for (const source of [exporterSource, definitionsSource]) {
            expect(source).not.toMatch(/from '.*validation/);
        }
    });

    it('200 elemenata / 400 veza stane u jedan frame', () => {
        for (let i = 0; i < 200; i++) {
            add(i % 4 === 0 ? 'uml.actor' : 'uml.use-case', `e${i}`);
        }

        for (let i = 0; i < 400; i++) {
            connect('uml.association', `e${i % 200}`, `e${(i * 7 + 1) % 200}`);
        }

        validate();
        const times = Array.from({ length: 11 }, () => {
            const start = performance.now();
            validate();

            return performance.now() - start;
        }).sort((a, b) => a - b);

        expect(validate().length).toBeGreaterThan(0);
        // Medijan, da jedna pauza na CI stroju ne ruši test.
        expect(times[5]).toBeLessThan(16);
    });
});

describe('useValidation', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    it('spaja uzastopne izmjene i prati undo', async () => {
        const el = add('uml.actor', 'a');
        const ctx = createEditorContext(doc);
        const check = vi.fn(umlUseCaseRules[3].check);
        const scope = effectScope();
        const { results, severityById } = scope.run(() =>
            useValidation(ctx, [{ ...umlUseCaseRules[3], check }]),
        )!;
        const settle = async () => {
            await nextTick();
            await vi.advanceTimersByTimeAsync(VALIDATION_DEBOUNCE);
        };

        expect(results.value).toEqual([]);
        expect(check).toHaveBeenCalledTimes(1);

        ctx.commandManager.dispatch(
            new UpdateElementCommand(el.id, { data: { label: '' } }),
        );
        await nextTick();
        ctx.commandManager.dispatch(
            new AddElementCommand(
                createElement('uml.note', { x: 0, y: 0 }, ctx.doc),
            ),
        );
        await nextTick();
        expect(check).toHaveBeenCalledTimes(1);

        await settle();
        expect(check).toHaveBeenCalledTimes(2);
        expect(severityById.value).toEqual(new Map([['a', 'warning']]));

        ctx.commandManager.undo();
        ctx.commandManager.undo();
        await settle();
        expect(results.value).toEqual([]);
        scope.stop();
    });
});
