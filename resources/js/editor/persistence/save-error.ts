import { ApiError } from '@/api/client';
import { t } from '../i18n';

export type SaveError = {
    message: string;
    /** Kod 422: putanja u dokumentu i šta s njom nije u redu. */
    problems: string[];
    /** Istekla sesija: ponudi prijavu u drugoj kartici. */
    needsLogin: boolean;
    /**
     * Kad autosave smije ponovo: sam (prolazna greška), tek nakon nove izmjene
     * (server bi isti sadržaj opet odbio), ili tek na ručno spremanje.
     */
    retry: 'auto' | 'change' | 'manual';
};

export function describeSaveError(error: unknown): SaveError {
    const base: Omit<SaveError, 'message'> = {
        problems: [],
        needsLogin: false,
        retry: 'change',
    };

    if (!(error instanceof ApiError)) {
        // Greška u kodu, ne odgovor servera: korisniku poruka, nama trag.
        console.error(error);

        return { ...base, message: t.save.errors.server, retry: 'auto' };
    }

    switch (error.kind) {
        case 'unauthenticated':
        case 'sessionExpired':
            return {
                ...base,
                message: t.save.errors.sessionExpired,
                needsLogin: true,
                retry: 'manual',
            };
        case 'validation':
            return {
                ...base,
                message: t.save.errors.validation,
                problems: Object.entries(error.errors).map(
                    ([path, messages]) => `${path}: ${messages.join(' ')}`,
                ),
            };
        case 'network':
            return { ...base, message: t.save.errors.network, retry: 'auto' };
        case 'server':
        case 'conflict': // Sukob obrađuje saver; ovdje samo ako je nepotpun.
            return { ...base, message: t.save.errors.server, retry: 'auto' };
        default:
            return { ...base, message: t.save.errors[error.kind] };
    }
}
