import { beforeEach, describe, expect, it } from 'vitest';
import { effectScope, nextTick, reactive, ref } from 'vue';
import schema from '../../../../schemas/diagram-document.v1.schema.json';
import { CommandManager } from '../commands/command';
import {
    AddConnectionCommand,
    AddElementCommand,
    UpdateElementCommand,
} from '../commands/commands';
import { exportToSvg } from '../export/svg-exporter';
import { useFieldDraft } from '../properties/field-draft';
import {
    describeProperties,
    dispatchPropertyChange,
    propertyChangeToCommand,
} from '../properties/properties';
import type { PropertyTarget } from '../properties/properties';
import { parseDocument, serializeDocument } from '../serialization/serializer';
import { createEmptyDocument } from '../types/document';
import type { DiagramDocument, ElementType } from '../types/document';
import { layoutConnectionLabels } from '../uml-use-case/connection-labels';
import { umlUseCaseRegistry } from '../uml-use-case/definitions';
import { createConnection, createElement } from '../uml-use-case/factory';

const ELEMENT_TYPES = Object.keys(umlUseCaseRegistry.nodes) as ElementType[];

let doc: DiagramDocument;
let cm: CommandManager;
let undoable: number;
let ids: Record<string, string>;
let connection: PropertyTarget;

const element = (type: ElementType): PropertyTarget => ({
    kind: 'element',
    id: ids[type],
});
const dataOf = (type: ElementType) =>
    doc.elements.find((e) => e.id === ids[type])!.data;
const change = (target: PropertyTarget, key: string, value: string) =>
    dispatchPropertyChange({ doc, commandManager: cm }, target, key, value);

beforeEach(() => {
    // `reactive` kao u editor-context.ts: običan objekt bi sakrio greške
    // kloniranja koje se javljaju samo nad Vue Proxyjem.
    doc = reactive(createEmptyDocument('Test')) as DiagramDocument;
    undoable = 0;
    cm = new CommandManager(doc, () => undoable++);
    ids = {};

    for (const type of ELEMENT_TYPES) {
        const el = createElement(type, { x: 0, y: 0 }, doc);
        ids[type] = el.id;
        cm.dispatch(new AddElementCommand(el));
    }

    const conn = createConnection(
        'uml.include',
        { elementId: ids['uml.actor'], anchorId: 'right' },
        { elementId: ids['uml.use-case'], anchorId: 'left' },
    );
    connection = { kind: 'connection', id: conn.id };
    cm.dispatch(new AddConnectionCommand(conn));
    undoable = 0;
});

describe('polja iz registryja', () => {
    it.each(ELEMENT_TYPES)('%s: polja prate definiciju tipa', (type) => {
        const { typeLabel, fields } = describeProperties(element(type), doc)!;
        const def = umlUseCaseRegistry.nodes[type];

        expect(typeLabel).toBe(def.label);
        expect(fields.map((f) => f.definition)).toEqual(def.properties);
        expect(
            def.properties.filter((property) => property.inlineEdit),
        ).toHaveLength(1);
    });

    it('novo svojstvo u registryju pojavi se bez izmjene ostalog koda', () => {
        const useCase = umlUseCaseRegistry.nodes['uml.use-case'];
        const registry = {
            ...umlUseCaseRegistry,
            nodes: {
                ...umlUseCaseRegistry.nodes,
                'uml.use-case': {
                    ...useCase,
                    properties: [
                        ...useCase.properties,
                        {
                            key: 'description',
                            label: 'Opis',
                            control: 'multiline' as const,
                        },
                    ],
                },
            },
        };
        const target = element('uml.use-case');

        cm.dispatch(
            propertyChangeToCommand(target, 'description', 'A', doc, registry)!,
        );

        const fields = describeProperties(target, doc, registry)!.fields;
        expect(fields.map((f) => [f.definition.key, f.value])).toEqual([
            ['label', 'Use Case'],
            ['description', 'A'],
        ]);
    });

    it('veza nudi sve vrste iz registryja', () => {
        const [type, label] = describeProperties(connection, doc)!.fields;

        expect(type.value).toBe('uml.include');
        expect(type.options.map((o) => o.value)).toEqual(
            Object.keys(umlUseCaseRegistry.edges),
        );
        expect(label.value).toBe('');
    });

    it('maxLength odgovara JSON shemi', () => {
        for (const variant of schema.definitions.element.allOf[1].oneOf!) {
            const type = variant.properties.type.const;
            const data = variant.properties.data
                .properties as unknown as Record<
                string,
                { maxLength: number }
            >;

            for (const p of umlUseCaseRegistry.nodes[type].properties) {
                expect(p.maxLength).toBe(data[p.key].maxLength);
            }
        }

        const labelMax =
            schema.definitions.connection.properties.labels.items.properties
                .text.maxLength;

        for (const edge of Object.values(umlUseCaseRegistry.edges)) {
            expect(
                edge.properties.find((p) => p.key === 'label')?.maxLength,
            ).toBe(labelMax);
        }
    });
});

describe('izmjena svojstva → Command', () => {
    it('naziv: execute, undo, redo', () => {
        change(element('uml.actor'), 'label', '  Klijent ');
        expect(dataOf('uml.actor')).toEqual({ label: 'Klijent' });
        expect(undoable).toBe(1);

        cm.undo();
        expect(dataOf('uml.actor')).toEqual({ label: 'Actor' });

        cm.redo();
        expect(dataOf('uml.actor')).toEqual({ label: 'Klijent' });
    });

    it('note čuva redove i razmake', () => {
        change(element('uml.note'), 'text', ' prvi\n  drugi\n');
        expect(dataOf('uml.note')).toEqual({ text: ' prvi\n  drugi\n' });
    });

    it('nepromijenjena vrijednost ili nepostojeća meta ne daje Command', () => {
        change(element('uml.actor'), 'label', 'Actor ');
        change(element('uml.actor'), 'nepoznato', 'x');
        change(connection, 'type', 'uml.include');
        change(connection, 'type', 'uml.nepoznato');
        change(connection, 'label', '');
        change({ kind: 'element', id: 'nema' }, 'label', 'x');

        expect(undoable).toBe(0);
    });

    it('prazan stereotip uklanja polje iz modela', () => {
        change(element('uml.actor'), 'stereotype', 'system');
        expect(exportToSvg(doc, umlUseCaseRegistry)).toContain(
            '&lt;&lt;system&gt;&gt;',
        );

        change(element('uml.actor'), 'stereotype', '');
        expect(Object.keys(dataOf('uml.actor'))).toEqual(['label']);
    });

    it('vrsta veze mijenja crtu i strelicu, čuva boju; undo/redo', () => {
        const conn = () => doc.connections[0];
        conn().style.stroke = '#ff0000';

        change(connection, 'type', 'uml.generalization');
        const changed = {
            stroke: '#ff0000',
            strokeWidth: 2,
            arrowEnd: 'triangle-hollow',
        };
        expect(conn().type).toBe('uml.generalization');
        expect(conn().style).toEqual(changed);
        expect('dash' in conn().style).toBe(false);

        cm.undo();
        expect(conn().type).toBe('uml.include');
        expect(conn().style.dash).toEqual([6, 4]);

        cm.redo();
        expect(conn().type).toBe('uml.generalization');
        expect(conn().style).toEqual(changed);
    });

    it('labela veze: dodavanje, izmjena čuva poziciju, brisanje, undo', () => {
        change(connection, 'label', 'plaća');
        expect(doc.connections[0].labels).toEqual([
            { text: 'plaća', position: 0.5 },
        ]);

        doc.connections[0].labels[0].position = 0.2;
        change(connection, 'label', 'rezervira');
        expect(doc.connections[0].labels).toEqual([
            { text: 'rezervira', position: 0.2 },
        ]);

        change(connection, 'label', '');
        expect(doc.connections[0].labels).toEqual([]);

        cm.undo();
        expect(doc.connections[0].labels[0].text).toBe('rezervira');
    });

    it('izmijenjeni dokument i dalje prolazi JSON shemu', () => {
        change(element('uml.actor'), 'stereotype', 'system');
        change(element('uml.note'), 'text', 'a\nb');
        change(connection, 'type', 'uml.association');
        change(connection, 'label', 'koristi');

        expect(parseDocument(serializeDocument(doc)).errors).toEqual([]);
    });

    it('UpdateElementCommand radi nad style nad reactive dokumentom', () => {
        const id = ids['uml.note'];
        cm.dispatch(new UpdateElementCommand(id, { style: { fontSize: 20 } }));
        cm.undo();
        expect(doc.elements.find((e) => e.id === id)!.style.fontSize).toBe(13);
    });
});

describe('raspored labela veze', () => {
    it('korisnička i UML labela na istoj poziciji ne preklapaju se', () => {
        const [user, uml] = layoutConnectionLabels(
            [{ text: 'plaća', position: 0.5 }],
            '<<include>>',
        );

        expect(user.offsetY).toBe(-6);
        expect(uml.offsetY).toBeLessThan(user.offsetY - 13);
    });

    it('labele na različitim pozicijama ostaju uz liniju', () => {
        const placed = layoutConnectionLabels(
            [{ text: 'plaća', position: 0.2 }],
            '<<include>>',
        );

        expect(placed.map((l) => l.offsetY)).toEqual([-6, -6]);
    });
});

describe('useFieldDraft', () => {
    function setup() {
        const target = ref<PropertyTarget>({ kind: 'element', id: 'a' });
        const value = ref('staro');
        const commits: [string, string][] = [];
        const field = effectScope().run(() =>
            useFieldDraft({
                target: () => target.value,
                value: () => value.value,
                onCommit: (t, v) => {
                    commits.push([t.id, v]);

                    if (t.id === target.value.id) {
                        value.value = v;
                    }
                },
            }),
        )!;

        return { target, value, commits, ...field };
    }

    it('tipkanje ne potvrđuje; Enter pa blur potvrđuju jednom', async () => {
        const f = setup();

        for (const text of ['n', 'no', 'nov', 'novo']) {
            f.draft.value = text;
            await nextTick();
        }

        expect(f.commits).toEqual([]);

        f.commit();
        f.commit();
        await nextTick();
        f.commit();

        expect(f.commits).toEqual([['a', 'novo']]);
        expect(f.draft.value).toBe('novo');
    });

    it('cancel odbacuje unos pa kasniji blur ne potvrđuje ništa', () => {
        const f = setup();
        f.draft.value = 'novo';
        f.cancel();
        f.commit();

        expect(f.draft.value).toBe('staro');
        expect(f.commits).toEqual([]);
    });

    it('promjena odabira primjenjuje unos na STARI element', async () => {
        const f = setup();
        f.draft.value = 'novo';
        f.target.value = { kind: 'element', id: 'b' };
        f.value.value = 'drugi';
        await nextTick();

        expect(f.commits).toEqual([['a', 'novo']]);
        expect(f.draft.value).toBe('drugi');
    });

    it('vanjska izmjena (undo) osvježava polje', async () => {
        const f = setup();
        f.value.value = 'iz undo';
        await nextTick();

        expect(f.draft.value).toBe('iz undo');
        expect(f.commits).toEqual([]);
    });
});
