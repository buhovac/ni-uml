/**
 * Jedino mjesto koje poziva JSON API (docs/api.md): CSRF, zaglavlja i
 * pretvaranje grešaka u ApiError.
 */
export type ApiErrorKind =
    | 'unauthenticated'
    | 'forbidden'
    | 'notFound'
    | 'conflict'
    | 'tooLarge'
    | 'sessionExpired'
    | 'validation'
    | 'network'
    | 'server';

const KIND_BY_STATUS: Record<number, ApiErrorKind> = {
    401: 'unauthenticated',
    403: 'forbidden',
    404: 'notFound',
    413: 'tooLarge',
    419: 'sessionExpired',
    422: 'validation',
};

export class ApiError extends Error {
    constructor(
        readonly kind: ApiErrorKind,
        /** Samo kod `validation`: putanja polja → poruke. */
        readonly errors: Record<string, string[]> = {},
        /** Samo kod `conflict`: šta je sada na serveru. */
        readonly conflict?: { version: number; updatedAt: string },
    ) {
        super(`API request failed: ${kind}`);
        this.name = 'ApiError';
    }
}

/** Oblik koji vraćaju Wayfinder rute. */
type Endpoint = { url: string; method: string };

function xsrfToken(): string {
    const cookie = document.cookie
        .split('; ')
        .find((part) => part.startsWith('XSRF-TOKEN='));

    return cookie ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) : '';
}

/**
 * Vraća `data` iz odgovora, ili undefined kad odgovor nema tijela (204).
 */
export async function sendRequest<T>(
    { url, method }: Endpoint,
    body?: unknown,
): Promise<T> {
    let response: Response;

    try {
        response = await fetch(url, {
            // fetch ne pretvara `patch` u velika slova.
            method: method.toUpperCase(),
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new ApiError('network');
    }

    if (response.status === 204) {
        return undefined as T;
    }

    // Greška ispred aplikacije (npr. 413 ili 502 od proxyja) nije JSON.
    const json = await response.json().catch(() => null);

    if (response.status === 409 && json?.code === 'version_conflict') {
        throw new ApiError('conflict', undefined, {
            version: json.version,
            updatedAt: json.updated_at,
        });
    }

    if (!response.ok) {
        throw new ApiError(
            KIND_BY_STATUS[response.status] ?? 'server',
            json?.errors,
        );
    }

    if (json === null) {
        throw new ApiError('server');
    }

    return json.data;
}
