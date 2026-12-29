import { ApiError } from '@/api/client';
import { t } from '../i18n';

export type SaveError = {
    message: string;
    /** Kod 422: putanja u dokumentu i šta s njom nije u redu. */
    problems: string[];
    /** Istekla sesija: ponudi prijavu u drugoj kartici. */
    needsLogin: boolean;
};

export function describeSaveError(error: unknown): SaveError {
    const base = { problems: [], needsLogin: false };

    if (!(error instanceof ApiError)) {
        // Greška u kodu, ne odgovor servera: korisniku poruka, nama trag.
        console.error(error);

        return { ...base, message: t.save.errors.server };
    }

    switch (error.kind) {
        case 'unauthenticated':
        case 'sessionExpired':
            return {
                ...base,
                message: t.save.errors.sessionExpired,
                needsLogin: true,
            };
        case 'validation':
            return {
                ...base,
                message: t.save.errors.validation,
                problems: Object.entries(error.errors).map(
                    ([path, messages]) => `${path}: ${messages.join(' ')}`,
                ),
            };
        default:
            return { ...base, message: t.save.errors[error.kind] };
    }
}
