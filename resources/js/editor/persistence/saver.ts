/**
 * Ručno spremanje. Lokalni dokument se nikad ne mijenja zbog odgovora servera,
 * pa ni jedna greška ne može odnijeti nespremljen rad.
 */
import { computed, readonly, ref, shallowRef, watch } from 'vue';
import type { ComputedRef, DeepReadonly, Ref } from 'vue';
import type { EditorContext } from '../adapter/editor-context';
import type { DiagramDocument } from '../types/document';
import { describeSaveError } from './save-error';
import type { SaveError } from './save-error';

export type SaveStatus = 'clean' | 'dirty' | 'saving' | 'error';

export type SavePayload = {
    version: number;
    schemaVersion: number;
    document: DiagramDocument;
};

/** Mora serijalizirati `payload` odmah pri pozivu: dokument se dalje mijenja. */
export type SendDocument = (
    payload: SavePayload,
) => Promise<{ version: number; updated_at: string }>;

export interface Saver {
    status: ComputedRef<SaveStatus>;
    version: DeepReadonly<Ref<number>>;
    /** ISO vrijeme zadnjeg spremanja u ovom prozoru. */
    savedAt: DeepReadonly<Ref<string | null>>;
    error: Readonly<Ref<SaveError | null>>;
    /** Raste sa svakim neuspjelim pokušajem, da se ista poruka ponovo najavi. */
    failedAttempts: DeepReadonly<Ref<number>>;
    save: () => Promise<void>;
}

export function createSaver(
    ctx: Pick<
        EditorContext,
        'doc' | 'commandManager' | 'isDirty' | 'markSaved'
    >,
    initialVersion: number,
    send: SendDocument,
): Saver {
    const version = ref(initialVersion);
    const savedAt = ref<string | null>(null);
    const saving = ref(false);
    const error = shallowRef<SaveError | null>(null);
    const failedAttempts = ref(0);

    const status = computed<SaveStatus>(() => {
        if (saving.value) {
            return 'saving';
        }

        if (!ctx.isDirty.value) {
            return 'clean';
        }

        return error.value ? 'error' : 'dirty';
    });

    // I undo do spremljenog stanja znači da greška više nije važna.
    watch(
        ctx.isDirty,
        (dirty) => {
            if (!dirty) {
                error.value = null;
            }
        },
        { flush: 'sync' },
    );

    async function save(): Promise<void> {
        if (saving.value || !ctx.isDirty.value) {
            return;
        }

        // Izmjene nastale dok zahtjev traje ostaju nespremljene.
        const position = ctx.commandManager.position;

        saving.value = true;

        try {
            const saved = await send({
                version: version.value,
                schemaVersion: ctx.doc.schemaVersion,
                document: ctx.doc,
            });

            version.value = saved.version;
            savedAt.value = saved.updated_at;
            error.value = null;
            ctx.markSaved(position);
        } catch (e) {
            error.value = describeSaveError(e);
            failedAttempts.value++;
        } finally {
            saving.value = false;
        }
    }

    return {
        status,
        version: readonly(version),
        savedAt: readonly(savedAt),
        error,
        failedAttempts: readonly(failedAttempts),
        save,
    };
}
