/**
 * Čitanje i izmjena svojstava opisanih u registryju (PropertyDefinition).
 * Properties panel i inline editor koriste ISTI put: vrijednost → Command.
 * Bez DOM-a i Vue komponenti, da bude unit testabilno.
 */
import type { EditorContext } from '../adapter/editor-context';
import type { Command } from '../commands/command';
import {
    UpdateConnectionCommand,
    UpdateElementCommand,
} from '../commands/commands';
import type {
    DiagramTypeRegistry,
    PropertyDefinition,
} from '../types/definitions';
import type {
    ConnectionType,
    DiagramConnection,
    DiagramDocument,
    DiagramElement,
} from '../types/document';
import { umlUseCaseRegistry } from '../uml-use-case/definitions';

export interface PropertyTarget {
    kind: 'element' | 'connection';
    id: string;
}

export interface PropertyFieldModel {
    definition: PropertyDefinition;
    value: string;
    /** Samo za control 'connection-type'. */
    options: { value: string; label: string }[];
}

interface ResolvedTarget {
    typeLabel: string;
    properties: PropertyDefinition[];
    read: (key: string) => string;
    update: (definition: PropertyDefinition, value: string) => Command | null;
}

function resolveElement(
    el: DiagramElement,
    registry: DiagramTypeRegistry,
): ResolvedTarget {
    const def = registry.nodes[el.type];
    const data = el.data as Record<string, string | undefined>;

    return {
        typeLabel: def.label,
        properties: def.properties,
        read: (key) => data[key] ?? '',
        update: ({ key, optional }, value) =>
            new UpdateElementCommand(el.id, {
                data: { [key]: optional && value === '' ? undefined : value },
            }),
    };
}

function resolveConnection(
    conn: DiagramConnection,
    registry: DiagramTypeRegistry,
): ResolvedTarget {
    const def = registry.edges[conn.type];

    return {
        typeLabel: def.label,
        properties: def.properties,
        read: (key) =>
            key === 'type' ? conn.type : (conn.labels[0]?.text ?? ''),
        update: ({ key }, value) => {
            if (key === 'type') {
                const next = registry.edges[value];

                // Crta i strelica su semantika vrste veze pa se mijenjaju s
                // njom; boja i debljina ostaju kakve jesu.
                return next
                    ? new UpdateConnectionCommand(conn.id, {
                          type: value as ConnectionType,
                          style: {
                              dash: next.defaultStyle.dash,
                              arrowEnd: next.defaultStyle.arrowEnd,
                          },
                      })
                    : null;
            }

            const [first, ...rest] = conn.labels;

            return new UpdateConnectionCommand(conn.id, {
                labels:
                    value === ''
                        ? rest
                        : [
                              { text: value, position: first?.position ?? 0.5 },
                              ...rest,
                          ],
            });
        },
    };
}

function resolveTarget(
    target: PropertyTarget,
    doc: DiagramDocument,
    registry: DiagramTypeRegistry,
): ResolvedTarget | null {
    if (target.kind === 'element') {
        const el = doc.elements.find((e) => e.id === target.id);

        return el ? resolveElement(el, registry) : null;
    }

    const conn = doc.connections.find((c) => c.id === target.id);

    return conn ? resolveConnection(conn, registry) : null;
}

/** Polja za odabrani element/vezu, generirana iz registryja. */
export function describeProperties(
    target: PropertyTarget,
    doc: DiagramDocument,
    registry: DiagramTypeRegistry = umlUseCaseRegistry,
): { typeLabel: string; fields: PropertyFieldModel[] } | null {
    const resolved = resolveTarget(target, doc, registry);

    if (!resolved) {
        return null;
    }

    return {
        typeLabel: resolved.typeLabel,
        fields: resolved.properties.map((definition) => ({
            definition,
            value: resolved.read(definition.key),
            options:
                definition.control === 'connection-type'
                    ? Object.values(registry.edges).map((edge) => ({
                          value: edge.type,
                          label: edge.label,
                      }))
                    : [],
        })),
    };
}

/**
 * Command za novu vrijednost svojstva, ili null ako nema šta promijeniti
 * (ista vrijednost, nepoznato svojstvo, element/veza više ne postoji).
 */
export function propertyChangeToCommand(
    target: PropertyTarget,
    key: string,
    rawValue: string,
    doc: DiagramDocument,
    registry: DiagramTypeRegistry = umlUseCaseRegistry,
): Command | null {
    const resolved = resolveTarget(target, doc, registry);
    const definition = resolved?.properties.find((p) => p.key === key);

    if (!resolved || !definition) {
        return null;
    }

    const value =
        definition.control === 'multiline' ? rawValue : rawValue.trim();

    return value === resolved.read(key)
        ? null
        : resolved.update(definition, value);
}

export function dispatchPropertyChange(
    ctx: Pick<EditorContext, 'doc' | 'commandManager'>,
    target: PropertyTarget,
    key: string,
    value: string,
): void {
    const cmd = propertyChangeToCommand(target, key, value, ctx.doc);

    if (cmd) {
        ctx.commandManager.dispatch(cmd);
    }
}
