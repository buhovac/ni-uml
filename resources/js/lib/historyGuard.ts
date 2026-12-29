type Guard = (event: PopStateEvent) => void;

let guard: Guard | null = null;

/** Jedan čuvar za tipke Back/Forward; `null` ga uklanja. */
export function setHistoryGuard(next: Guard | null): void {
    guard = next;
}

/**
 * Mora se pozvati prije `createInertiaApp`: za događaje na `window` listeneri
 * idu redom registracije (capture ne pomaže), a čuvar mora prestići Inertiju
 * da bi je `stopImmediatePropagation` zaustavio.
 */
export function initializeHistoryGuard(): void {
    if (typeof window !== 'undefined') {
        window.addEventListener('popstate', (event) => guard?.(event));
    }
}
