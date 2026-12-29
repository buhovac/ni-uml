import { t } from '@/i18n';
import { ApiError } from './client';

export type ErrorText = {
    /** Greška polja `name`, prikazuje se uz polje. */
    field?: string;
    /** Greška cijele radnje. */
    form?: string;
};

export function errorText(
    error: unknown,
    notFound: string = t.requestErrors.notFound,
): ErrorText {
    if (!(error instanceof ApiError)) {
        // Greška u kodu, ne odgovor servera: korisniku poruka, nama trag.
        console.error(error);

        return { form: t.requestErrors.server };
    }

    if (error.kind === 'validation' && error.errors.name?.length) {
        return { field: error.errors.name[0] };
    }

    return {
        form:
            error.kind === 'notFound' ? notFound : t.requestErrors[error.kind],
    };
}
