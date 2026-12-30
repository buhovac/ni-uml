/**
 * Nalazi za otvoreni dijagram. Puni prolaz je jeftin (O(n + m)), pa nema
 * inkrementalne evaluacije; debounce spaja uzastopne izmjene. Povlačenje mišem
 * ne pokreće ništa jer mijenja dokument tek na kraju (Command).
 */
import { watchDebounced } from '@vueuse/core';
import { computed, shallowRef, toRaw } from 'vue';
import type { ComputedRef, InjectionKey, ShallowRef } from 'vue';
import type { EditorContext } from '../adapter/editor-context';
import { severityByTarget, validateDiagram } from './validate-diagram';
import type {
    DiagramValidationResult,
    Severity,
    ValidationRule,
} from './validate-diagram';

export const VALIDATION_DEBOUNCE = 300;

export interface Validation {
    results: Readonly<ShallowRef<DiagramValidationResult[]>>;
    severityById: ComputedRef<Map<string, Severity>>;
}

export const VALIDATION_KEY: InjectionKey<Validation> = Symbol('validation');

export function useValidation(
    ctx: Pick<EditorContext, 'doc' | 'changes'>,
    rules: readonly ValidationRule[],
): Validation {
    // toRaw: bez Vue Proxyja i bez praćenja svakog pročitanog polja.
    const run = () => validateDiagram(toRaw(ctx.doc), rules);
    const results = shallowRef(run());

    watchDebounced(ctx.changes, () => (results.value = run()), {
        debounce: VALIDATION_DEBOUNCE,
    });

    return {
        results,
        severityById: computed(() => severityByTarget(results.value)),
    };
}
