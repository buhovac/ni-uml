import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '@/i18n';
import { ApiError, sendRequest } from '../client';
import { errorText } from '../error-text';

const fetchMock = vi.fn<typeof fetch>();
const endpoint = { url: '/api/projects', method: 'post' };

const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status });

async function failure(response: Response): Promise<ApiError> {
    fetchMock.mockResolvedValueOnce(response);

    return sendRequest(endpoint).then(
        () => expect.fail('zahtjev je trebao pasti'),
        (error) => error,
    );
}

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('document', { cookie: 'a=1; XSRF-TOKEN=abc%3D%3D; b=2' });
});

afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
});

describe('sendRequest', () => {
    it('šalje JSON s dekodiranim CSRF tokenom i vraća data', async () => {
        fetchMock.mockResolvedValueOnce(json(201, { data: { id: 'p1' } }));

        await expect(sendRequest(endpoint, { name: 'X' })).resolves.toEqual({
            id: 'p1',
        });

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('/api/projects');
        expect(init).toMatchObject({
            method: 'POST',
            credentials: 'same-origin',
            body: '{"name":"X"}',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-XSRF-TOKEN': 'abc==',
            },
        });
    });

    it('204 nema tijela', async () => {
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

        await expect(sendRequest(endpoint)).resolves.toBeUndefined();
    });

    it.each([
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [404, 'notFound'],
        [413, 'tooLarge'],
        [419, 'sessionExpired'],
        [422, 'validation'],
        [500, 'server'],
        [429, 'server'],
    ])('status %i je greška %s', async (status, kind) => {
        const error = await failure(json(status, { message: 'x' }));

        expect(error).toBeInstanceOf(ApiError);
        expect(error.kind).toBe(kind);
    });

    it('422 nosi greške po poljima', async () => {
        const errors = { name: ['The name field is required.'] };

        expect((await failure(json(422, { errors }))).errors).toEqual(errors);
    });

    it('409 nosi verziju sa servera', async () => {
        const error = await failure(
            json(409, {
                message: 'x',
                code: 'version_conflict',
                version: 7,
                updated_at: '2026-12-29T15:00:00Z',
            }),
        );

        expect(error.kind).toBe('conflict');
        expect(error.conflict).toEqual({
            version: 7,
            updatedAt: '2026-12-29T15:00:00Z',
        });
    });

    it('409 bez poznatog koda nije sukob verzija', async () => {
        const error = await failure(json(409, { message: 'x' }));

        expect(error.kind).toBe('server');
        expect(error.conflict).toBeUndefined();
    });

    it('greška koja nije JSON i dalje se prepoznaje po statusu', async () => {
        const html = new Response('<html>413</html>', { status: 413 });

        expect((await failure(html)).kind).toBe('tooLarge');
    });

    it('uspješan odgovor koji nije JSON je greška servera', async () => {
        expect((await failure(new Response('<html>'))).kind).toBe('server');
    });

    it('prekid mreže je greška network', async () => {
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        await expect(sendRequest(endpoint)).rejects.toMatchObject({
            kind: 'network',
        });
    });
});

describe('errorText', () => {
    it('greška polja name ide uz polje', () => {
        const error = new ApiError('validation', { name: ['Required.'] });

        expect(errorText(error)).toEqual({ field: 'Required.' });
    });

    it('validacija bez greške polja name ide uz formu', () => {
        expect(errorText(new ApiError('validation'))).toEqual({
            form: t.requestErrors.validation,
        });
    });

    it('404 koristi poruku stranice', () => {
        expect(errorText(new ApiError('notFound'), 'Gone.')).toEqual({
            form: 'Gone.',
        });
    });

    it('nepoznata greška se zapisuje i dobija opštu poruku', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(errorText(new Error('bug'))).toEqual({
            form: t.requestErrors.server,
        });
        expect(log).toHaveBeenCalledOnce();
        log.mockRestore();
    });
});
