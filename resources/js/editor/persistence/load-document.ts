import { validateReferentialIntegrity } from '../serialization/referential-integrity';
import { parseDocument } from '../serialization/serializer';
import type { DiagramDocument } from '../types/document';

export type LoadResult =
    | { ok: true; document: DiagramDocument }
    | { ok: false; reason: 'schema' | 'integrity'; details: string[] };

/**
 * Dokument sa servera prije nego uđe u editor: shema, migracije, integritet.
 * Nevaljan se samo odbija, nikad ne popravlja. Vraća kopiju, nezavisnu od `raw`.
 */
export function loadDocument(raw: unknown): LoadResult {
    const parsed = parseDocument(JSON.stringify(raw));

    if (!parsed.ok || !parsed.document) {
        return { ok: false, reason: 'schema', details: parsed.errors };
    }

    const details = validateReferentialIntegrity(parsed.document);

    return details.length > 0
        ? { ok: false, reason: 'integrity', details }
        : { ok: true, document: parsed.document };
}
