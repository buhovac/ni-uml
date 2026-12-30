/**
 * Jezgra validacije (Etapa 10): čista funkcija nad DiagramDocumentom. Ne zna
 * ništa o UML-u, Vue Flowu ni exporteru; pravila dobiva izvana, pa se novo
 * pravilo dodaje bez izmjene ovog fajla.
 *
 * Nalazi su savjetodavni: ništa ovdje ne blokira učitavanje ni spremanje. To
 * rade shema i referencijalni integritet (serialization/, server).
 */
import { elementsById } from '../geometry/geometry';
import type { DiagramDocument, DiagramElement } from '../types/document';

/** Od najteže prema najlakšoj; ovim redom se nalazi i prikazuju. */
export const SEVERITIES = ['error', 'warning', 'info'] as const;

export type Severity = (typeof SEVERITIES)[number];

/** Na šta se nalaz odnosi: to se označava na platnu i odabire klikom. */
export interface RuleFinding {
    message: string;
    elementIds: string[];
    connectionIds: string[];
}

export interface DiagramValidationResult extends RuleFinding {
    ruleId: string;
    severity: Severity;
}

export interface ValidationContext {
    doc: DiagramDocument;
    byId: ReadonlyMap<string, DiagramElement>;
}

export interface ValidationRule {
    /** Stabilan opisni kod, npr. 'actor-inside-boundary'. */
    id: string;
    severity: Severity;
    /** Mora podnijeti i strukturno neispravan dokument. */
    check: (context: ValidationContext) => RuleFinding[];
}

/** Redoslijed: težina, zatim redoslijed pravila, zatim redoslijed u dokumentu. */
export function validateDiagram(
    doc: DiagramDocument,
    rules: readonly ValidationRule[],
): DiagramValidationResult[] {
    const context: ValidationContext = { doc, byId: elementsById(doc) };
    const results = rules.flatMap((rule) =>
        rule.check(context).map((finding) => ({
            ruleId: rule.id,
            severity: rule.severity,
            ...finding,
        })),
    );

    return SEVERITIES.flatMap((severity) =>
        results.filter((result) => result.severity === severity),
    );
}

/** Najteža severity po ID-u elementa ili veze, za oznake na platnu. */
export function severityByTarget(
    results: readonly DiagramValidationResult[],
): Map<string, Severity> {
    const map = new Map<string, Severity>();

    for (const { severity, elementIds, connectionIds } of results) {
        for (const id of [...elementIds, ...connectionIds]) {
            const current = map.get(id);

            if (
                !current ||
                SEVERITIES.indexOf(severity) < SEVERITIES.indexOf(current)
            ) {
                map.set(id, severity);
            }
        }
    }

    return map;
}
