import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import type { DiagramWithDocument } from '@/api/projects';
import { createKeyboardShortcutHandler } from '../commands/keyboard-shortcuts';
import { t } from '../i18n';
import { AUTOSAVE, retryDelay } from '../persistence/autosave-timing';
import { commitFocusedField } from '../persistence/commit-focused-field';
import { useFieldDraft } from '../properties/field-draft';
import { dispatchPropertyChange } from '../properties/properties';
import { createEmptyDocument } from '../types/document';
import { editor, fakeClient, saverFor } from './saver-helpers';

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const settled = () => wait(0);

function setup(version = 1) {
    const { ctx, add } = editor();
    const client = fakeClient();

    return { ctx, add, client, saver: saverFor(ctx, version, client) };
}

const conflict = (version: number) =>
    new ApiError('conflict', undefined, {
        version,
        updatedAt: '2026-12-29T15:00:00Z',
    });

const latest = (version: number, document: unknown) =>
    ({
        id: 'd1',
        name: 'Test',
        version,
        updated_at: '2026-12-29T16:00:00Z',
        document,
    }) as DiagramWithDocument;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('kada autosave šalje', () => {
    it('tek nakon stanke bez izmjena', async () => {
        const { add, client, saver } = setup();

        await wait(60_000);
        expect(client.send).not.toHaveBeenCalled();

        add();
        await wait(AUTOSAVE.debounce - 1);
        add();
        await wait(AUTOSAVE.debounce - 1);
        expect(client.send).not.toHaveBeenCalled();

        await wait(1);
        expect(client.send).toHaveBeenCalledOnce();
        expect(client.sent[0].document.elements).toHaveLength(2);

        client.succeed(2);
        await settled();
        expect(saver.status.value).toBe('clean');
        await wait(60_000);
        expect(client.send).toHaveBeenCalledOnce();
    });

    it('najkasnije nakon gornje granice, i kad stanke nema', async () => {
        const { add, client } = setup();

        for (let ms = 0; ms < AUTOSAVE.maxWait; ms += 1000) {
            expect(client.send).not.toHaveBeenCalled();
            add();
            await wait(1000);
        }

        expect(client.send).toHaveBeenCalledOnce();
    });

    it('undo do spremljenog stanja otkazuje spremanje', async () => {
        const { ctx, add, client } = setup();

        add();
        ctx.commandManager.undo();
        await wait(60_000);

        expect(client.send).not.toHaveBeenCalled();
    });

    it('nakon dispose ne šalje ništa', async () => {
        const { add, client, saver } = setup();

        add();
        saver.dispose();
        await wait(60_000);
        await saver.save();

        expect(client.send).not.toHaveBeenCalled();
    });
});

describe('jedan zahtjev u letu', () => {
    it('izmjene tokom spremanja idu u sljedeći krug, s novom verzijom', async () => {
        const { add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        add();
        add();
        await wait(60_000);
        expect(client.send).toHaveBeenCalledOnce();

        client.succeed(2);
        await settled();
        expect(client.send).toHaveBeenCalledTimes(2);
        expect(client.sent[1].version).toBe(2);
        expect(client.sent[1].document.elements).toHaveLength(3);

        client.succeed(3);
        await settled();
        expect(saver.version.value).toBe(3);
        expect(saver.status.value).toBe('clean');
    });

    it('Save tokom autosavea šalje ostatak odmah, bez stanke', async () => {
        const { add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        expect(saver.canSave.value).toBe(false);
        add();
        expect(saver.canSave.value).toBe(true);
        const done = saver.save();
        expect(client.send).toHaveBeenCalledOnce();

        client.succeed(2);
        await settled();
        expect(client.send).toHaveBeenCalledTimes(2);
        expect(saver.announcement.value.text).toBe('');

        client.succeed(3);
        await done;
        expect(saver.status.value).toBe('clean');
        expect(saver.announcement.value.text).toBe(t.save.announceSaved);
    });

    it('undo tokom spremanja se također sprema', async () => {
        const { ctx, add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        ctx.commandManager.undo();
        // Server uskoro ima element kojeg ovdje više nema.
        expect(ctx.isDirty.value).toBe(true);

        client.succeed(2);
        await wait(AUTOSAVE.debounce);
        expect(client.sent[1].document.elements).toHaveLength(0);
        client.succeed(3);
        await settled();
        expect(saver.status.value).toBe('clean');
    });
});

describe('greške', () => {
    it('čekanje se udvostručuje do granice', () => {
        expect([1, 2, 3, 4, 5, 6, 50].map(retryDelay)).toEqual([
            2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000,
        ]);
    });

    it.each(['network', 'server'] as const)(
        '%s: ponavlja sa sve dužim čekanjem, pa se oporavi',
        async (kind) => {
            const { add, client, saver } = setup();

            add();
            await wait(AUTOSAVE.debounce);
            client.fail(new ApiError(kind));
            await settled();
            expect(saver.status.value).toBe('error');

            // Nova izmjena ne skraćuje čekanje.
            add();
            await wait(retryDelay(1) - 1);
            expect(client.send).toHaveBeenCalledTimes(1);
            await wait(1);
            expect(client.send).toHaveBeenCalledTimes(2);

            client.fail(new ApiError(kind));
            await wait(retryDelay(2) - 1);
            expect(client.send).toHaveBeenCalledTimes(2);
            await wait(1);
            expect(client.send).toHaveBeenCalledTimes(3);
            expect(client.sent[2].document.elements).toHaveLength(2);
            // Ista greška se najavljuje jednom, ne sa svakim pokušajem.
            expect(saver.failedAttempts.value).toBe(1);

            client.succeed(2);
            await settled();
            expect(saver.error.value).toBeNull();
            expect(saver.announcement.value.text).toBe(t.save.announceSaved);

            // Brojač kreće ispočetka.
            add();
            await wait(AUTOSAVE.debounce);
            client.fail(new ApiError(kind));
            await wait(retryDelay(1));
            expect(client.send).toHaveBeenCalledTimes(5);
        },
    );

    it.each(['validation', 'tooLarge', 'notFound', 'forbidden'] as const)(
        '%s: staje do nove izmjene',
        async (kind) => {
            const { add, client, saver } = setup();

            add();
            await wait(AUTOSAVE.debounce);
            client.fail(new ApiError(kind));
            await wait(600_000);
            expect(client.send).toHaveBeenCalledOnce();
            expect(saver.status.value).toBe('error');

            add();
            await wait(AUTOSAVE.debounce);
            expect(client.send).toHaveBeenCalledTimes(2);
        },
    );

    it('izmjena tokom odbijenog zahtjeva je nova izmjena', async () => {
        const { add, client } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        add();
        client.fail(new ApiError('validation'));
        await wait(AUTOSAVE.debounce);

        expect(client.send).toHaveBeenCalledTimes(2);
    });

    it.each(['unauthenticated', 'sessionExpired'] as const)(
        '%s: pauzira i pri novim izmjenama, dok korisnik ne pokuša ponovo',
        async (kind) => {
            const { add, client, saver } = setup();

            add();
            await wait(AUTOSAVE.debounce);
            client.fail(new ApiError(kind));
            await settled();
            add();
            await wait(600_000);
            expect(client.send).toHaveBeenCalledOnce();
            expect(saver.error.value?.needsLogin).toBe(true);

            void saver.save();
            client.succeed(2);
            await settled();
            expect(saver.error.value).toBeNull();

            add();
            await wait(AUTOSAVE.debounce);
            expect(client.send).toHaveBeenCalledTimes(3);
        },
    );

    it('undo do čistog skida pauzu, pa autosave poslije opet radi', async () => {
        const { ctx, add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        client.fail(new ApiError('sessionExpired'));
        await settled();
        ctx.commandManager.undo();
        expect(saver.status.value).toBe('clean');

        add();
        await wait(AUTOSAVE.debounce);
        expect(client.send).toHaveBeenCalledTimes(2);
    });

    it('nakon mrežne greške undo nije "čisto": server je možda spremio', async () => {
        const { ctx, add, client } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        client.fail(new ApiError('network'));
        await settled();
        ctx.commandManager.undo();

        expect(ctx.isDirty.value).toBe(true);
    });
});

describe('najave za čitač ekrana', () => {
    it('uspješan autosave se ne najavljuje, ručni Save da', async () => {
        const { add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        client.succeed(2);
        await settled();
        expect(saver.announcement.value).toEqual({ id: 0, text: '' });

        add();
        const done = saver.save();
        client.succeed(3);
        await done;
        expect(saver.announcement.value.id).toBe(1);

        // Već spremljeno: isti odgovor, ponovo najavljen, bez zahtjeva.
        await saver.save();
        expect(saver.announcement.value.id).toBe(2);
        expect(client.send).toHaveBeenCalledTimes(2);
    });
});

describe('sukob', () => {
    async function conflicted() {
        const all = setup();
        all.add();
        await wait(AUTOSAVE.debounce);
        all.client.fail(conflict(7));
        await settled();

        return all;
    }

    it('zaustavlja autosave i ne dira dokument ni undo', async () => {
        const { ctx, add, client, saver } = await conflicted();

        expect(saver.status.value).toBe('conflict');
        expect(ctx.doc.elements).toHaveLength(1);
        expect(ctx.canUndo.value).toBe(true);

        add();
        await saver.save();
        await wait(600_000);
        expect(client.send).toHaveBeenCalledOnce();
        expect(client.fetchLatest).not.toHaveBeenCalled();
    });

    it('overwrite šalje s verzijom iz 409 i nastavlja autosave', async () => {
        const { add, client, saver } = await conflicted();

        const done = saver.overwrite();
        expect(client.sent[1].version).toBe(7);
        client.succeed(8);
        await done;
        expect(saver.status.value).toBe('clean');
        expect(saver.announcement.value.text).toBe(t.save.announceSaved);

        add();
        await wait(AUTOSAVE.debounce);
        expect(client.sent[2].version).toBe(8);
    });

    it('overwrite može naići na još noviju verziju', async () => {
        const { client, saver } = await conflicted();

        const done = saver.overwrite();
        client.fail(conflict(9));
        await done;
        expect(saver.hasConflict.value).toBe(true);

        void saver.overwrite();
        expect(client.sent[2].version).toBe(9);
    });

    it('overwrite šalje i kad je undo vratio početno stanje', async () => {
        const { ctx, client, saver } = await conflicted();
        ctx.commandManager.undo();

        void saver.overwrite();
        expect(client.sent[1].document.elements).toHaveLength(0);
    });

    it('load latest predaje provjeren dokument sa servera', async () => {
        const { ctx, client, saver } = await conflicted();
        const server = latest(7, createEmptyDocument('Server'));
        client.fetchLatest.mockResolvedValueOnce(server);

        await saver.loadLatest();

        expect(client.onReplace).toHaveBeenCalledExactlyOnceWith(
            server,
            server.document,
        );
        // Stari editor ostaje kakav je bio dok ga stranica ne zamijeni.
        expect(ctx.doc.elements).toHaveLength(1);
        expect(client.send).toHaveBeenCalledOnce();
    });

    it.each([
        ['mreža', new ApiError('network'), t.conflict.loadFailed],
        ['sesija', new ApiError('sessionExpired'), t.conflict.sessionExpired],
    ])(
        'load latest, %s: sukob ostaje, ništa nije izgubljeno',
        async (_name, error, message) => {
            const { ctx, client, saver } = await conflicted();
            client.fetchLatest.mockRejectedValueOnce(error);

            await saver.loadLatest();

            expect(saver.loadProblem.value).toBe(message);
            expect(saver.hasConflict.value).toBe(true);
            expect(saver.loadingLatest.value).toBe(false);
            expect(client.onReplace).not.toHaveBeenCalled();
            expect(ctx.doc.elements).toHaveLength(1);
        },
    );

    it('load latest odbija nevaljan dokument', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { client, saver } = await conflicted();
        client.fetchLatest.mockResolvedValueOnce(latest(7, { x: 1 }));

        await saver.loadLatest();

        expect(saver.loadProblem.value).toBe(t.conflict.invalid);
        expect(client.onReplace).not.toHaveBeenCalled();
    });

    it('izgubljen odgovor vlastitog spremanja nije sukob', async () => {
        const { add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        client.fail(new ApiError('network'));
        await settled();
        add();
        await wait(retryDelay(1));

        // Prvi zahtjev je ipak stigao. JSONB je promijenio redoslijed ključeva.
        const stored = Object.fromEntries(
            Object.entries(client.sent[0].document).reverse(),
        );
        client.fetchLatest.mockResolvedValueOnce(latest(2, stored));
        client.fail(conflict(2));
        await settled();

        expect(saver.hasConflict.value).toBe(false);
        expect(client.send).toHaveBeenCalledTimes(3);
        expect(client.sent[2].version).toBe(2);
        expect(client.sent[2].document.elements).toHaveLength(2);
        client.succeed(3);
        await settled();
        expect(saver.status.value).toBe('clean');
    });

    it('tuđa izmjena nakon mrežne greške jest sukob', async () => {
        const { add, client, saver } = setup();

        add();
        await wait(AUTOSAVE.debounce);
        client.fail(new ApiError('network'));
        await wait(retryDelay(1));
        client.fetchLatest.mockResolvedValueOnce(
            latest(2, createEmptyDocument('Tuđe')),
        );
        client.fail(conflict(2));
        await settled();

        expect(saver.hasConflict.value).toBe(true);
    });
});

describe('Ctrl/Cmd+S iz polja', () => {
    it('potvrđuje unos, pa sprema s njim', async () => {
        const { ctx, add, client, saver } = setup();
        add();
        const { id } = ctx.doc.elements[0];
        const { draft, commit } = useFieldDraft({
            target: () => ({ kind: 'element', id }),
            value: () => (ctx.doc.elements[0].data as { label: string }).label,
            onCommit: (target, value) =>
                dispatchPropertyChange(ctx, target, 'label', value),
        });
        const field = {
            tagName: 'INPUT',
            matches: () => true,
            closest: () => null,
            blur: vi.fn(commit),
            focus: vi.fn(),
        };
        vi.stubGlobal('document', { activeElement: field });
        draft.value = 'Naruči';

        createKeyboardShortcutHandler(
            ctx.commandManager,
            ctx.selection,
            ctx.connectionSelection,
            undefined,
            () => {
                commitFocusedField();
                void saver.save();
            },
        )({
            key: 's',
            metaKey: true,
            target: field,
            preventDefault: () => {},
        } as unknown as KeyboardEvent);

        expect(client.sent[0].document.elements[0].data).toMatchObject({
            label: 'Naruči',
        });
        expect(field.focus).toHaveBeenCalledOnce();
    });
});
