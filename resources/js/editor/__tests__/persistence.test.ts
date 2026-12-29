import { afterEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { ApiError } from '@/api/client';
import type { ApiErrorKind } from '@/api/client';
import { createEditorContext } from '../adapter/editor-context';
import { AddElementCommand, SetSnapToGridCommand } from '../commands/commands';
import { createKeyboardShortcutHandler } from '../commands/keyboard-shortcuts';
import { t } from '../i18n';
import { loadDocument } from '../persistence/load-document';
import { describeSaveError } from '../persistence/save-error';
import { createSaver } from '../persistence/saver';
import type { SavePayload } from '../persistence/saver';
import { createEmptyDocument } from '../types/document';
import { createConnection, createElement } from '../uml-use-case/factory';

function editor() {
    const ctx = createEditorContext(createEmptyDocument('Test'));
    const add = () =>
        ctx.commandManager.dispatch(
            new AddElementCommand(
                createElement('uml.use-case', { x: 0, y: 0 }, ctx.doc),
            ),
        );

    return { ctx, add };
}

/** Klijent čiji odgovor test drži u ruci; pamti šta je poslano. */
function fakeClient() {
    const sent: SavePayload[] = [];
    let settle!: {
        resolve: (v: { version: number; updated_at: string }) => void;
        reject: (e: unknown) => void;
    };
    const send = vi.fn((payload: SavePayload) => {
        sent.push(JSON.parse(JSON.stringify(payload)));

        return new Promise<{ version: number; updated_at: string }>(
            (resolve, reject) => (settle = { resolve, reject }),
        );
    });

    return {
        send,
        sent,
        succeed: (version: number) =>
            settle.resolve({ version, updated_at: '2026-12-29T15:00:00Z' }),
        fail: (e: unknown) => settle.reject(e),
    };
}

afterEach(() => vi.restoreAllMocks());

describe('dirty stanje', () => {
    it('učitan dokument je čist i nema undo povijest', () => {
        const { ctx } = editor();

        expect(ctx.isDirty.value).toBe(false);
        expect(ctx.canUndo.value).toBe(false);
    });

    it('undo do spremljenog stanja vraća na čisto, redo opet na dirty', () => {
        const { ctx, add } = editor();
        add();
        ctx.markSaved(ctx.commandManager.position);
        expect(ctx.isDirty.value).toBe(false);

        add();
        expect(ctx.isDirty.value).toBe(true);
        ctx.commandManager.undo();
        expect(ctx.isDirty.value).toBe(false);

        // Undo ISPOD spremljenog stanja je također izmjena.
        ctx.commandManager.undo();
        expect(ctx.isDirty.value).toBe(true);
        ctx.commandManager.redo();
        expect(ctx.isDirty.value).toBe(false);
    });

    it('nova izmjena umjesto spremljene ostaje dirty, iako je stog iste dubine', () => {
        const { ctx, add } = editor();
        add();
        ctx.markSaved(ctx.commandManager.position);
        ctx.commandManager.undo();
        add();

        expect(ctx.isDirty.value).toBe(true);
    });

    it('kad spremljeno stanje ispadne iz stoga, prazan stog nije čist', () => {
        const { ctx, add } = editor();

        for (let i = 0; i < 101; i++) {
            add();
        }

        while (ctx.canUndo.value) {
            ctx.commandManager.undo();
        }

        expect(ctx.doc.elements).toHaveLength(1);
        expect(ctx.isDirty.value).toBe(true);
    });

    it('spremljeno stanje na samom dnu stoga ostaje dostižno', () => {
        const { ctx, add } = editor();
        add();
        ctx.markSaved(ctx.commandManager.position);

        for (let i = 0; i < 100; i++) {
            add();
        }

        while (ctx.canUndo.value) {
            ctx.commandManager.undo();
        }

        expect(ctx.isDirty.value).toBe(false);
    });

    it('snap-to-grid je izmjena dokumenta s undo', () => {
        const { ctx } = editor();
        ctx.commandManager.dispatch(new SetSnapToGridCommand(false));
        expect(ctx.doc.canvas.snapToGrid).toBe(false);
        expect(ctx.isDirty.value).toBe(true);

        ctx.commandManager.undo();
        expect(ctx.doc.canvas.snapToGrid).toBe(true);
        expect(ctx.isDirty.value).toBe(false);
    });
});

describe('spremanje', () => {
    it('šalje dokument i preuzima verziju i vrijeme iz odgovora', async () => {
        const { ctx, add } = editor();
        const client = fakeClient();
        const saver = createSaver(ctx, 4, client.send);

        expect(saver.status.value).toBe('clean');
        add();
        expect(saver.status.value).toBe('dirty');

        const saving = saver.save();
        expect(saver.status.value).toBe('saving');
        client.succeed(5);
        await saving;

        expect(client.sent[0]).toMatchObject({ version: 4, schemaVersion: 1 });
        expect(client.sent[0].document.elements).toHaveLength(1);
        expect(saver.status.value).toBe('clean');
        expect(saver.version.value).toBe(5);
        expect(saver.savedAt.value).toBe('2026-12-29T15:00:00Z');
        expect(ctx.canUndo.value).toBe(true);
    });

    it('čist dokument i dvostruki klik ne šalju zahtjev', async () => {
        const { ctx, add } = editor();
        const client = fakeClient();
        const saver = createSaver(ctx, 1, client.send);

        await saver.save();
        expect(client.send).not.toHaveBeenCalled();

        add();
        const first = saver.save();
        await saver.save();
        client.succeed(2);
        await first;
        expect(client.send).toHaveBeenCalledOnce();
    });

    it('izmjena tokom spremanja ostaje nespremljena', async () => {
        const { ctx, add } = editor();
        const client = fakeClient();
        const saver = createSaver(ctx, 1, client.send);

        add();
        const saving = saver.save();
        add();
        client.succeed(2);
        await saving;

        expect(client.sent[0].document.elements).toHaveLength(1);
        expect(saver.status.value).toBe('dirty');
        ctx.commandManager.undo();
        expect(saver.status.value).toBe('clean');
    });

    it('greška čuva dokument, povijest i verziju, a ponovni pokušaj uspijeva', async () => {
        const { ctx, add } = editor();
        const client = fakeClient();
        const saver = createSaver(ctx, 1, client.send);

        add();
        const before = JSON.stringify(ctx.doc);
        let saving = saver.save();
        client.fail(new ApiError('network'));
        await saving;

        expect(saver.status.value).toBe('error');
        expect(saver.error.value?.message).toBe(t.save.errors.network);
        expect(saver.failedAttempts.value).toBe(1);
        expect(JSON.stringify(ctx.doc)).toBe(before);
        expect(ctx.canUndo.value).toBe(true);
        expect(saver.version.value).toBe(1);

        saving = saver.save();
        client.succeed(2);
        await saving;
        expect(saver.status.value).toBe('clean');
        expect(saver.error.value).toBeNull();
    });

    it('undo do spremljenog stanja sklanja i poruku o grešci', async () => {
        const { ctx, add } = editor();
        const client = fakeClient();
        const saver = createSaver(ctx, 1, client.send);

        add();
        const saving = saver.save();
        client.fail(new ApiError('server'));
        await saving;
        ctx.commandManager.undo();

        expect(saver.error.value).toBeNull();
        add();
        expect(saver.status.value).toBe('dirty');
    });
});

describe('poruke o greškama spremanja', () => {
    it.each<[ApiErrorKind, string, boolean]>([
        ['unauthenticated', t.save.errors.sessionExpired, true],
        ['sessionExpired', t.save.errors.sessionExpired, true],
        ['tooLarge', t.save.errors.tooLarge, false],
        ['network', t.save.errors.network, false],
        ['notFound', t.save.errors.notFound, false],
        ['forbidden', t.save.errors.forbidden, false],
        ['server', t.save.errors.server, false],
    ])('%s', (kind, message, needsLogin) => {
        expect(describeSaveError(new ApiError(kind))).toEqual({
            message,
            needsLogin,
            problems: [],
        });
    });

    it('422 nosi putanje problema', () => {
        const error = new ApiError('validation', {
            'document.elements.0.data.label': ['Too long.', 'Bad.'],
            'document.connections.1': ['Missing.'],
        });

        expect(describeSaveError(error)).toMatchObject({
            message: t.save.errors.validation,
            problems: [
                'document.elements.0.data.label: Too long. Bad.',
                'document.connections.1: Missing.',
            ],
        });
    });

    it('greška u kodu se zapisuje', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(describeSaveError(new Error('bug')).message).toBe(
            t.save.errors.server,
        );
        expect(log).toHaveBeenCalledOnce();
    });
});

describe('učitavanje', () => {
    const valid = () => {
        const doc = createEmptyDocument('Test');
        const a = createElement('uml.actor', { x: 0, y: 0 }, doc);
        const b = createElement('uml.use-case', { x: 300, y: 0 }, doc);
        doc.elements.push(a, b);
        doc.connections.push(
            createConnection(
                'uml.association',
                { elementId: a.id, anchorId: 'right' },
                { elementId: b.id, anchorId: 'left' },
            ),
        );

        return doc;
    };

    it('valjan dokument vraća kao nezavisnu kopiju', () => {
        const raw = valid();
        const result = loadDocument(raw);

        expect(result).toEqual({ ok: true, document: raw });
        expect(result.ok && result.document).not.toBe(raw);
    });

    it.each([
        ['nije objekt', () => 'x'],
        ['null', () => null],
        ['nepoznata schemaVersion', () => ({ ...valid(), schemaVersion: 2 })],
        ['nedostaje canvas', () => ({ ...valid(), canvas: undefined })],
    ])('odbija dokument: %s', (_name, raw) => {
        expect(loadDocument(raw())).toMatchObject({
            ok: false,
            reason: 'schema',
        });
    });

    it('odbija vezu na nepostojeći element, a ulaz ne mijenja', () => {
        const raw = valid();
        raw.elements.pop();
        const before = JSON.stringify(raw);

        expect(loadDocument(raw)).toMatchObject({
            ok: false,
            reason: 'integrity',
        });
        expect(JSON.stringify(raw)).toBe(before);
    });
});

describe('Ctrl/Cmd+S', () => {
    const press = (event: Partial<KeyboardEvent>, target: unknown = null) => {
        const { ctx } = editor();
        const onSave = vi.fn();
        const preventDefault = vi.fn();
        createKeyboardShortcutHandler(
            ctx.commandManager,
            ref([]),
            ref([]),
            undefined,
            onSave,
        )({ key: 's', target, preventDefault, ...event } as KeyboardEvent);

        return {
            saves: onSave.mock.calls.length,
            prevented: preventDefault.mock.calls.length > 0,
        };
    };

    it.each([
        ['Ctrl', { ctrlKey: true }],
        ['Cmd', { metaKey: true }],
        ['Caps Lock', { ctrlKey: true, key: 'S' }],
    ])('%s sprema', (_name, event) => {
        expect(press(event)).toEqual({ saves: 1, prevented: true });
    });

    it('držanje tipke sprema samo jednom, ali ne pušta dijalog preglednika', () => {
        expect(press({ ctrlKey: true, repeat: true })).toEqual({
            saves: 0,
            prevented: true,
        });
    });

    it.each([
        ['samo S', {}, null],
        ['Ctrl+Shift+S', { ctrlKey: true, shiftKey: true }, null],
        ['Ctrl+Alt+S', { ctrlKey: true, altKey: true }, null],
        ['fokus u polju', { ctrlKey: true }, { tagName: 'INPUT' }],
    ])('%s ne sprema', (_name, event, target) => {
        expect(press(event, target)).toEqual({ saves: 0, prevented: false });
    });
});
