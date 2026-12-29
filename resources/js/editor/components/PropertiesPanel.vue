<script setup lang="ts">
/**
 * Desni panel sa svojstvima odabranog elementa ili veze. Polja su GENERIRANA
 * iz registryja (`properties` u definitions.ts) — ovdje nema ničega po tipu.
 */
import { computed, inject, nextTick, ref, watch } from 'vue';
import { EDITOR_CONTEXT_KEY } from '../adapter/editor-context';
import { t } from '../i18n';
import {
    describeProperties,
    dispatchPropertyChange,
} from '../properties/properties';
import type { PropertyTarget } from '../properties/properties';
import PropertyField from './PropertyField.vue';

const ctx = inject(EDITOR_CONTEXT_KEY)!;
const panel = ref<HTMLElement | null>(null);

const selected = computed<PropertyTarget[]>(() => [
    ...ctx.selection.value.map((id) => ({ kind: 'element' as const, id })),
    ...ctx.connectionSelection.value.map((id) => ({
        kind: 'connection' as const,
        id,
    })),
]);
const target = computed(() =>
    selected.value.length === 1 ? selected.value[0] : null,
);
const properties = computed(() =>
    target.value ? describeProperties(target.value, ctx.doc) : null,
);

// Polja se ponovo koriste po ključu pa fokus preživi promjenu odabira. Ako
// fokusirano polje ne postoji za novi odabir, fokus ostaje na panelu umjesto
// da padne na <body>.
watch(
    () => target.value?.id,
    async () => {
        const hadFocus = panel.value?.contains(document.activeElement);
        await nextTick();

        if (hadFocus && document.activeElement === document.body) {
            panel.value?.focus();
        }
    },
);
</script>

<template>
    <aside
        ref="panel"
        :aria-label="t.properties.panelTitle"
        tabindex="-1"
        data-testid="properties-panel"
        class="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-l border-sidebar-border/70 p-4 dark:border-sidebar-border"
    >
        <template v-if="target && properties">
            <h2 class="text-sm font-semibold">{{ properties.typeLabel }}</h2>
            <PropertyField
                v-for="field in properties.fields"
                :key="field.definition.key"
                :target="target"
                :field="field"
                @commit="
                    (changed, value) =>
                        dispatchPropertyChange(
                            ctx,
                            changed,
                            field.definition.key,
                            value,
                        )
                "
            />
        </template>
        <p v-else class="text-sm text-muted-foreground">
            {{
                selected.length > 1
                    ? t.properties.multipleSelected(selected.length)
                    : t.properties.nothingSelected
            }}
        </p>
    </aside>
</template>
