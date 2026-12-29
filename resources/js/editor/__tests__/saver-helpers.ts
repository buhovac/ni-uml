import { vi } from 'vitest';
import type { DiagramWithDocument } from '@/api/projects';
import { createEditorContext } from '../adapter/editor-context';
import type { EditorContext } from '../adapter/editor-context';
import { AddElementCommand } from '../commands/commands';
import { createSaver } from '../persistence/saver';
import type { SavePayload } from '../persistence/saver';
import { createEmptyDocument } from '../types/document';
import { createElement } from '../uml-use-case/factory';

export function editor() {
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
export function fakeClient() {
    const sent: SavePayload[] = [];
    let settle!: {
        resolve: (v: { version: number; updated_at: string }) => void;
        reject: (e: unknown) => void;
    };
    const send = vi.fn((payload: SavePayload) => {
        sent.push(payload);

        return new Promise<{ version: number; updated_at: string }>(
            (resolve, reject) => (settle = { resolve, reject }),
        );
    });

    return {
        send,
        sent,
        fetchLatest: vi.fn<() => Promise<DiagramWithDocument>>(),
        onReplace: vi.fn(),
        succeed: (version: number) =>
            settle.resolve({ version, updated_at: '2026-12-29T15:00:00Z' }),
        fail: (e: unknown) => settle.reject(e),
    };
}

export const saverFor = (
    ctx: EditorContext,
    version: number,
    client: ReturnType<typeof fakeClient>,
) => createSaver(ctx, { version, ...client });
