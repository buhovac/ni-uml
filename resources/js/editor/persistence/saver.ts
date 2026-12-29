/**
 * Spremanje: autosave, ručni Save i sukob verzija (docs/api.md). Odgovor
 * servera nikad ne mijenja lokalni dokument, pa ni jedna greška ne može odnijeti
 * nespremljen rad. Najviše jedan zahtjev je u letu.
 */
import { computed, readonly, ref, shallowRef, watch } from 'vue';
import type { ComputedRef, DeepReadonly, Ref } from 'vue';
import { ApiError } from '@/api/client';
import type { DiagramWithDocument } from '@/api/projects';
import type { EditorContext } from '../adapter/editor-context';
import type { Command } from '../commands/command';
import { t } from '../i18n';
import type { DiagramDocument } from '../types/document';
import { AUTOSAVE, retryDelay } from './autosave-timing';
import { loadDocument } from './load-document';
import { describeSaveError } from './save-error';
import type { SaveError } from './save-error';

export type SaveStatus = 'clean' | 'dirty' | 'saving' | 'error' | 'conflict';

export type SavePayload = {
    /** Verzija na kojoj se dokument temelji. */
    version: number;
    schemaVersion: number;
    document: DiagramDocument;
};

type SavedVersion = { version: number; updated_at: string };

export type SaverOptions = {
    version: number;
    send: (payload: SavePayload) => Promise<SavedVersion>;
    fetchLatest: () => Promise<DiagramWithDocument>;
    /** Korisnik je odbacio svoje izmjene; dokument je već provjeren. */
    onReplace: (
        diagram: DiagramWithDocument,
        document: DiagramDocument,
    ) => void;
};

export interface Saver {
    status: ComputedRef<SaveStatus>;
    /** Ima li Save šta poslati. */
    canSave: ComputedRef<boolean>;
    version: DeepReadonly<Ref<number>>;
    /** ISO vrijeme zadnjeg spremanja u ovom prozoru. */
    savedAt: DeepReadonly<Ref<string | null>>;
    error: Readonly<Ref<SaveError | null>>;
    /** Raste kad grešku treba (ponovo) najaviti, ne sa svakim auto pokušajem. */
    failedAttempts: DeepReadonly<Ref<number>>;
    /** Tekst za čitač ekrana. `id` raste, da se i isti tekst ponovo najavi. */
    announcement: DeepReadonly<Ref<{ id: number; text: string }>>;
    hasConflict: ComputedRef<boolean>;
    loadingLatest: DeepReadonly<Ref<boolean>>;
    /** Zašto novija verzija nije učitana. */
    loadProblem: DeepReadonly<Ref<string | null>>;
    /** Sprema odmah (Save, Ctrl/Cmd+S, "Try again"). */
    save: () => Promise<void>;
    /** Sukob: zamijeni verziju na serveru ovom. */
    overwrite: () => Promise<void>;
    /** Sukob: odbaci ovu verziju i otvori onu sa servera. */
    loadLatest: () => Promise<void>;
    dispose: () => void;
}

/** JSONB ne čuva redoslijed ključeva, pa se poredi oblik sa sortiranim. */
function canonical(document: unknown): string {
    return JSON.stringify(document, (_key, value) =>
        value && typeof value === 'object' && !Array.isArray(value)
            ? Object.fromEntries(
                  Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)),
              )
            : value,
    );
}

export function createSaver(
    ctx: Pick<
        EditorContext,
        'doc' | 'commandManager' | 'isDirty' | 'changes' | 'markSaved'
    >,
    { version: initialVersion, send, fetchLatest, onReplace }: SaverOptions,
): Saver {
    const version = ref(initialVersion);
    const savedAt = ref<string | null>(null);
    const saving = ref(false);
    const sentChanges = ref(0);
    const error = shallowRef<SaveError | null>(null);
    const failedAttempts = ref(0);
    const announcement = ref({ id: 0, text: '' });
    const conflictVersion = ref<number | null>(null);
    const loadingLatest = ref(false);
    const loadProblem = ref<string | null>(null);

    let running: Promise<void> | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    /** Izmjene koje još nisu poslane. */
    let firstChangeAt: number | null = null;
    let lastChangeAt: number | null = null;
    /** Uzastopni neuspjesi koji se ponavljaju sami (mreža, 5xx). */
    let failures = 0;
    /** Zašto autosave stoji: do nove izmjene, ili do ručnog spremanja. */
    let blockedUntil: 'change' | 'manual' | null = null;
    /** Ručni Save dok je zahtjev u letu: odmah nakon njega pošalji ostatak. */
    let saveAgain = false;
    let isManual = false;
    let shouldAnnounceSuccess = false;
    /** undefined: ne znamo kojem stanju odgovara sadržaj na serveru. */
    let savedPosition: Command | null | undefined = ctx.commandManager.position;
    /**
     * Poslano, ali bez odgovora: server je to možda ipak spremio, pa bi
     * ponovni pokušaj dobio 409 zbog vlastitog spremanja.
     */
    const unconfirmed = new Map<string, Command | null>();

    const status = computed<SaveStatus>(() => {
        if (conflictVersion.value !== null) {
            return 'conflict';
        }

        if (saving.value) {
            return 'saving';
        }

        if (!ctx.isDirty.value) {
            return 'clean';
        }

        return error.value ? 'error' : 'dirty';
    });

    const canSave = computed(
        () =>
            conflictVersion.value === null &&
            ctx.isDirty.value &&
            !(saving.value && sentChanges.value === ctx.changes.value),
    );

    function announce(text: string): void {
        announcement.value = { id: announcement.value.id + 1, text };
    }

    function schedule(delay: number): void {
        clearTimeout(timer);
        timer = setTimeout(() => void run(), delay);
    }

    function scheduleAutosave(): void {
        const now = Date.now();

        schedule(
            Math.min(
                (lastChangeAt ?? now) + AUTOSAVE.debounce,
                (firstChangeAt ?? now) + AUTOSAVE.maxWait,
            ) - now,
        );
    }

    function onChange(): void {
        lastChangeAt = Date.now();
        firstChangeAt ??= lastChangeAt;

        // U letu ili u sukobu: nastavak određuje njihov završetak.
        if (running || conflictVersion.value !== null) {
            return;
        }

        if (!ctx.isDirty.value) {
            clearTimeout(timer);
            firstChangeAt = null;
            blockedUntil = null;

            return;
        }

        if (blockedUntil === 'manual' || failures > 0) {
            return;
        }

        blockedUntil = null;
        scheduleAutosave();
    }

    function onSaved(saved: SavedVersion, position: Command | null): void {
        version.value = saved.version;
        savedAt.value = saved.updated_at;
        savedPosition = position;
        unconfirmed.clear();
        failures = 0;
        blockedUntil = null;
        error.value = null;
        ctx.markSaved(position);

        if (shouldAnnounceSuccess && !(saveAgain && ctx.isDirty.value)) {
            shouldAnnounceSuccess = false;
            announce(t.save.announceSaved);
        }
    }

    /** Je li 409 izazvalo naše ranije spremanje čiji se odgovor izgubio? */
    async function recognizeOwnSave(): Promise<boolean> {
        if (unconfirmed.size === 0) {
            return false;
        }

        const latest = await fetchLatest().catch(() => null);
        const position = latest && unconfirmed.get(canonical(latest.document));

        if (!latest || position === undefined) {
            return false;
        }

        saveAgain = true;
        onSaved(latest, position);

        return true;
    }

    async function onFailed(
        e: unknown,
        document: DiagramDocument,
        position: Command | null,
    ): Promise<void> {
        const manual = isManual;
        isManual = false;

        if (e instanceof ApiError && e.conflict) {
            if (await recognizeOwnSave()) {
                return;
            }

            savedPosition = undefined;
            failures = 0;
            error.value = null;
            loadProblem.value = null;
            conflictVersion.value = e.conflict.version;

            return;
        }

        const described = describeSaveError(e);

        if (manual || described.message !== error.value?.message) {
            failedAttempts.value++;
        }

        error.value = described;
        shouldAnnounceSuccess = true;

        if (described.retry === 'auto') {
            failures++;
            blockedUntil = null;
            unconfirmed.set(canonical(document), position);

            return;
        }

        failures = 0;
        blockedUntil = described.retry;

        // Server je odbio, pa zadnje spremljeno stanje i dalje vrijedi.
        if (unconfirmed.size === 0) {
            ctx.markSaved(savedPosition);
        }
    }

    async function sendOnce(): Promise<void> {
        const { position } = ctx.commandManager;
        // Kopija: ctx.doc se mijenja dok zahtjev traje.
        const document: DiagramDocument = JSON.parse(JSON.stringify(ctx.doc));

        clearTimeout(timer);
        saveAgain = false;
        firstChangeAt = lastChangeAt = null;
        sentChanges.value = ctx.changes.value;
        saving.value = true;
        // Do odgovora ne znamo šta je na serveru, pa ni undo nije "čisto".
        ctx.markSaved(undefined);

        try {
            const saved = await send({
                version: version.value,
                schemaVersion: document.schemaVersion,
                document,
            });
            onSaved(saved, position);
        } catch (e) {
            await onFailed(e, document, position);
        } finally {
            saving.value = false;
        }
    }

    function run(): Promise<void> {
        running ??= (async () => {
            do {
                await sendOnce();
            } while (
                saveAgain &&
                !disposed &&
                !error.value &&
                conflictVersion.value === null &&
                ctx.isDirty.value
            );

            running = null;
            isManual = false;
            continueAutosave();
        })();

        return running;
    }

    function continueAutosave(): void {
        if (disposed || conflictVersion.value !== null || !ctx.isDirty.value) {
            return;
        }

        if (failures > 0) {
            schedule(retryDelay(failures));

            return;
        }

        if (blockedUntil === 'change' && firstChangeAt !== null) {
            blockedUntil = null;
        }

        if (!blockedUntil) {
            scheduleAutosave();
        }
    }

    async function save(): Promise<void> {
        if (disposed || conflictVersion.value !== null) {
            return;
        }

        if (!ctx.isDirty.value) {
            // Autosave je bio brži; na izričit zahtjev ipak odgovaramo.
            announce(
                savedAt.value ? t.save.announceSaved : t.save.status.clean,
            );

            return;
        }

        isManual = true;
        shouldAnnounceSuccess = true;
        saveAgain = running !== null;

        return run();
    }

    async function overwrite(): Promise<void> {
        if (conflictVersion.value === null || loadingLatest.value) {
            return;
        }

        version.value = conflictVersion.value;
        conflictVersion.value = null;
        unconfirmed.clear();

        return save();
    }

    async function loadLatest(): Promise<void> {
        if (conflictVersion.value === null || loadingLatest.value) {
            return;
        }

        loadingLatest.value = true;
        loadProblem.value = null;

        try {
            const latest = await fetchLatest();
            const result = loadDocument(latest.document);

            if (disposed) {
                return;
            }

            if (result.ok) {
                onReplace(latest, result.document);
            } else {
                console.error('Diagram rejected:', result.details);
                loadProblem.value = t.conflict.invalid;
            }
        } catch (e) {
            loadProblem.value = describeSaveError(e).needsLogin
                ? t.conflict.sessionExpired
                : t.conflict.loadFailed;
        } finally {
            loadingLatest.value = false;
        }
    }

    const stopWatching = [
        watch(ctx.changes, onChange, { flush: 'sync' }),
        // I undo do spremljenog stanja znači da greška više nije važna.
        watch(
            ctx.isDirty,
            (dirty) => {
                if (!dirty) {
                    error.value = null;
                    blockedUntil = null;
                }
            },
            { flush: 'sync' },
        ),
    ];

    return {
        status,
        canSave,
        version: readonly(version),
        savedAt: readonly(savedAt),
        error,
        failedAttempts: readonly(failedAttempts),
        announcement: readonly(announcement),
        hasConflict: computed(() => conflictVersion.value !== null),
        loadingLatest: readonly(loadingLatest),
        loadProblem: readonly(loadProblem),
        save,
        overwrite,
        loadLatest,
        dispose(): void {
            disposed = true;
            clearTimeout(timer);
            stopWatching.forEach((stop) => stop());
        },
    };
}
