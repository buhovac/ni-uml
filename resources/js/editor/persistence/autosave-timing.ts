/** Sva vremena autosavea, u milisekundama. */
export const AUTOSAVE = {
    /** Stanka bez izmjena nakon koje se sprema. */
    debounce: 2_000,
    /** Najduže čekanje od prve nespremljene izmjene, i kad stanke nema. */
    maxWait: 10_000,
    /** Čekanje nakon prvog neuspjeha; svaki sljedeći ga udvostruči. */
    retryBase: 2_000,
    /** Gornja granica čekanja između pokušaja. Broj pokušaja nije ograničen. */
    retryMax: 60_000,
} as const;

/** `failures`: broj uzastopnih neuspjeha, od 1. */
export function retryDelay(failures: number): number {
    return Math.min(
        AUTOSAVE.retryBase * 2 ** (failures - 1),
        AUTOSAVE.retryMax,
    );
}
