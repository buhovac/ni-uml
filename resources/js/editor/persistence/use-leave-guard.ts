/**
 * Zaustavlja odlazak sa stranice dok ima nespremljenih promjena:
 *  - zatvaranje i osvježavanje kartice: upozorenje preglednika
 *  - Inertia navigacija i tipke Back/Forward: `pending` otvara dijalog
 */
import { router } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, readonly, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { setHistoryGuard } from '@/lib/historyGuard';

export function useLeaveGuard(isDirty: Readonly<Ref<boolean>>) {
    const pending = ref(false);
    let leaving = false;
    let proceed: () => void = () => {};
    let editorEntry: { state: unknown; url: string } | null = null;
    let removeInertiaListener: () => void = () => {};

    function hold(continueLeaving: () => void): void {
        proceed = continueLeaving;
        pending.value = true;
    }

    /** Tekst koji se još piše u polju postaje Command tek na blur. */
    function commitFocusedField(): void {
        const field = document.activeElement;

        if (field?.matches('input, textarea')) {
            (field as HTMLElement).blur();
            (field as HTMLElement).focus();
        }
    }

    function onBeforeUnload(event: BeforeUnloadEvent): void {
        commitFocusedField();

        if (isDirty.value && !leaving) {
            event.preventDefault();
        }
    }

    /**
     * Inertia za Back/Forward ne pita, a preglednik je adresu već promijenio.
     * Zato vraćamo editor na vrh historije; "leave" je tada običan Back.
     */
    function onPopState(event: PopStateEvent): void {
        commitFocusedField();

        if (!isDirty.value || leaving || !editorEntry) {
            return;
        }

        event.stopImmediatePropagation();
        window.history.pushState(editorEntry.state, '', editorEntry.url);
        hold(() => window.history.back());
    }

    watch(isDirty, (dirty) => {
        if (dirty) {
            editorEntry = {
                state: window.history.state,
                url: window.location.href,
            };
        }
    });

    onMounted(() => {
        window.addEventListener('beforeunload', onBeforeUnload);
        setHistoryGuard(onPopState);
        removeInertiaListener = router.on('before', (event) => {
            const { visit } = event.detail;

            if (!isDirty.value || leaving || visit.prefetch) {
                return;
            }

            event.preventDefault();
            hold(() =>
                router.visit(visit.url, {
                    method: visit.method,
                    data: visit.data,
                    // Ako odlazak ne uspije, zaštita mora opet vrijediti.
                    onFinish: () => (leaving = false),
                }),
            );
        });
    });

    onBeforeUnmount(() => {
        window.removeEventListener('beforeunload', onBeforeUnload);
        setHistoryGuard(null);
        removeInertiaListener();
    });

    return {
        pending: readonly(pending),
        stay(): void {
            pending.value = false;
        },
        leave(): void {
            leaving = true;
            pending.value = false;
            proceed();
        },
    };
}
