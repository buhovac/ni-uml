/**
 * UML pravila za Use Case dijagram. Novo pravilo = novi unos u
 * `umlUseCaseRules`.
 *
 * Namjerno nisu dio `umlUseCaseRegistry`: njega uvozi SVG exporter, a exporter
 * i validacija ne smiju ovisiti jedno o drugom.
 */
import { t } from '../i18n';
import type {
    ConnectionType,
    DiagramConnection,
    DiagramElement,
    ElementType,
} from '../types/document';
import type {
    RuleFinding,
    ValidationContext,
    ValidationRule,
} from '../validation/validate-diagram';
import { umlUseCaseRegistry } from './definitions';

const text = t.validation.rules;

const onElement = (el: DiagramElement, message: string): RuleFinding => ({
    message,
    elementIds: [el.id],
    connectionIds: [],
});

const onConnection = (
    conn: DiagramConnection,
    message: string,
): RuleFinding => ({ message, elementIds: [], connectionIds: [conn.id] });

const edgeLabel = (conn: DiagramConnection): string =>
    umlUseCaseRegistry.edges[conn.type].label;

/** Npr. 'Actor “Kupac”', ili samo 'Actor' kad nema naziva. */
function describe(el: DiagramElement): string {
    const { label } = umlUseCaseRegistry.nodes[el.type];
    const name = 'label' in el.data ? el.data.label.trim() : '';

    return name ? text.named(label, name) : label;
}

const isSelfConnection = (conn: DiagramConnection): boolean =>
    conn.source.elementId === conn.target.elementId;

/* ------------------------------ struktura ------------------------------ */

const missingElement: ValidationRule = {
    id: 'connection-to-missing-element',
    severity: 'error',
    check: ({ doc, byId }) =>
        doc.connections
            .filter(
                ({ source, target }) =>
                    !byId.has(source.elementId) || !byId.has(target.elementId),
            )
            .map((conn) =>
                onConnection(conn, text.missingElement(edgeLabel(conn))),
            ),
};

const missingParent: ValidationRule = {
    id: 'missing-parent',
    severity: 'error',
    check: ({ doc, byId }) =>
        doc.elements
            .filter(({ parentId }) => parentId && !byId.has(parentId))
            .map((el) => onElement(el, text.missingParent(describe(el)))),
};

/** Jedan nalaz po ciklusu. Svaki se element obiđe jednom. */
const circularHierarchy: ValidationRule = {
    id: 'circular-hierarchy',
    severity: 'error',
    check: ({ doc, byId }) => {
        const visited = new Set<string>();
        const findings: RuleFinding[] = [];

        for (const start of doc.elements) {
            const trail: string[] = [];
            let el: DiagramElement | undefined = start;

            while (el && !visited.has(el.id)) {
                visited.add(el.id);
                trail.push(el.id);
                el = el.parentId ? byId.get(el.parentId) : undefined;
            }

            const cycleStart = el ? trail.indexOf(el.id) : -1;

            if (el && cycleStart !== -1) {
                findings.push({
                    message: text.circularHierarchy(describe(el)),
                    elementIds: trail.slice(cycleStart),
                    connectionIds: [],
                });
            }
        }

        return findings;
    },
};

/* --------------------------------- UML --------------------------------- */

/** Koja su polja obavezna određuje `warnIfEmpty` u registryju. */
const missingName: ValidationRule = {
    id: 'missing-name',
    severity: 'warning',
    check: ({ doc }) =>
        doc.elements.flatMap((el) => {
            const def = umlUseCaseRegistry.nodes[el.type];
            const data = el.data as Record<string, string | undefined>;

            return def.properties
                .filter(
                    ({ key, warnIfEmpty }) => warnIfEmpty && !data[key]?.trim(),
                )
                .map(() => onElement(el, text.missingName(def.label)));
        }),
};

/** Po `parentId`, ne po vizualnom preklapanju (BR18). */
const actorInsideBoundary: ValidationRule = {
    id: 'actor-inside-boundary',
    severity: 'warning',
    check: ({ doc, byId }) =>
        doc.elements.flatMap((el) => {
            const parent = el.parentId ? byId.get(el.parentId) : undefined;

            return el.type === 'uml.actor' &&
                parent?.type === 'uml.system-boundary'
                ? [
                      onElement(
                          el,
                          text.actorInsideBoundary(
                              describe(el),
                              describe(parent),
                          ),
                      ),
                  ]
                : [];
        }),
};

const bothUseCases = (source: ElementType, target: ElementType): boolean =>
    source === 'uml.use-case' && target === 'uml.use-case';

/**
 * Dopušteni krajevi. Stvarno obrnut smjer include/extend između dva use casea
 * ne može se prepoznati iz dokumenta, pa se provjeravaju samo tipovi krajeva.
 */
const COMPATIBLE: Record<
    ConnectionType,
    (source: ElementType, target: ElementType) => boolean
> = {
    // Note: nema zasebne vrste veze za bilješke, pa association služi i za to.
    'uml.association': (source, target) =>
        source === 'uml.note' ||
        target === 'uml.note' ||
        (source === 'uml.actor' && target === 'uml.use-case') ||
        (source === 'uml.use-case' && target === 'uml.actor'),
    'uml.include': bothUseCases,
    'uml.extend': bothUseCases,
    'uml.generalization': (source, target) =>
        source === target &&
        (source === 'uml.actor' || source === 'uml.use-case'),
};

const incompatible = (
    type: ConnectionType,
    id: string,
    expected: string,
): ValidationRule => ({
    id,
    severity: 'warning',
    check: ({ doc, byId }: ValidationContext) =>
        doc.connections.flatMap((conn) => {
            const source = byId.get(conn.source.elementId);
            const target = byId.get(conn.target.elementId);

            // Nepostojeći kraj i veza na sebe imaju svoja pravila.
            return conn.type !== type ||
                !source ||
                !target ||
                isSelfConnection(conn) ||
                COMPATIBLE[type](source.type, target.type)
                ? []
                : [
                      onConnection(
                          conn,
                          text.incompatible(
                              edgeLabel(conn),
                              describe(source),
                              describe(target),
                              expected,
                          ),
                      ),
                  ];
        }),
});

const selfConnection: ValidationRule = {
    id: 'self-connection',
    severity: 'warning',
    check: ({ doc, byId }) =>
        doc.connections.flatMap((conn) => {
            const el = byId.get(conn.source.elementId);

            return el && isSelfConnection(conn)
                ? [
                      onConnection(
                          conn,
                          text.selfConnection(edgeLabel(conn), describe(el)),
                      ),
                  ]
                : [];
        }),
};

/**
 * Isti tip između istih elemenata, bez obzira na anchore i labele; association
 * nema smjer. Prijavljuje se svaka veza nakon prve, jer je ona suvišna.
 */
const duplicateConnection: ValidationRule = {
    id: 'duplicate-connection',
    severity: 'warning',
    check: ({ doc, byId }) => {
        const seen = new Set<string>();

        return doc.connections.flatMap((conn) => {
            const source = byId.get(conn.source.elementId);
            const target = byId.get(conn.target.elementId);

            if (!source || !target) {
                return [];
            }

            const ends = [source.id, target.id];
            const key = JSON.stringify([
                conn.type,
                ...(conn.type === 'uml.association' ? ends.sort() : ends),
            ]);

            if (!seen.has(key)) {
                seen.add(key);

                return [];
            }

            return [
                onConnection(
                    conn,
                    text.duplicateConnection(
                        edgeLabel(conn),
                        describe(source),
                        describe(target),
                    ),
                ),
            ];
        });
    },
};

export const umlUseCaseRules: readonly ValidationRule[] = [
    missingElement,
    missingParent,
    circularHierarchy,
    missingName,
    actorInsideBoundary,
    incompatible(
        'uml.association',
        'incompatible-association',
        text.expected.association,
    ),
    incompatible('uml.include', 'incompatible-include', text.expected.useCases),
    incompatible('uml.extend', 'incompatible-extend', text.expected.useCases),
    incompatible(
        'uml.generalization',
        'incompatible-generalization',
        text.expected.generalization,
    ),
    selfConnection,
    duplicateConnection,
];
