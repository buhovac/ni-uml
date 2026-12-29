import { router } from '@inertiajs/vue3';

let hasNavigated = false;

export function initializePageFocus(): void {
    router.on('start', () => {
        hasNavigated = true;
    });
}

/**
 * Inertia ne premješta fokus pri promjeni stranice, pa kliknuti link koji
 * nestane ostavi fokus na <body>. Tada ga dobija naslov nove stranice. Pri
 * prvom učitavanju fokus ostaje pregledniku.
 */
export function focusAfterNavigation(element: HTMLElement | null): void {
    if (hasNavigated && document.activeElement === document.body) {
        element?.focus();
    }
}
