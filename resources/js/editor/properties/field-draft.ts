/**
 * Neprimijenjeni unos u polju. Tipkanje mijenja samo `draft`; `commit()`
 * (blur/Enter) ga predaje dalje najviše jednom, `cancel()` (Escape) odbacuje.
 *
 * Unos ostaje vezan za element nad kojim je započet: ako se odabir promijeni
 * prije blura, primjenjuje se na STARI element, nikad na novoodabrani.
 */
import { ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { PropertyTarget } from './properties';

export interface FieldDraft {
    draft: Ref<string>;
    commit: () => void;
    cancel: () => void;
}

export function useFieldDraft(options: {
    target: () => PropertyTarget;
    value: () => string;
    onCommit: (target: PropertyTarget, value: string) => void;
}): FieldDraft {
    const draft = ref(options.value());
    let base = { target: options.target(), value: options.value() };

    function reset(): void {
        base = { target: options.target(), value: options.value() };
        draft.value = base.value;
    }

    function commit(): void {
        const { target, value } = base;
        const next = draft.value;
        // Reset PRIJE predaje: Enter pa blur ne smije dati dva Commanda.
        reset();

        if (next !== value) {
            options.onCommit(target, next);
        }
    }

    watch([() => options.target().id, options.value], ([id]) => {
        if (id !== base.target.id) {
            commit();
        }

        reset();
    });

    return { draft, commit, cancel: reset };
}
